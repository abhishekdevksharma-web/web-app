import '../global.css';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCSSVariable } from 'uniwind';
import { AppProvider } from '../state/app-state';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../state/auth-state';
import { PreferencesProvider, usePreferences } from '../state/preferences-state';
import { UpdateProvider } from '../state/update-state';
import { UpdateManager } from '../components/update-manager';
import * as SplashScreen from 'expo-splash-screen';

SplashScreen.setOptions({
  duration: 500,
  fade: true,
});

function AppNavigator() {
  const { loading, user } = useAuth();
  const background = useCSSVariable('--color-app-bg');
  const backgroundColor = typeof background === 'string' ? background : '#0b0e13';

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor },
      }}
    >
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
    </Stack>
  );
}

function AppShell() {
  const { theme } = usePreferences();
  const [showBrandIntro, setShowBrandIntro] = useState(true);
  const introOpacity = useRef(new Animated.Value(0)).current;
  const introScale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    let cancelled = false;

    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;

      if (reduceMotion) {
        setShowBrandIntro(false);
        return;
      }

      Animated.sequence([
        Animated.parallel([
          Animated.timing(introOpacity, {
            toValue: 1,
            duration: 700,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(introScale, {
            toValue: 1,
            duration: 1000,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
        Animated.delay(1300),
        Animated.timing(introOpacity, {
          toValue: 0,
          duration: 500,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setShowBrandIntro(false);
      });
    });

    return () => {
      cancelled = true;
      introOpacity.stopAnimation();
      introScale.stopAnimation();
    };
  }, [introOpacity, introScale]);

  return (
    <AuthProvider requiredRole="PLAYER">
      <AppProvider>
        <UpdateProvider>
          <StatusBar style={theme === 'dark' ? 'light' : theme === 'light' ? 'dark' : 'auto'} />
          <AppNavigator />
          <UpdateManager />
          {showBrandIntro ? (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 100,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#0b0e13',
                opacity: introOpacity,
              }}
            >
              <Animated.View
                style={{
                  width: '100%',
                  height: '100%',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transform: [{ scale: introScale }],
                }}
              >
                <Image
                  accessibilityLabel="BGE Arena"
                  resizeMode="contain"
                  style={{ width: 240, height: 240 }}
                  source={require('../../assets/bge_png-logo.png')}
                />
              </Animated.View>
            </Animated.View>
          ) : null}
        </UpdateProvider>
      </AppProvider>
    </AuthProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <PreferencesProvider>
        <AppShell />
      </PreferencesProvider>
    </SafeAreaProvider>
  );
}
