import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import type { PhoneVerificationResult } from '../state/auth-state';
import { useAuth } from '../state/auth-state';
import { AppIcon, Page } from '../components/ui';

type PhoneAuthMessage = { type: 'BGE_PHONE_AUTH' } & PhoneVerificationResult;

export default function PhoneAuthCallbackScreen() {
  const { signInWithPhone } = useAuth();
  const { access_token: accessTokenParam, user_json_url: userJsonUrlParam } = useLocalSearchParams<{
    access_token?: string | string[];
    user_json_url?: string | string[];
  }>();
  const accessToken = Array.isArray(accessTokenParam) ? accessTokenParam[0] : accessTokenParam;
  const userJsonUrl = Array.isArray(userJsonUrlParam) ? userJsonUrlParam[0] : userJsonUrlParam;
  const [status, setStatus] = useState('Returning to BGE Arena…');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    window.history.replaceState(null, '', '/phone-auth-callback');
    let result: PhoneVerificationResult | null = null;
    if (accessToken && !userJsonUrl && accessToken.length <= 4096) {
      result = { accessToken };
    }

    let parsedUrl: URL | null = null;
    try {
      parsedUrl = userJsonUrl ? new URL(userJsonUrl) : null;
    } catch {
      parsedUrl = null;
    }

    if (!result && parsedUrl && userJsonUrl && !accessToken &&
      parsedUrl.protocol === 'https:' &&
      parsedUrl.hostname === 'user.phone.email' &&
      userJsonUrl.length <= 2048 &&
      !parsedUrl.port &&
      !parsedUrl.username &&
      !parsedUrl.password &&
      !parsedUrl.search &&
      !parsedUrl.hash &&
      /^\/user_[\w-]+\.json$/.test(parsedUrl.pathname)) {
      result = { userJsonUrl: parsedUrl.toString() };
    }

    if (!result) {
      setFailed(true);
      setStatus('Phone verification did not return a valid result. Close this window and try again.');
      return;
    }

    const message: PhoneAuthMessage = { type: 'BGE_PHONE_AUTH', ...result };
    const opener = window.opener;
    const channel =
      typeof BroadcastChannel === 'undefined'
        ? null
        : new BroadcastChannel('bge-phone-auth');
    let acknowledged = false;
    let fallbackTimer: number | undefined;
    const closeChannel = () => channel?.close();
    const handleAcknowledgement = (data: unknown) => {
      if (
        typeof data !== 'object' ||
        data === null ||
        !('type' in data) ||
        data.type !== 'BGE_PHONE_AUTH_ACK' ||
        acknowledged
      ) return;
      acknowledged = true;
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer);
      window.removeEventListener('message', handleWindowMessage);
      channel?.removeEventListener('message', handleChannelMessage);
      closeChannel();
      setStatus('BGE Arena received your verification. Sign-in is finishing in the original tab.');
      window.close();
    };
    const handleWindowMessage = (event: MessageEvent<unknown>) => {
      if (event.origin === window.location.origin && event.source === opener) {
        handleAcknowledgement(event.data);
      }
    };
    const handleChannelMessage = (event: MessageEvent<unknown>) => {
      handleAcknowledgement(event.data);
    };
    window.addEventListener('message', handleWindowMessage);
    channel?.addEventListener('message', handleChannelMessage);

    fallbackTimer = window.setTimeout(() => {
      if (acknowledged) return;
      acknowledged = true;
      window.removeEventListener('message', handleWindowMessage);
      channel?.removeEventListener('message', handleChannelMessage);
      closeChannel();
      setStatus('No BGE tab received the verification. Signing in here…');
      void signInWithPhone(result).then(
        () => window.location.replace('/'),
        (cause: unknown) => {
          setFailed(true);
          setStatus(cause instanceof Error
            ? cause.message
            : 'Phone verification succeeded, but BGE could not sign you in. Try again.');
        },
      );
    }, 2_500);

    if (opener) {
      opener.postMessage(message, window.location.origin);
    } else {
      channel?.postMessage(message);
    }

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('message', handleWindowMessage);
      channel?.removeEventListener('message', handleChannelMessage);
      closeChannel();
    };
  }, [accessToken, signInWithPhone, userJsonUrl]);

  return (
    <Page className="flex-1 justify-center">
      <View className="mx-auto w-full max-w-md items-center rounded-3xl border border-app-border bg-app-panel p-8">
        <AppIcon
          name={failed ? 'alert-circle-outline' : 'phone-check-outline'}
          size={34}
          tone={failed ? 'red' : 'green'}
        />
        <Text className={`mt-4 text-center text-base font-extrabold ${failed ? 'text-app-red' : 'text-app-text'}`}>
          {status}
        </Text>
      </View>
    </Page>
  );
}
