import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';
import type { PhoneVerificationResult } from '../state/auth-state';
import { AppIcon } from './ui';

declare global {
  interface Window {
    phoneEmailListener?: ((user: unknown) => void) | null;
  }
}

type PhoneEmailAuthModalProps = {
  visible: boolean;
  onClose: () => void;
  onVerified: (result: PhoneVerificationResult) => Promise<void>;
};

const PHONE_EMAIL_CLIENT_ID = process.env.EXPO_PUBLIC_PHONE_EMAIL_CLIENT_ID?.trim();

function isPhoneEmailUserJsonUrl(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === 'user.phone.email' &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      /^\/user_[\w-]+\.json$/.test(url.pathname);
  } catch {
    return false;
  }
}

function readUserJsonUrl(user: unknown): string | null {
  if (
    typeof user !== 'object' ||
    user === null ||
    !('user_json_url' in user) ||
    !isPhoneEmailUserJsonUrl(user.user_json_url)
  ) {
    return null;
  }
  return user.user_json_url;
}

export function PhoneEmailAuthModal({
  visible,
  onClose,
  onVerified,
}: PhoneEmailAuthModalProps) {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const onVerifiedRef = useRef(onVerified);
  const verificationStartedRef = useRef(false);
  const [error, setError] = useState('');
  const [opening, setOpening] = useState(false);

  useEffect(() => {
    onVerifiedRef.current = onVerified;
  }, [onVerified]);

  useEffect(() => {
    if (!visible) return;
    setError('');
    setOpening(false);
    verificationStartedRef.current = false;

    if (!PHONE_EMAIL_CLIENT_ID) {
      setError('Phone verification is not configured for this web build.');
      return;
    }

    const container = buttonContainerRef.current;
    if (!container) {
      setError('Phone verification could not be loaded. Close this window and try again.');
      return;
    }

    const handlePhoneEmail = (user: unknown) => {
      if (verificationStartedRef.current) return;
      const userJsonUrl = readUserJsonUrl(user);
      if (!userJsonUrl) {
        setError('Phone.Email did not return a valid verification result. Please try again.');
        return;
      }

      verificationStartedRef.current = true;
      setError('');
      setOpening(true);
      void onVerifiedRef.current({ userJsonUrl }).catch((cause) => {
        setError(cause instanceof Error
          ? cause.message
          : 'Unable to sign in with this phone.');
      }).finally(() => setOpening(false));
    };

    window.phoneEmailListener = handlePhoneEmail;
    const script = document.createElement('script');
    script.src = 'https://www.phone.email/sign_in_button_v1.js';
    script.async = true;
    script.onerror = () => {
      setError('Phone verification could not be loaded. Check your connection and try again.');
    };
    container.appendChild(script);

    return () => {
      if (window.phoneEmailListener === handlePhoneEmail) {
        window.phoneEmailListener = null;
      }
      script.remove();
      container.replaceChildren();
    };
  }, [visible]);

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent
      visible={visible}
    >
      <View className="flex-1 items-center justify-center bg-black/65 px-4 py-6">
        <View className="w-full max-w-md rounded-3xl border border-app-border bg-app-panel p-5 sm:p-7">
          <View className="mb-5 flex-row items-center justify-between gap-4">
            <View className="min-w-0 flex-1 flex-row items-center gap-3">
              <AppIcon name="phone-check-outline" size={22} tone="accent" />
              <Text className="text-base font-extrabold text-app-text">Verify mobile number</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close phone verification"
              className="h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-raised"
              onPress={onClose}
            >
              <AppIcon name="close" size={19} tone="muted" />
            </Pressable>
          </View>

          <Text className="text-sm leading-6 text-app-muted">
            Complete Phone.Email verification here. BGE will finish signing you in after the verified result returns.
          </Text>

          {error ? (
            <Text accessibilityRole="alert" className="mt-4 text-sm leading-5 text-app-red">
              {error}
            </Text>
          ) : null}

          <View className="mt-6 min-h-12 items-center justify-center">
            <div
              ref={buttonContainerRef}
              className="pe_signin_button"
              data-client-id={PHONE_EMAIL_CLIENT_ID ?? ''}
              style={{
                opacity: opening ? 0.6 : 1,
                pointerEvents: opening ? 'none' : 'auto',
              }}
            />
            {opening ? (
              <View className="mt-4 flex-row items-center gap-2">
                <ActivityIndicator color="#f5b800" />
                <Text className="text-sm font-semibold text-app-muted">Finishing sign-in…</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
