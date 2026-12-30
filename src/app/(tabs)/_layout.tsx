import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCSSVariable } from 'uniwind';
import { AppIcon } from '../../components/ui';

const tabIcons: Record<
  string,
  {
    active: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
    inactive: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  }
> = {
  index: { active: 'compass', inactive: 'compass-outline' },
  'my-tournaments': { active: 'trophy', inactive: 'trophy-outline' },
  wallet: { active: 'wallet', inactive: 'wallet-outline' },
  profile: { active: 'account-circle', inactive: 'account-circle-outline' },
};

function ArenaTabBar({
  state,
  descriptors,
  navigation,
  desktop,
}: BottomTabBarProps & { desktop: boolean }) {
  const insets = useSafeAreaInsets();
  const panelColor = useCSSVariable('--color-app-panel');
  const pageColor = useCSSVariable('--color-app-bg');

  return (
    <View
      className={
        desktop
          ? 'h-full border-r border-app-border bg-app-surface px-4'
          : 'w-full bg-app-bg px-4 pt-2'
      }
      style={
        desktop
          ? {
              width: 256,
              minWidth: 256,
              maxWidth: 256,
              paddingTop: Math.max(insets.top, 24),
              paddingBottom: Math.max(insets.bottom, 16),
            }
          : {
              backgroundColor: typeof pageColor === 'string' ? pageColor : '#0b0e13',
              paddingBottom: Math.max(insets.bottom, 10),
            }
      }
    >
      {desktop ? (
        <View className="mb-8 flex-row items-center gap-3 px-2">
          <AppIcon name="sword-cross" size={26} tone="accent" />
          <View>
            <Text className="text-sm font-black tracking-[1.4px] text-app-text">BGE ARENA</Text>
            <Text className="mt-0.5 text-[9px] font-bold tracking-[1.5px] text-app-muted">
              PLAYER PORTAL
            </Text>
          </View>
        </View>
      ) : null}
      <View
        className={
          desktop
            ? 'w-full flex-col gap-2'
            : 'mx-auto w-full max-w-xl flex-row rounded-full border border-app-border bg-app-panel px-1.5 py-1.5'
        }
        style={{
          ...(desktop
            ? {}
            : {
                backgroundColor:
                  typeof panelColor === 'string' ? panelColor : '#131820',
                elevation: 10,
                shadowColor: '#000000',
                shadowOffset: { width: 0, height: 5 },
                shadowOpacity: 0.3,
                shadowRadius: 12,
              }),
        }}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const options = descriptors[route.key].options;
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : typeof options.title === 'string'
                ? options.title
                : route.name;
          const icons = tabIcons[route.name] ?? { active: 'circle' as const, inactive: 'circle-outline' as const };
          const iconName = focused ? icons.active : icons.inactive;

          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              className={`${desktop ? 'min-h-12 w-full flex-row justify-start gap-3 rounded-xl px-4' : 'min-h-[54px] flex-1 flex-col items-center justify-center rounded-full'} ${
                focused ? 'bg-app-accent' : 'active:bg-app-raised'
              }`}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  navigation.navigate(route.name, route.params);
                }
              }}
            >
              <AppIcon name={iconName} size={19} tone={focused ? 'background' : 'muted'} />
              <Text
                numberOfLines={1}
                className={`${desktop ? 'min-w-0 flex-1 text-left text-sm' : 'mt-1 px-0.5 text-[9px]'} ${
                  focused
                    ? 'font-extrabold text-app-accent-foreground'
                    : 'font-semibold text-app-muted'
                }`}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function PlayerTabsLayout() {
  const { width } = useWindowDimensions();
  const desktop = width >= 1024;
  const background = useCSSVariable('--color-app-bg');
  const backgroundColor = typeof background === 'string' ? background : '#0b0e13';

  return (
    <Tabs
      tabBar={(props) => <ArenaTabBar {...props} desktop={desktop} />}
      screenOptions={{
        headerShown: false,
        lazy: false,
        tabBarPosition: desktop ? 'left' : 'bottom',
        tabBarStyle: desktop
          ? { width: 256, backgroundColor: 'transparent', borderRightWidth: 0 }
          : { backgroundColor, borderTopWidth: 0 },
        sceneStyle: { backgroundColor },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Explore' }} />
      <Tabs.Screen name="my-tournaments" options={{ title: 'My Tournaments' }} />
      <Tabs.Screen name="wallet" options={{ title: 'Wallet' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
