import { colors } from '../theme/colors';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import InfoRow from '../components/InfoRow';
import MonthlySummaryCard from '../components/MonthlySummaryCard';
import ProfileAvatar from '../components/ProfileAvatar';
import { AuthError } from '../services/auth';
import CameraTrialScreen from './CameraTrialScreen';
import { getProfile, Profile } from '../services/profile';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string; sessionExpired: boolean }
  | { status: 'ready'; profile: Profile };

function formatAddress(profile: Profile): string | null {
  const locality = [profile.postal_code, profile.city].filter(Boolean).join(' ');
  const parts = [profile.address, locality].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : null;
}

export default function ProfileScreen() {
  const { signOut, authenticatedFetch } = useAuth();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [showCameraTrial, setShowCameraTrial] = useState(false);
  const [summaryRefreshKey, setSummaryRefreshKey] = useState(0);

  const loadProfile = useCallback(async () => {
    try {
      const profile = await getProfile(authenticatedFetch);
      setState({ status: 'ready', profile });
    } catch (error) {
      const sessionExpired = error instanceof AuthError && error.code === 'SESSION_EXPIRED';
      setState({
        status: 'error',
        sessionExpired,
        message: error instanceof Error ? error.message : 'Não foi possível carregar o perfil.',
      });
    }
  }, [authenticatedFetch]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleRetry() {
    setState({ status: 'loading' });
    await loadProfile();
  }

  // The signed photo URL expires after a few minutes, so pulling refreshes it.
  async function handleRefresh() {
    setRefreshing(true);
    setSummaryRefreshKey((key) => key + 1);
    await loadProfile();
    setRefreshing(false);
  }

  async function handleLogout() {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await signOut();
    } catch (error) {
      Alert.alert(
        'Não foi possível concluir a saída',
        error instanceof Error ? error.message : 'Tenta novamente.',
      );
    } finally {
      setLoggingOut(false);
    }
  }

  // The camera trial opens inside the profile tab, without changing the app navigation.
  if (showCameraTrial) {
    return <CameraTrialScreen onBack={() => setShowCameraTrial(false)} />;
  }

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      contentInsetAdjustmentBehavior="automatic"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
    >
      <Text style={styles.brand}>Clean&Check</Text>
      <Text style={styles.title}>Perfil</Text>

      {state.status === 'loading' && (
        <View style={[styles.card, styles.centered]} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>A carregar o perfil…</Text>
        </View>
      )}

      {state.status === 'error' && (
        <View style={[styles.card, styles.errorCard]} accessibilityRole="alert">
          <Text style={styles.errorTitle}>
            {state.sessionExpired ? 'Sessão terminada' : 'Não foi possível carregar o perfil'}
          </Text>
          <Text style={styles.errorText}>{state.message}</Text>
          {!state.sessionExpired && (
            <Pressable
              accessibilityRole="button"
              onPress={handleRetry}
              style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
            >
              <Text style={styles.retryText}>Tentar novamente</Text>
            </Pressable>
          )}
        </View>
      )}

      {state.status === 'ready' && (
        <View style={styles.card}>
          <View style={styles.header}>
            <ProfileAvatar
              key={state.profile.photo_url ?? 'no-photo'}
              name={state.profile.name}
              photoUrl={state.profile.photo_url}
            />
            <View style={styles.headerText}>
              <Text style={styles.name}>{state.profile.name}</Text>
              <Text style={styles.role}>Prestador</Text>
            </View>
          </View>

          <InfoRow label="E-mail" value={state.profile.email} />
          <InfoRow label="Telefone" value={state.profile.phone} />
          <InfoRow label="Morada" value={formatAddress(state.profile)} emptyText="Não indicada" />
        </View>
      )}

      {state.status === 'ready' && <MonthlySummaryCard refreshKey={summaryRefreshKey} />}

      {state.status === 'ready' && (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Abre o ensaio de fotografia e vídeo"
          onPress={() => setShowCameraTrial(true)}
          style={({ pressed }) => [styles.trialButton, pressed && styles.pressed]}
        >
          <Text style={styles.trialTitle}>Ensaio de câmara</Text>
          <Text style={styles.trialText}>Testar fotografia, vídeo e envio para a API</Text>
        </Pressable>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: loggingOut, busy: loggingOut }}
        disabled={loggingOut}
        onPress={handleLogout}
        style={({ pressed }) => [styles.logoutButton, pressed && styles.pressed]}
      >
        {loggingOut ? (
          <>
            <ActivityIndicator color={colors.error} />
            <Text style={styles.logoutText}>A terminar sessão…</Text>
          </>
        ) : (
          <Text style={styles.logoutText}>Terminar sessão</Text>
        )}
      </Pressable>
      <Text style={styles.note}>A sessão é removida deste dispositivo mesmo sem ligação à API.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 42, paddingBottom: 112, backgroundColor: colors.background },
  brand: { color: colors.primary, fontSize: 17, fontWeight: '700' },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', marginTop: 6, marginBottom: 20 },
  card: { backgroundColor: colors.surface, borderRadius: 18, padding: 20, borderWidth: 1, borderColor: colors.backgroundSecondary, marginBottom: 18 },
  centered: { alignItems: 'center', gap: 10 },
  muted: { color: colors.textSecondary, fontSize: 15 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 },
  headerText: { flex: 1 },
  name: { color: colors.text, fontSize: 21, fontWeight: '800' },
  role: { alignSelf: 'flex-start', color: colors.secondary, backgroundColor: colors.backgroundSecondary, fontSize: 12, fontWeight: '800', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 12, marginTop: 8, overflow: 'hidden' },
  errorCard: { borderColor: colors.errorBorder, backgroundColor: colors.errorBackground },
  errorTitle: { color: colors.error, fontSize: 17, fontWeight: '800' },
  errorText: { color: colors.textSecondary, fontSize: 15, marginTop: 6, lineHeight: 21 },
  retryButton: { marginTop: 14, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.support },
  retryText: { color: colors.surface, fontSize: 15, fontWeight: '800' },
  trialButton: { backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1.5, borderColor: colors.support, paddingVertical: 14, paddingHorizontal: 16, marginBottom: 14 },
  trialTitle: { color: colors.support, fontSize: 16, fontWeight: '800' },
  trialText: { color: colors.textSecondary, fontSize: 13, marginTop: 3 },
  logoutButton: { minHeight: 54, flexDirection: 'row', gap: 9, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1.5, borderColor: colors.error, backgroundColor: colors.surface },
  logoutText: { color: colors.error, fontSize: 16, fontWeight: '800' },
  note: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: 12, textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
