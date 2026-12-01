import { colors } from '../theme/colors';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { isToday, taskDateLabel, taskStatusLabel, taskTypeLabel, TaskListItem } from '../services/tasks';

type TasksScreenProps = {
  tasks: TaskListItem[];
  userName: string;
  onOpenTask: (task: TaskListItem) => void;
  onRefresh: () => void;
  loading: boolean;
  error: string | null;
  title?: string;
  showProgress?: boolean;
  showPrevious?: boolean;
};

const COMPLETED_DASHBOARD_MS = 30 * 60 * 1000;
const COMPLETED_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

function completionAgeMs(task: TaskListItem, nowMs: number): number | null {
  if (!task.completed_at) return null;

  const completedAt = Date.parse(task.completed_at);
  return Number.isFinite(completedAt) ? nowMs - completedAt : null;
}

function TaskCard({ task, onPress }: { task: TaskListItem; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir tarefa em ${task.property ?? 'imóvel sem nome'}, ${taskDateLabel(task.scheduled_start_at)}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, task.missing_evidence && styles.missingEvidenceCard, pressed && styles.pressed]}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.property}>{task.property ?? 'Imóvel sem nome'}</Text>
        <Text style={styles.taskId}>Tarefa #{task.id}</Text>
        <Text
          style={[
            styles.status,
            task.status === 'in_progress' && styles.statusInProgress,
            task.status === 'completed' && styles.statusDone,
          ]}
        >
          {taskStatusLabel(task.status)}
        </Text>
      </View>
      <Text style={styles.meta}>
        Pode começar a limpeza: {taskDateLabel(task.scheduled_start_at)}
      </Text>
      <Text style={styles.meta}>
        Concluir até: {taskDateLabel(task.scheduled_end_at)}
      </Text>
      <Text style={styles.type}>{taskTypeLabel(task.type)}</Text>
      {task.missing_evidence && (
        <Text style={styles.missingEvidenceLabel}>Falta evidência</Text>
      )}
      <Text style={styles.open}>Ver detalhes  ›</Text>
    </Pressable>
  );
}

export default function TasksScreen({
  tasks,
  userName,
  onOpenTask,
  onRefresh,
  loading,
  error,
  title = 'Minhas Tarefas',
  showProgress = true,
  showPrevious = true,
}: TasksScreenProps) {
  const [taskFilter, setTaskFilter] = useState<'dashboard' | 'in_progress' | 'completed'>('dashboard');
  const [currentTime, setCurrentTime] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const now = new Date(currentTime);
  const orderedTasks = [...tasks].sort(
    (left, right) =>
      Date.parse(left.scheduled_start_at) - Date.parse(right.scheduled_start_at),
  );

  const completedTasks = orderedTasks.filter((task) => {
    if (task.status !== 'completed') return false;
    const age = completionAgeMs(task, currentTime);
    return age === null || age <= COMPLETED_RETENTION_MS;
  });

  const dashboardTasks = orderedTasks.filter((task) => {
    if (task.status !== 'completed') return true;

    const age = completionAgeMs(task, currentTime);
    if (age !== null && age > COMPLETED_RETENTION_MS) return false;

    return task.missing_evidence || age === null || age <= COMPLETED_DASHBOARD_MS;
  });

  const today = dashboardTasks.filter((task) => isToday(task.scheduled_start_at, now));
  const upcoming = dashboardTasks.filter(
    (task) =>
      new Date(task.scheduled_start_at).getTime() > currentTime
      && !isToday(task.scheduled_start_at, now),
  );
  const previous = dashboardTasks.filter(
    (task) =>
      new Date(task.scheduled_start_at).getTime() < currentTime
      && !isToday(task.scheduled_start_at, now),
  );
  const completedToday = today.filter((task) => task.status === 'completed').length;
    const inProgressTasks = orderedTasks.filter(
    (task) => task.status === 'in_progress',
  );

  const visibleTasks =
    taskFilter === 'completed'
      ? completedTasks
      : taskFilter === 'in_progress'
        ? inProgressTasks
        : showPrevious
          ? dashboardTasks
          : [...today, ...upcoming];

  return (
    <ScrollView contentContainerStyle={styles.page} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.brand}>Clean&Check</Text>
          <Text style={styles.greeting}>Olá, {userName}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={onRefresh} disabled={loading} style={styles.refreshButton}>
          <Text style={styles.refreshText}>Atualizar</Text>
        </Pressable>
      </View>
      <Text style={styles.date}>{new Intl.DateTimeFormat('pt-PT', { dateStyle: 'full' }).format(now).toUpperCase()}</Text>
      <Text style={styles.title}>{title}</Text>

      <View style={styles.filterRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: taskFilter === 'dashboard' }}
          onPress={() => setTaskFilter('dashboard')}
          style={[styles.filterButton, taskFilter === 'dashboard' && styles.filterButtonSelected]}
        >
          <Text style={[styles.filterButtonText, taskFilter === 'dashboard' && styles.filterButtonTextSelected]}>
            Painel
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: taskFilter === 'in_progress' }}
          onPress={() => setTaskFilter('in_progress')}
          style={[styles.filterButton, taskFilter === 'in_progress' && styles.filterButtonSelected]}
        >
          <Text style={[styles.filterButtonText, taskFilter === 'in_progress' && styles.filterButtonTextSelected]}>
            Em curso ({inProgressTasks.length})
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: taskFilter === 'completed' }}
          onPress={() => setTaskFilter('completed')}
          style={[styles.filterButton, taskFilter === 'completed' && styles.filterButtonSelected]}
        >
          <Text style={[styles.filterButtonText, taskFilter === 'completed' && styles.filterButtonTextSelected]}>
            Concluídas ({completedTasks.length})
          </Text>
        </Pressable>
      </View>

      {showProgress && taskFilter === 'dashboard' && (
        <View style={styles.progressCard}>
          <Text style={styles.progressLabel}>Progresso de hoje</Text>
          <Text style={styles.progressValue}>{completedToday}/{today.length}</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: today.length ? `${(completedToday / today.length) * 100}%` : '0%' }]} />
          </View>
        </View>
      )}
      {loading ? (
        <View style={styles.messageCard}><ActivityIndicator color={colors.primary} /><Text style={styles.emptyText}>A carregar tarefas...</Text></View>
      ) : error && visibleTasks.length === 0 ? (
        <View style={styles.messageCard}><Text style={styles.error}>{error}</Text><Pressable accessibilityRole="button" onPress={onRefresh}><Text style={styles.open}>Tentar novamente</Text></Pressable></View>
      ) : visibleTasks.length === 0 ? (
        <View style={styles.messageCard}><Text style={styles.emptyTitle}>Sem tarefas</Text><Text style={styles.emptyText}>{showPrevious ? 'Não existem tarefas atribuídas neste momento.' : 'Não existem tarefas para hoje nem para os próximos dias.'}</Text></View>
      ) : (
        <>
          {error && <Text style={[styles.error, styles.banner]} accessibilityLiveRegion="polite">{error}</Text>}
          {taskFilter === 'completed' ? (
            <>
              <Text style={styles.sectionTitle}>Concluídas</Text>
              {completedTasks.map((task) => (
                <TaskCard key={task.id} task={task} onPress={() => onOpenTask(task)} />
              ))}
            </>
          ) : taskFilter === 'in_progress' ? (
            <>
              <Text style={styles.sectionTitle}>Em curso</Text>
              {inProgressTasks.map((task) => (
                <TaskCard key={task.id} task={task} onPress={() => onOpenTask(task)} />
              ))}
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>Hoje</Text>
              {today.length ? today.map((task) => <TaskCard key={task.id} task={task} onPress={() => onOpenTask(task)} />) : <Text style={styles.emptyText}>Sem tarefas para hoje.</Text>}
              <Text style={styles.sectionTitle}>Próximas</Text>
              {upcoming.length ? upcoming.map((task) => <TaskCard key={task.id} task={task} onPress={() => onOpenTask(task)} />) : <Text style={styles.emptyText}>Sem tarefas futuras.</Text>}
              {showPrevious && previous.length > 0 && <Text style={styles.sectionTitle}>Anteriores</Text>}
              {showPrevious && previous.map((task) => <TaskCard key={task.id} task={task} onPress={() => onOpenTask(task)} />)}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  banner: { marginBottom: 16 },
  page: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 28, paddingBottom: 112, backgroundColor: colors.background },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  brand: { color: colors.primary, fontSize: 17, fontWeight: '700', marginBottom: 5 },
  greeting: { color: colors.textSecondary, fontSize: 16 },
  refreshButton: { paddingHorizontal: 8, paddingVertical: 7 },
  refreshText: { color: colors.support, fontSize: 14, fontWeight: '800' },
  date: { color: colors.textMuted, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, marginTop: 22 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', marginTop: 5, marginBottom: 16 },
  progressCard: { backgroundColor: colors.primary, borderRadius: 18, padding: 18, marginBottom: 24 },
  progressLabel: { color: colors.backgroundSecondary, fontSize: 15, fontWeight: '600' },
  progressValue: { color: colors.surface, fontSize: 26, fontWeight: '800', marginVertical: 6 },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: colors.accent, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: colors.surface },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 10, marginTop: 2 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 17, marginBottom: 14, borderWidth: 1, borderColor: colors.backgroundSecondary, shadowColor: colors.primary, shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  pressed: { opacity: 0.78 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  property: { flex: 1, color: colors.text, fontSize: 18, fontWeight: '800' },
  status: { color: colors.warning, backgroundColor: colors.warningBadgeBackground, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, fontSize: 11, fontWeight: '800', overflow: 'hidden' },
  statusDone: { color: colors.success, backgroundColor: colors.successBackground },
  statusInProgress: { color: colors.secondary, backgroundColor: colors.backgroundSecondary },
  taskId: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 4 },
  meta: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 13 },
  type: { color: colors.textSecondary, fontSize: 14, marginTop: 8 },
  open: { color: colors.primary, fontSize: 14, fontWeight: '800', marginTop: 13 },
  filterRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  filterButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: colors.surface },
  filterButtonSelected: { borderColor: colors.primary, backgroundColor: colors.backgroundSecondary },
  filterButtonText: { color: colors.textSecondary, fontSize: 14, fontWeight: '700' },
  filterButtonTextSelected: { color: colors.primary },
  missingEvidenceCard: { borderColor: colors.error, borderWidth: 2 },
  missingEvidenceLabel: { color: colors.error, fontSize: 13, fontWeight: '800', marginTop: 10 },
  messageCard: { backgroundColor: colors.surface, borderRadius: 18, padding: 22 },
  error: { color: colors.error, fontSize: 16, lineHeight: 22 },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 6 },
  emptyText: { color: colors.textSecondary, fontSize: 15, lineHeight: 21, marginBottom: 16 },
});
