import { colors } from './src/theme/colors';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import HomeScreen from './src/screens/HomeScreen';
import LoginScreen from './src/screens/LoginScreen';
import { AuthProvider, useAuth } from './src/auth/AuthContext';

function AppContent() {
  const { session, restoring } = useAuth();
  const visibleScreen = session ? 'home' : 'login';

  if (restoring) {
    return <View style={styles.restoring}><StatusBar style="dark" /><ActivityIndicator color={colors.primary} size="large" /></View>;
  }

  return (
    <>
      <StatusBar style="dark" />
      {visibleScreen === 'login' && (
        <LoginScreen />
      )}
      {visibleScreen === 'home' && <HomeScreen />}
    </>
  );
}

export default function App() {
  return <AuthProvider><AppContent /></AuthProvider>;
}

const styles = StyleSheet.create({
  restoring: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
});
