import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import type { PhoneVerificationResult } from '../state/auth-state';
import { AppIcon } from './ui';

type PhoneEmailAuthModalProps = {
  visible: boolean;
  onClose: () => void;
  onVerified: (result: PhoneVerificationResult) => void;
};

const PHONE_EMAIL_CLIENT_ID = process.env.EXPO_PUBLIC_PHONE_EMAIL_CLIENT_ID?.trim();

function createPhoneEmailUrl() {
  if (!PHONE_EMAIL_CLIENT_ID) return null;
  const deviceId = `bge-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  const url = new URL('https://auth.phone.email/log-in');
  url.searchParams.set('client_id', PHONE_EMAIL_CLIENT_ID);
  url.searchParams.set('auth_type', '4');
  url.searchParams.set('device', deviceId);
  return url.toString();
}

function isPhoneEmailHost(url: string) {
  try {
    const hostname = new URL(url).hostname;
    return hostname === 'phone.email' || hostname.endsWith('.phone.email');
  } catch {
    return false;
  }
}

export function PhoneEmailAuthModal({
  visible,
  onClose,
  onVerified,
}: PhoneEmailAuthModalProps) {
  const [authUrl, setAuthUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setAuthUrl(createPhoneEmailUrl());
    setLoading(true);
    setError('');
  }, [visible]);

  const handleMessage = (data: string) => {
    const accessToken = data.trim();
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(accessToken)) {
      setError('Phone verification returned an invalid response. Try again.');
      return;
    }
    onVerified({ nativeJwt: accessToken });
  };

  const handleNavigation = (navigation: WebViewNavigation) =>
    isPhoneEmailHost(navigation.url);

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="pageSheet"
      visible={visible}
    >
      <View className="flex-1 bg-app-bg">
        <View className="flex-row items-center justify-between border-b border-app-border px-4 py-3">
          <View className="flex-row items-center gap-2">
            <AppIcon name="phone-check-outline" size={20} tone="accent" />
            <Text className="text-sm font-extrabold text-app-text">Verify mobile number</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close phone verification"
            className="h-10 w-10 items-center justify-center rounded-full active:bg-app-surface"
            onPress={onClose}
          >
            <AppIcon name="close" size={20} tone="muted" />
          </Pressable>
        </View>
        {!PHONE_EMAIL_CLIENT_ID ? (
          <View className="flex-1 items-center justify-center px-6">
            <AppIcon name="alert-circle-outline" size={32} tone="red" />
            <Text className="mt-3 text-center text-sm font-bold text-app-text">
              Phone verification is not configured.
            </Text>
            <Text className="mt-2 text-center text-xs leading-5 text-app-muted">
              Set EXPO_PUBLIC_PHONE_EMAIL_CLIENT_ID in the app environment and rebuild the app.
            </Text>
          </View>
        ) : error ? (
          <View className="flex-1 items-center justify-center px-6">
            <AppIcon name="alert-circle-outline" size={32} tone="red" />
            <Text className="mt-3 text-center text-sm font-bold text-app-red">{error}</Text>
            <Pressable
              accessibilityRole="button"
              className="mt-4 min-h-11 items-center justify-center rounded-xl bg-app-accent px-5 active:opacity-80"
              onPress={() => {
                setAuthUrl(createPhoneEmailUrl());
                setLoading(true);
                setError('');
              }}
            >
              <Text className="text-sm font-extrabold text-app-accent-foreground">Try again</Text>
            </Pressable>
          </View>
        ) : authUrl ? (
          <View className="flex-1">
            {loading ? (
              <View className="absolute inset-0 z-10 items-center justify-center bg-app-bg">
                <ActivityIndicator color="#f5b800" />
                <Text className="mt-3 text-xs font-semibold text-app-muted">
                  Loading secure phone verification…
                </Text>
              </View>
            ) : null}
            <WebView
              javaScriptEnabled
              onError={() => {
                setLoading(false);
                setError('Phone verification could not be loaded. Check your connection and try again.');
              }}
              onHttpError={(event) => {
                if (event.nativeEvent.statusCode >= 400) {
                  setLoading(false);
                  setError('Phone verification could not be loaded. Try again later.');
                }
              }}
              onLoadEnd={() => setLoading(false)}
              onMessage={(event) => handleMessage(event.nativeEvent.data)}
              onShouldStartLoadWithRequest={handleNavigation}
              originWhitelist={['https://*']}
              source={{ uri: authUrl }}
              style={{ flex: 1, backgroundColor: 'transparent' }}
            />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
