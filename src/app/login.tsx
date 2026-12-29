import { useRef, useState } from "react";
import { LinearGradient } from "expo-linear-gradient";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { AppIcon, Page } from "../components/ui";
import { PhoneEmailAuthModal } from "../components/phone-email-auth-modal";
import { useAuth, type PhoneVerificationResult } from "../state/auth-state";
import { useCSSVariable } from "uniwind";

type FieldName = "displayName" | "email" | "password" | null;

export default function LoginScreen() {
  const { signIn, signInWithPhone, signUp, notice, clearNotice } = useAuth();
  const muted = useCSSVariable("--color-app-muted");
  const appBackground = useCSSVariable("--color-app-bg");
  const appSurface = useCSSVariable("--color-app-surface");
  const loginGlow = useCSSVariable("--color-app-login-glow");
  const loginGrid = useCSSVariable("--color-app-login-grid");

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);

  const [creatingAccount, setCreatingAccount] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FieldName>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [phoneAuthOpen, setPhoneAuthOpen] = useState(false);

  const placeholderColor = typeof muted === "string" ? muted : "#94a3b8";
  const bgColor = typeof appBackground === "string" ? appBackground : "#0b0e13";
  const surfaceColor = typeof appSurface === "string" ? appSurface : "#10151c";
  const glowColor = typeof loginGlow === "string" ? loginGlow : "#29230f";
  const gridColor = typeof loginGrid === "string" ? loginGrid : "#222a36";


  const switchMode = (nextCreatingAccount: boolean) => {
    if (nextCreatingAccount === creatingAccount) return;
    setError("");
    setFocusedField(null);
    clearNotice();
    setCreatingAccount(nextCreatingAccount);
  };

  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    clearNotice();
    try {
      if (creatingAccount)
        await signUp(displayName.trim(), email.trim(), password);
      else await signIn(email.trim(), password);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  };

  const handlePhoneVerified = async (result: PhoneVerificationResult) => {
    setBusy(true);
    setError("");
    try {
      await signInWithPhone(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in with this phone.");
    } finally {
      setBusy(false);
      setPhoneAuthOpen(false);
    }
  };

  const showUnavailableMessage = (message: string) => {
    setError(message);
    clearNotice();
  };

  // Password meter for account creation (based on the 10-character minimum)
  const passwordLength = password.length;
  const hasMixed = /[A-Za-z]/.test(password) && /[\d\W]/.test(password);
  const strengthScore =
    passwordLength === 0
      ? 0
      : passwordLength < 5
        ? 1
        : passwordLength < 10
          ? 2
          : hasMixed
            ? 4
            : 3;

  const strengthColor = (segmentIndex: number) => {
    if (segmentIndex >= strengthScore) return "bg-app-border/60";
    if (strengthScore === 1) return "bg-app-red";
    if (strengthScore === 2) return "bg-app-orange";
    return "bg-app-accent";
  };

  const strengthLabel =
    passwordLength === 0
      ? "Min 10 characters"
      : passwordLength < 10
        ? `${passwordLength}/10 characters`
        : strengthScore === 4
          ? "Strong password"
          : "Meets requirement";

  const fieldShell = (field: FieldName) =>
    `h-[58px] flex-row items-center rounded-2xl border px-3 ${
      focusedField === field
        ? "border-app-accent bg-app-raised"
        : "border-app-border bg-app-panel"
    }`;

  const iconBadge = (field: FieldName) =>
    `h-9 w-9 items-center justify-center rounded-xl ${
      focusedField === field ? "bg-app-accent/15" : "bg-app-surface"
    }`;

  return (
    <Page>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 justify-between pb-6"
      >
        <View>
          {/* Full-Bleed Atmospheric Hero */}
          <View className="relative pb-7 pt-5">
            <View
              pointerEvents="none"
              className="absolute -left-5 -right-5 -top-3 h-64 overflow-hidden"
            >
              <LinearGradient
                colors={[glowColor, surfaceColor, bgColor]}
                locations={[0, 0.55, 1]}
                className="absolute inset-0"
              />

              {/* Subtle Perspective Grid */}
              <View className="absolute inset-0 flex-row justify-evenly">
                {Array.from({ length: 7 }, (_, index) => (
                  <View
                    key={`v-${index}`}
                    className="h-full w-px"
                    style={{ backgroundColor: gridColor, opacity: 0.28 }}
                  />
                ))}
              </View>
              <View className="absolute inset-0 justify-evenly">
                {Array.from({ length: 6 }, (_, index) => (
                  <View
                    key={`h-${index}`}
                    className="h-px w-full"
                    style={{ backgroundColor: gridColor, opacity: 0.28 }}
                  />
                ))}
              </View>

              {/* Soft Edge Dissolve into Background */}
              <LinearGradient
                colors={["transparent", "transparent", bgColor]}
                locations={[0, 0.45, 1]}
                className="absolute inset-0"
              />
            </View>

            {/* Brand Lockup */}
            <View className="flex-row items-center">
              <View className="mr-3 h-9 w-9 items-center justify-center rounded-xl border border-app-orange/40 bg-app-orange/15">
                <View
                  className="h-3.5 w-3.5 rounded-[3px] border-2 border-app-orange"
                  style={{ transform: [{ rotate: "45deg" }] }}
                />
              </View>
              <View>
                <Text className="text-xs font-black tracking-[3px] text-app-orange">
                  BGE ARENA
                </Text>
                <Text className="mt-0.5 text-[10px] font-semibold tracking-[1.5px] text-app-muted">
                  COMPETITIVE HUB
                </Text>
              </View>
            </View>

            {/* Headline */}
            <Text className="mt-7 text-[32px] font-black leading-[36px] tracking-tight text-app-text">
              {creatingAccount
                ? "Claim your spot\nin the Arena."
                : "Welcome back,\nplayer."}
            </Text>
            <Text className="mt-2 text-sm leading-5 text-app-muted">
              {creatingAccount
                ? "Set up your profile to join live brackets and events."
                : "Sign in to compete, track stats, and claim rewards."}
            </Text>
          </View>

          {/* Segmented Mode Toggle */}
          <View
            accessibilityRole="tablist"
            className="mb-6 flex-row rounded-2xl border border-app-border bg-app-surface p-1"
          >
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: !creatingAccount }}
              className={`h-11 flex-1 items-center justify-center rounded-xl ${
                !creatingAccount ? "bg-app-raised border border-app-border" : ""
              }`}
              onPress={() => switchMode(false)}
            >
              <Text
                className={`text-sm font-bold ${
                  !creatingAccount ? "text-app-text" : "text-app-muted"
                }`}
              >
                Sign In
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: creatingAccount }}
              className={`h-11 flex-1 items-center justify-center rounded-xl ${
                creatingAccount ? "bg-app-raised border border-app-border" : ""
              }`}
              onPress={() => switchMode(true)}
            >
              <Text
                className={`text-sm font-bold ${
                  creatingAccount ? "text-app-text" : "text-app-muted"
                }`}
              >
                Create Account
              </Text>
            </Pressable>
          </View>

          {/* Form Fields */}
          {creatingAccount ? (
            <View className="mb-4">
              <Text className="mb-2 text-[11px] font-bold uppercase tracking-[1.4px] text-app-muted">
                Display Name
              </Text>
              <View className={fieldShell("displayName")}>
                <View className={iconBadge("displayName")}>
                  <AppIcon name="account-outline" size={19} tone="muted" />
                </View>
                <TextInput
                  accessibilityLabel="Display name"
                  autoCapitalize="words"
                  className="ml-3 h-full flex-1 text-[15px] font-medium text-app-text"
                  maxLength={60}
                  onBlur={() => setFocusedField(null)}
                  onChangeText={setDisplayName}
                  onFocus={() => setFocusedField("displayName")}
                  onSubmitEditing={() => emailRef.current?.focus()}
                  placeholder="Your in-game name"
                  placeholderTextColor={placeholderColor}
                  returnKeyType="next"
                  value={displayName}
                />
              </View>
            </View>
          ) : null}

          <View className="mb-4">
            <Text className="mb-2 text-[11px] font-bold uppercase tracking-[1.4px] text-app-muted">
              Email Address
            </Text>
            <View className={fieldShell("email")}>
              <View className={iconBadge("email")}>
                <AppIcon name="email-outline" size={19} tone="muted" />
              </View>
              <TextInput
                ref={emailRef}
                accessibilityLabel="Email address"
                autoCapitalize="none"
                autoComplete="email"
                autoCorrect={false}
                className="ml-3 h-full flex-1 text-[15px] font-medium text-app-text"
                keyboardType="email-address"
                onBlur={() => setFocusedField(null)}
                onChangeText={setEmail}
                onFocus={() => setFocusedField("email")}
                onSubmitEditing={() => passwordRef.current?.focus()}
                placeholder="name@example.com"
                placeholderTextColor={placeholderColor}
                returnKeyType="next"
                value={email}
              />
            </View>
          </View>

          <View className="mb-2">
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-[11px] font-bold uppercase tracking-[1.4px] text-app-muted">
                Password
              </Text>
              {!creatingAccount ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() =>
                    showUnavailableMessage(
                      "Password reset is not available yet. Please contact BGE Arena support.",
                    )
                  }
                >
                  <Text className="text-xs font-bold text-app-accent">
                    Forgot Password?
                  </Text>
                </Pressable>
              ) : (
                <Text
                  className={`text-[11px] font-semibold ${
                    passwordLength >= 10 ? "text-app-accent" : "text-app-muted"
                  }`}
                >
                  {strengthLabel}
                </Text>
              )}
            </View>

            <View className={fieldShell("password")}>
              <View className={iconBadge("password")}>
                <AppIcon name="lock-outline" size={19} tone="muted" />
              </View>
              <TextInput
                ref={passwordRef}
                accessibilityLabel="Password"
                autoCapitalize="none"
                autoComplete={
                  creatingAccount ? "new-password" : "current-password"
                }
                className="ml-3 h-full flex-1 text-[15px] font-medium text-app-text"
                onBlur={() => setFocusedField(null)}
                onChangeText={setPassword}
                onFocus={() => setFocusedField("password")}
                onSubmitEditing={() => void submit()}
                placeholder={
                  creatingAccount
                    ? "At least 10 characters"
                    : "Enter your password"
                }
                placeholderTextColor={placeholderColor}
                returnKeyType="go"
                secureTextEntry={!showPassword}
                value={password}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? "Hide password" : "Show password"
                }
                className="h-10 w-10 items-center justify-center rounded-xl active:bg-app-surface"
                onPress={() => setShowPassword((visible) => !visible)}
              >
                <AppIcon
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  tone="muted"
                />
              </Pressable>
            </View>

            {/* Live Strength Segments (Sign Up Only) */}
            {creatingAccount ? (
              <View className="mt-2.5 flex-row gap-1.5 px-1">
                {[0, 1, 2, 3].map((segment) => (
                  <View
                    key={segment}
                    className={`h-1 flex-1 rounded-full ${strengthColor(segment)}`}
                  />
                ))}
              </View>
            ) : null}
          </View>

          {/* Status Banner */}
          {error ? (
            <View className="mt-4 rounded-r-2xl rounded-l-md border border-app-red/20 border-l-4 border-l-app-red bg-app-red/10 px-4 py-3">
              <Text className="text-xs font-medium leading-5 text-app-red">
                {error}
              </Text>
            </View>
          ) : notice ? (
            <View className="mt-4 rounded-r-2xl rounded-l-md border border-app-accent/25 border-l-4 border-l-app-accent bg-app-accent/10 px-4 py-3">
              <Text className="text-xs font-medium leading-5 text-app-text">
                {notice}
              </Text>
            </View>
          ) : null}

          {/* Primary Action */}
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: busy }}
            className={`mt-6 h-[56px] flex-row items-center justify-center rounded-2xl bg-app-accent ${
              busy ? "opacity-70" : "active:opacity-85"
            }`}
            disabled={busy}
            onPress={() => void submit()}
          >
            {busy ? (
              <ActivityIndicator color={bgColor} size="small" />
            ) : (
              <Text className="text-[15px] font-black tracking-[0.5px] text-app-accent-foreground">
                {creatingAccount ? "CREATE ACCOUNT" : "SIGN IN"}
              </Text>
            )}
          </Pressable>
        </View>

        {/* Bottom Social Auth Block */}
        {!creatingAccount ? (
          <View className="mt-8">
            <View className="mb-4 flex-row items-center">
              <View className="h-px flex-1 bg-app-border" />
              <Text className="mx-3 text-[11px] font-bold tracking-[2px] text-app-muted">
                OR CONTINUE WITH
              </Text>
              <View className="h-px flex-1 bg-app-border" />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              className="mb-4 h-[54px] flex-row items-center justify-center rounded-2xl border border-app-border bg-app-panel active:bg-app-raised"
              disabled={busy}
              onPress={() => setPhoneAuthOpen(true)}
            >
              <AppIcon name="phone-outline" size={19} tone="accent" />
              <Text className="ml-3 text-[15px] font-bold text-app-text">
                Continue with phone
              </Text>
            </Pressable>

          </View>
        ) : (
          <View className="mt-8 items-center">
            <Text className="text-center text-xs leading-5 text-app-muted">
              Already registered?{" "}
              <Text
                className="font-bold text-app-accent"
                onPress={() => switchMode(false)}
              >
                Sign In
              </Text>
            </Text>
          </View>
        )}
      </KeyboardAvoidingView>
      <PhoneEmailAuthModal
        onClose={() => setPhoneAuthOpen(false)}
        onVerified={(result) => void handlePhoneVerified(result)}
        visible={phoneAuthOpen}
      />
    </Page>
  );
}
