import '../global.css';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from '../state/app-state';
import { AuthProvider, useAuth } from '../state/auth-state';
import { PreferencesProvider } from '../state/preferences-state';
import { UpdateProvider } from '../state/update-state';

function AppNavigator() {
  const { loading, user } = useAuth();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={loading}>
        <Stack.Screen name="auth-loading" />
      </Stack.Protected>
      <Stack.Protected guard={!loading && user?.role === 'PLAYER'}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="tournament/[id]" />
      </Stack.Protected>
      <Stack.Protected guard={!loading && !user}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Screen name="phone-auth-callback" />
    </Stack>
  );
}

export default function WebRootLayout() {
  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <AuthProvider requiredRole="PLAYER">
          <AppProvider>
            <UpdateProvider>
              <AppNavigator />
            </UpdateProvider>
          </AppProvider>
        </AuthProvider>
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}
