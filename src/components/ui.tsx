import { useCallback, useState } from 'react';
import type { ComponentProps, PropsWithChildren, ReactNode } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useCSSVariable } from 'uniwind';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
  type PressableProps,
  type ScrollViewProps,
  type TextProps,
  type ViewProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type IconTone = 'accent' | 'muted' | 'text' | 'background' | 'bg' | 'green' | 'red' | 'cyan' | 'purple' | 'orange';
type AppIconProps = ComponentProps<typeof MaterialCommunityIcons> & { tone?: IconTone };

const iconTokens: Record<IconTone, string> = {
  accent: '--color-app-accent',
  muted: '--color-app-muted',
  text: '--color-app-text',
  background: '--color-app-accent-foreground',
  bg: '--color-app-accent-foreground',
  green: '--color-app-green',
  red: '--color-app-red',
  cyan: '--color-app-cyan',
  purple: '--color-app-purple',
  orange: '--color-app-orange',
};

const iconFallbacks: Record<IconTone, string> = {
  accent: '#f5b800',
  muted: '#94a3b8',
  text: '#f5f6f8',
  background: '#0b0e13',
  bg: '#0b0e13',
  green: '#68d391',
  red: '#ff8c82',
  cyan: '#65dce8',
  purple: '#a78bfa',
  orange: '#ffb36b',
};

export function AppIcon({ tone = 'muted', color, ...props }: AppIconProps) {
  const tokenColor = useCSSVariable(iconTokens[tone]);
  const resolvedColor = color ?? (typeof tokenColor === 'string' ? tokenColor : iconFallbacks[tone]);
  return <MaterialCommunityIcons {...props} color={resolvedColor} />;
}

export function TabHeader({
  title,
  icon,
  rightAction,
}: {
  title: string;
  icon?: ComponentProps<typeof MaterialCommunityIcons>['name'];
  rightAction?: ReactNode;
}) {
  return (
    <View className="mb-4 flex-row items-center justify-between">
      <View className="flex-row items-center gap-2.5">
        {icon ? (
          <View className="h-10 w-10 items-center justify-center rounded-full border border-app-accent/15 bg-app-accent-soft">
            <AppIcon name={icon} size={21} tone="accent" />
          </View>
        ) : (
          <Image
            accessibilityLabel="BGE warrior emblem"
            className="h-10 w-10 rounded-full"
            source={require('../../assets/bge-app-icon.png')}
          />
        )}
        <Text numberOfLines={1} className="text-[15px] font-black tracking-[1.1px] text-app-text">
          {title}
        </Text>
      </View>
      {rightAction ?? (
        <View className="rounded-full border border-app-border bg-app-surface px-3 py-1.5">
          <Text className="text-[9px] font-extrabold tracking-[1.2px] text-app-muted">PLAYER</Text>
        </View>
      )}
    </View>
  );
}

export function Page({
  children,
  className = '',
  refreshing = false,
  onRefresh,
  showRefreshIndicator = true,
  keyboardDismissMode,
  keyboardShouldPersistTaps,
}: PropsWithChildren<
  {
    className?: string;
    refreshing?: boolean;
    onRefresh?: () => Promise<void> | void;
    showRefreshIndicator?: boolean;
  } & Pick<ScrollViewProps, 'keyboardDismissMode' | 'keyboardShouldPersistTaps'>
>) {
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const accentColor = useCSSVariable('--color-app-accent');
  const panelColor = useCSSVariable('--color-app-panel');
  const refreshColor = showRefreshIndicator
    ? typeof accentColor === 'string'
      ? accentColor
      : '#f5b800'
    : 'transparent';
  const refreshBackground = showRefreshIndicator
    ? typeof panelColor === 'string'
      ? panelColor
      : '#131820'
    : 'transparent';
  const handleRefresh = useCallback(async () => {
    if (!onRefresh) return;
    setPullRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setPullRefreshing(false);
    }
  }, [onRefresh]);

  return (
    <View className="flex-1 bg-app-bg">
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
        <ScrollView
          className="flex-1 bg-app-bg"
          contentContainerClassName={`mx-auto w-full max-w-5xl px-5 pb-6 pt-4 md:px-8 ${className}`}
          keyboardDismissMode={keyboardDismissMode}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                colors={[refreshColor]}
                onRefresh={() => void handleRefresh()}
                progressBackgroundColor={refreshBackground}
                refreshing={pullRefreshing || refreshing}
                tintColor={refreshColor}
              />
            ) : undefined
          }
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

export function Card({ children, className = '', ...props }: PropsWithChildren<ViewProps & { className?: string }>) {
  return (
    <View className={`rounded-[24px] border border-app-border/90 bg-app-panel shadow-sm ${className}`} {...props}>
      {children}
    </View>
  );
}

export function SkeletonBlock({ className }: { className: string }) {
  return <View accessibilityElementsHidden className={`rounded-full bg-app-raised ${className}`} />;
}

export function NumericText({ children, style, ...props }: PropsWithChildren<TextProps>) {
  return (
    <Text {...props} style={[style, { fontVariant: ['tabular-nums'] }]}>
      {children}
    </Text>
  );
}

type ButtonProps = PressableProps & {
  label: string;
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger';
  icon?: ReactNode;
  className?: string;
};

const buttonStyle = {
  primary: 'bg-app-accent',
  secondary: 'border border-app-border bg-app-raised',
  quiet: 'bg-transparent',
  danger: 'bg-app-red/15',
} as const;

const buttonTextStyle = {
  primary: 'text-app-accent-foreground',
  secondary: 'text-app-text',
  quiet: 'text-app-muted',
  danger: 'text-app-red',
} as const;

const disabledButtonStyle = {
  primary: 'border border-app-border bg-app-raised',
  secondary: 'border border-app-border bg-app-surface',
  quiet: 'bg-transparent',
  danger: 'border border-app-red/20 bg-app-red/10',
} as const;

const disabledButtonTextStyle = {
  primary: 'text-app-muted',
  secondary: 'text-app-muted',
  quiet: 'text-app-muted',
  danger: 'text-app-red',
} as const;

export function Button({
  label,
  variant = 'primary',
  icon,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      className={`min-h-12 flex-row items-center justify-center gap-2 rounded-2xl px-5 py-3 ${
        disabled ? disabledButtonStyle[variant] : `${buttonStyle[variant]} active:opacity-80`
      } ${className}`}
      disabled={disabled}
      {...props}
    >
      {icon}
      <Text className={`text-sm font-extrabold ${disabled ? disabledButtonTextStyle[variant] : buttonTextStyle[variant]}`}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SectionTitle({
  title,
  action,
}: {
  title: string;
  action?: ReactNode;
}) {
  return (
    <View className="mb-3 mt-4 flex-row items-center justify-between">
      <Text className="text-lg font-extrabold tracking-tight text-app-text">{title}</Text>
      {action}
    </View>
  );
}

export function Eyebrow({ children }: PropsWithChildren) {
  return <Text className="text-[10px] font-extrabold uppercase tracking-[2px] text-app-muted">{children}</Text>;
}

export function StatusPill({
  label,
  tone = 'muted',
}: {
  label: string;
  tone?: 'accent' | 'green' | 'red' | 'muted';
}) {
  const toneStyle = {
    accent: 'border-app-accent/15 bg-app-accent/10 text-app-accent',
    green: 'border-app-green/15 bg-app-green/10 text-app-green',
    red: 'border-app-red/15 bg-app-red/10 text-app-red',
    muted: 'border-app-border bg-app-raised text-app-muted',
  } as const;
  const [borderStyle, backgroundStyle, textStyle] = toneStyle[tone].split(' ');

  return (
    <View className={`self-start rounded-full border px-3 py-1.5 ${borderStyle} ${backgroundStyle}`}>
      <Text className={`text-[10px] font-extrabold uppercase tracking-wider ${textStyle}`}>
        {label}
      </Text>
    </View>
  );
}

export function StatCard({
  label,
  value,
  icon,
  accent = 'text-app-accent',
}: {
  label: string;
  value: string;
  icon: ReactNode;
  accent?: string;
}) {
  return (
    <Card className="min-w-0 flex-1 p-4">
      <View className="mb-3 flex-row items-center justify-between">
        <Text className="text-[10px] font-bold uppercase tracking-wider text-app-muted">{label}</Text>
        {icon}
      </View>
      <NumericText className={`text-2xl font-black ${accent}`}>{value}</NumericText>
    </Card>
  );
}

export function IconButton({
  children,
  label,
  ...props
}: PropsWithChildren<PressableProps & { label: string }>) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-11 w-11 items-center justify-center rounded-full border border-app-border bg-app-panel active:bg-app-raised"
      {...props}
    >
      {children}
    </Pressable>
  );
}
