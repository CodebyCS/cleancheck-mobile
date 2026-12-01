import { colors } from '../theme/colors';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Button, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { checkApiHealth, healthUrl } from '../services/apiHealth';
import { HttpClientError } from '../services/httpClient';

type Result = { state: 'idle' | 'loading' } | { state: 'success'; status: number } | { state: 'error'; message: string };
type DiagnosticsScreenProps = { onBack?: () => void };

export default function DiagnosticsScreen({ onBack }: DiagnosticsScreenProps) {
  const [result, setResult] = useState<Result>({ state: 'idle' });
  const active = useRef<AbortController | null>(null);

  // Cancelar ao sair impede atualizações de um ecrã já desmontado.
  useEffect(() => () => { active.current?.abort(); active.current = null; }, []);

  async function diagnose() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setResult({ state: 'loading' });
    try {
      const status = await checkApiHealth(controller.signal);
      if (active.current === controller) setResult({ state: 'success', status });
    } catch (error) {
      if (active.current === controller) setResult({ state: 'error', message: error instanceof HttpClientError && error.code === 'TIMEOUT'
        ? 'Tempo limite de 10 segundos excedido. Verifica a API e a rede.'
        : error instanceof TypeError ? 'Não foi possível contactar a API. Verifica o servidor, o IP e o Wi-Fi.'
        : error instanceof Error ? error.message : 'Erro ao verificar a ligação.' });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  const loading = result.state === 'loading';
  return (
    <ScrollView contentContainerStyle={styles.page} contentInsetAdjustmentBehavior="automatic">
      <View style={styles.header}>
        {onBack ? (
          <Pressable accessibilityRole="button" onPress={onBack} hitSlop={8}>
            <Text style={styles.back}>‹ Voltar ao login</Text>
          </Pressable>
        ) : <View />}
        <Text style={styles.brand}>Clean&Check</Text>
      </View>
      <Text style={styles.title}>Diagnóstico da API</Text>
      <View style={styles.card}>
        <Text>Endereço de diagnóstico</Text>
        <Text selectable>{healthUrl || 'Não configurado'}</Text>
        <View accessibilityLiveRegion="polite" style={styles.result}>
          {result.state === 'idle' && <Text>Pronto para testar a ligação.</Text>}
          {loading && <><ActivityIndicator color={colors.primary} /><Text>A verificar ligação…</Text></>}
          {result.state === 'success' && <Text style={styles.success}>CleanCheck: ok · HTTP {result.status}</Text>}
          {result.state === 'error' && <Text accessibilityRole="alert" style={styles.error}>{result.message}</Text>}
        </View>
        <Button color={colors.support} disabled={loading} onPress={diagnose}
          title={loading ? 'A verificar…' : result.state === 'idle' ? 'Testar ligação' : 'Testar novamente'} />
      </View>
      <Text style={styles.note}>
        Este teste confirma a identificação e o estado devolvidos por
        /api/health. Não substitui os testes de autenticação e de acesso
        aos dados.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 64, backgroundColor: colors.background },
  header: { gap: 20, marginBottom: 20 },
  back: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  brand: { color: colors.primary, fontWeight: '700', fontSize: 18 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text, marginBottom: 24 },
  card: { backgroundColor: colors.surface, padding: 20, borderRadius: 16, gap: 16 },
  result: { minHeight: 64, justifyContent: 'center', gap: 10 },
  success: { color: colors.success, fontWeight: '700', fontSize: 18 },
  error: { color: colors.error, fontSize: 16 },
  note: { color: colors.textSecondary, marginTop: 20, lineHeight: 21 },
});
