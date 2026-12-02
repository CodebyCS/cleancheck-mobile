import { colors } from '../theme/colors';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, TextInput } from 'react-native'
import TaskImpedimentForm from '../components/TaskImpedimentForm'
import TaskExecutionWorkflow from '../components/TaskExecutionWorkflow'
import { taskDateLabel, taskStatusLabel, taskTypeLabel, TaskDetail } from '../services/tasks';
import { useAuth } from '../auth/AuthContext';
import { getMyTask, startMyTask, updateMyTaskNotes, completeMyTask, TaskError } from "../services/tasks";
import { useAppForeground } from '../hooks/useAppForeground';
import { useTaskNoteDraft } from '../hooks/useTaskNoteDraft';

type TaskDetailScreenProps = { task: TaskDetail; onBack: () => void; backLabel?: string };

export default function TaskDetailScreen({ task, onBack, backLabel = 'Minhas Tarefas' }: TaskDetailScreenProps) {
  const [currentTask, setCurrentTask] = useState(task);
  const alreadyCompleted = currentTask.status === 'completed';
  const { authenticatedFetch, session } = useAuth();
  const draft = useTaskNoteDraft(session?.user.id, task.id, task.provider_notes);
  const providerNotes = draft.notes;
  // Compared without outer spaces because the API may trim the saved text.
  const hasUnsentNotes = providerNotes.trim() !== (currentTask.provider_notes ?? '').trim();
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesMessage, setNotesMessage] = useState('');

  const [completing, setCompleting] = useState(false);

  const [starting, setStarting] = useState(false);
  const [actionError, setActionError] = useState('');

  // Set when the API stops returning this task to this provider (reassigned, cancelled or removed).
  const [accessLost, setAccessLost] = useState(false);

  function reportError(error: unknown, fallback: string) {
    if (error instanceof TaskError && error.code === 'NOT_FOUND') {
      setAccessLost(true);
      return;
    }
    setActionError(error instanceof Error ? error.message : fallback);
  }

  // Back from the background: the task may have been reassigned while the app was away.
  useAppForeground(() => {
    getMyTask(currentTask.id, authenticatedFetch)
      .then(setCurrentTask)
      .catch((error: unknown) => reportError(error, 'Não foi possível atualizar a tarefa.'));
  });

  async function handleStart() {
    const startAt = Date.parse(currentTask.scheduled_start_at);

    if (!Number.isFinite(startAt)) {
      setActionError('Não foi possível confirmar o horário permitido para iniciar esta tarefa.');
      return;
    }

    if (Date.now() < startAt) {
      setActionError(
        `Esta tarefa só pode ser iniciada a partir de ${taskDateLabel(currentTask.scheduled_start_at)}.`,
      );
      return;
    }

    setStarting(true);
    setActionError('');

    try {
      await startMyTask(currentTask.id, authenticatedFetch);
    } catch (error) {
      reportError(error, 'Não foi possível iniciar a tarefa.');
      setStarting(false);
      return;
    }

    try {
      setCurrentTask(await getMyTask(currentTask.id, authenticatedFetch));
    } catch (error) {
      // Reassigned between the start and this refresh: same screen as any other lost access.
      if (error instanceof TaskError && error.code === 'NOT_FOUND') {
        setAccessLost(true);
      } else {
        setActionError(
          'A API iniciou a tarefa, mas não foi possível atualizar os dados exibidos. Volte à lista e tente novamente.',
        );
      }
    } finally {
      setStarting(false);
    }
  }

  function handleNotesChange(text: string) {
    draft.change(text);
    setNotesMessage('');
  }

  async function handleSaveNotes() {
    const sent = providerNotes;
    const notes = sent.trim() === '' ? null : sent;

    setSavingNotes(true);
    setActionError('');
    setNotesMessage('');
    draft.flush();

    try {
      await updateMyTaskNotes(currentTask.id, notes, authenticatedFetch);
    } catch (error) {
      reportError(error, 'Não foi possível guardar as notas.');
      setSavingNotes(false);
      return;
    }

    // Confirmed by the API: the draft can go, even if the refresh below fails.
    await draft.markSent(sent);
    setCurrentTask((current) => ({ ...current, provider_notes: notes }));
    setNotesMessage('Notas guardadas.');

    try {
      setCurrentTask(await getMyTask(currentTask.id, authenticatedFetch));
    } catch (error) {
      if (error instanceof TaskError && error.code === 'NOT_FOUND') setAccessLost(true);
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleComplete() {
    // After completion the API no longer accepts notes.
    if (hasUnsentNotes) {
      setActionError('Guarda as notas antes de concluir a tarefa.');
      return;
    }

    setCompleting(true);
    setActionError('');

    try {
      await completeMyTask(currentTask.id, authenticatedFetch);
      setCurrentTask(await getMyTask(currentTask.id, authenticatedFetch));
    } catch (error) {
      reportError(error, 'Não foi possível concluir a tarefa.');
    } finally {
      setCompleting(false);
    }
  }

  const unsentNotes = hasUnsentNotes && providerNotes.trim() !== '' && (
    <View style={styles.stepCard}>
      <Text style={styles.stepTitle}>Notas por enviar</Text>
      <Text style={styles.stepDescription}>
        Estas notas não chegaram ao servidor. Mantém o dedo no texto para as copiares antes de as descartares.
      </Text>
      <Text selectable style={styles.unsentText}>{providerNotes}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void draft.discard(currentTask.provider_notes)}
        style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
      >
        <Text style={styles.secondaryButtonText}>Descartar notas</Text>
      </Pressable>
    </View>
  );

  if (accessLost) {
    return (
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.topRow}>
          <Pressable accessibilityRole="button" onPress={onBack} hitSlop={8}>
            <Text style={styles.back}>‹ {backLabel}</Text>
          </Pressable>
        </View>
        <View style={styles.notice}>
          <Text style={styles.noticeText}>
            Esta tarefa já não está atribuída à tua conta: foi reatribuída, cancelada ou removida. Volta à lista para ver as tarefas atuais.
          </Text>
        </View>
        {unsentNotes}
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.page} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.topRow}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={8}><Text style={styles.back}>‹ {backLabel}</Text></Pressable>
      </View>

      <View style={styles.headingRow}>
        <View style={styles.headingText}>
          <Text style={styles.eyebrow}>Detalhe da tarefa</Text>
          <Text style={styles.title}>{currentTask.property ?? 'Imóvel sem nome'}</Text>
          <Text style={styles.address}>{currentTask.address ?? 'Morada não disponível'}</Text>
        </View>
        <Text
          style={[
            styles.status,
            currentTask.status === 'in_progress' && styles.statusInProgress,
            alreadyCompleted && styles.statusDone,
          ]}
        >
          {taskStatusLabel(currentTask.status)}
        </Text>
      </View>

      <View style={styles.infoCard}>
        <View><Text style={styles.infoLabel}>POde começar a limpeza</Text><Text style={styles.infoValue}>{taskDateLabel(currentTask.scheduled_start_at)}</Text></View>
        <View><Text style={styles.infoLabel}>Concluir até</Text><Text style={styles.infoValue}>{taskDateLabel(currentTask.scheduled_end_at)}</Text></View>
        <View><Text style={styles.infoLabel}>Tipo</Text><Text style={styles.infoValue}>{taskTypeLabel(currentTask.type)}</Text></View>
        {currentTask.started_at && <View><Text style={styles.infoLabel}>Início registado</Text><Text style={styles.infoValue}>{taskDateLabel(currentTask.started_at)}</Text></View>}
        {currentTask.completed_at && <View><Text style={styles.infoLabel}>Conclusão registada</Text><Text style={styles.infoValue}>{taskDateLabel(currentTask.completed_at)}</Text></View>}
      </View>

      {currentTask.status === 'in_progress' && (
        <View style={styles.stepCard}>
          <Text style={styles.stepTitle}>Notas do prestador</Text>
          {draft.restored && (
            <Text style={styles.draftMessage}>
              Recuperámos notas que ainda não foram enviadas. Carrega em "Guardar notas" para as enviar.
            </Text>
          )}
          <TextInput
            accessibilityLabel="Notas do prestador"
            value={providerNotes}
            onChangeText={handleNotesChange}
            placeholder="Ex.: apartamento muito sujo; copo quebrado."
            multiline
            maxLength={2000}
            textAlignVertical="top"
            style={styles.notesInput}
          />
          <Pressable
            accessibilityRole="button"
            disabled={savingNotes || starting}
            onPress={() => void handleSaveNotes()}
            style={({ pressed }) => [
              styles.secondaryButton,
              (savingNotes || starting) && styles.buttonDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {savingNotes ? 'A guardar...' : 'Guardar notas'}
            </Text>
          </Pressable>
          {notesMessage !== '' && (
            <Text style={styles.notesMessage}>{notesMessage}</Text>
          )}
        </View>
      )}

      {currentTask.status === 'in_progress' && ['checkout_cleaning', 'checkin_inspection'].includes(currentTask.type) && (
        <>
          <TaskExecutionWorkflow
            taskId={currentTask.id}
            userId={session?.user.id ?? ''}
            authenticatedFetch={authenticatedFetch}
            taskStatus={currentTask.status}
            taskType={currentTask.type}
            checkoutCleaning={currentTask.type === 'checkout_cleaning'}
          />

          <Pressable
            accessibilityRole="button"
            disabled={completing || savingNotes || starting}
            onPress={() => void handleComplete()}
            style={({ pressed }) => [
              styles.completeButton,
              (completing || savingNotes || starting) && styles.completeButtonDisabled,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.completeButtonText}>
              {completing ? 'A concluir...' : 'Concluir tarefa'}
            </Text>
          </Pressable>
        </>
      )}

      {['completed', 'rejected'].includes(currentTask.status) && ['checkout_cleaning', 'checkin_inspection'].includes(currentTask.type) && (
        <TaskExecutionWorkflow
          taskId={currentTask.id}
          userId={session?.user.id ?? ''}
          authenticatedFetch={authenticatedFetch}
          taskStatus={currentTask.status}
          taskType={currentTask.type}
          checkoutCleaning={currentTask.type === 'checkout_cleaning'}
          onCorrectionConfirmed={() => {
            void getMyTask(currentTask.id, authenticatedFetch).then(setCurrentTask).catch(() => undefined)
          }}
        />
      )}

      {currentTask.status !== 'in_progress' && unsentNotes}

      {actionError !== '' && (
        <Text style={styles.actionError}>{actionError}</Text>
      )}

      {currentTask.status === 'pending' && (
        <Pressable
          accessibilityRole="button"
          disabled={starting}
          onPress={() => void handleStart()}
          style={({ pressed }) => [
            styles.completeButton,
            starting && styles.completeButtonDisabled,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.completeButtonText}>
            {starting ? 'A iniciar...' : 'Iniciar tarefa'}
          </Text>
        </Pressable>
      )}

      <TaskImpedimentForm taskId={task.id} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 40, backgroundColor: colors.background },
  topRow: { flexDirection: 'row', marginBottom: 22 },
  back: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 18 },
  headingText: { flex: 1 },
  eyebrow: { color: colors.primary, fontSize: 14, fontWeight: '800', marginBottom: 5 },
  title: { color: colors.text, fontSize: 27, fontWeight: '800' },
  address: { color: colors.textSecondary, fontSize: 15, lineHeight: 21, marginTop: 7 },
  status: { color: colors.warning, backgroundColor: colors.warningBadgeBackground, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  statusDone: { color: colors.success, backgroundColor: colors.successBackground },
  statusInProgress: { color: colors.secondary, backgroundColor: colors.backgroundSecondary },
  infoCard: { backgroundColor: colors.surface, borderRadius: 18, padding: 17, gap: 14, borderWidth: 1, borderColor: colors.backgroundSecondary },
  infoLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  infoValue: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 3 },
  timeline: { flexDirection: 'row', justifyContent: 'space-between', marginVertical: 24, paddingHorizontal: 8 },
  timelineItem: { alignItems: 'center', gap: 7, flex: 1 },
  timelineDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: colors.border, borderWidth: 3, borderColor: colors.surface },
  timelineDotActive: { backgroundColor: colors.primary },
  timelineLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  timelineLabelActive: { color: colors.primary },
  notice: { backgroundColor: colors.backgroundSecondary, borderRadius: 14, padding: 14, marginBottom: 15 },
  noticeText: { color: colors.secondary, fontSize: 14, lineHeight: 20 },
  sectionLabel: { color: colors.textSecondary, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, marginTop: 5, marginBottom: 8 },
  stepCard: { backgroundColor: colors.surface, borderRadius: 18, padding: 17, marginBottom: 14, borderWidth: 1, borderColor: colors.backgroundSecondary },
  stepDisabled: { opacity: 0.55 },
  stepHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  stepTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  stepState: { color: colors.warning, fontSize: 11, fontWeight: '800' },
  stepStateDone: { color: colors.success },
  stepDescription: { color: colors.textSecondary, fontSize: 14, lineHeight: 20, marginTop: 7, marginBottom: 14 },
  buttonRow: { flexDirection: 'row', gap: 9 },
  secondaryButton: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1.5, borderColor: colors.support, paddingHorizontal: 8 },
  secondaryButtonText: { color: colors.primary, fontSize: 13, fontWeight: '800', textAlign: 'center' },
  buttonDisabled: { borderColor: colors.border, backgroundColor: colors.backgroundSecondary },
  completeButton: { minHeight: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: colors.support, marginTop: 5 },
  completeButtonDisabled: { backgroundColor: colors.disabled },
  completeButtonText: { color: colors.surface, fontSize: 16, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  actionError: {color: colors.error, fontSize: 14, marginTop: 14},
  notesInput: { minHeight: 90, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, color: colors.text,fontSize: 15, marginTop: 10, marginBottom: 12,},
  notesMessage: { color: colors.success, fontSize: 14, marginTop: 10 },
  draftMessage: { color: colors.warning, fontSize: 13, lineHeight: 19, marginTop: 8 },
  unsentText: { color: colors.text, fontSize: 15, lineHeight: 21, marginBottom: 14 },
});
