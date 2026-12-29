import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { TournamentCard, TournamentCardSkeleton } from '../../components/tournament-card';
import {
  AppIcon,
  TabHeader,
  Button,
  Card,
  NumericText,
  Page,
  SectionTitle,
  SkeletonBlock,
} from '../../components/ui';
import { useDashboardRefreshOnFocus } from '../../hooks/use-dashboard-refresh-on-focus';
import { formatRupees } from '../../lib/format';
import { useApp } from '../../state/app-state';
import { getTournamentStatus } from '../../lib/tournament-phase';
import { useCSSVariable } from 'uniwind';
import { UpdateTopButton } from '../../components/update-manager';

export default function ExploreScreen() {
  const { balance, tournaments, joinedTournamentIds, loading, refreshing, dataError, reload, now } = useApp();
  useDashboardRefreshOnFocus();
  const mutedColor = useCSSVariable('--color-app-muted');
  const [filter, setFilter] = useState('All games');
  const [search, setSearch] = useState('');
  const [visibleCupCount, setVisibleCupCount] = useState(20);
  const deferredSearch = useDeferredValue(search);
  const normalizedSearch = deferredSearch.trim().toLowerCase();
  const [notifyMessage, setNotifyMessage] = useState('');
  const openCups = useMemo(
    () =>
      tournaments.filter(
        (item) => !['Completed', 'Cancelled'].includes(getTournamentStatus(item, now)),
      ),
    [now, tournaments],
  );
  const availableGames = useMemo(
    () =>
      Array.from(
        new Set(openCups.map((item) => item.game.trim().toUpperCase()).filter(Boolean)),
      ),
    [openCups],
  );
  const filters = useMemo(() => ['All games', ...availableGames], [availableGames]);
  useEffect(() => {
    if (filter !== 'All games' && !availableGames.includes(filter)) {
      setFilter('All games');
    }
  }, [availableGames, filter]);
  const visibleCups = useMemo(
    () =>
      openCups.filter((item) => {
        const matchesFilter =
          filter === 'All games' || item.game.trim().toUpperCase() === filter;
        const matchesSearch = `${item.game} ${item.title}`.toLowerCase().includes(normalizedSearch);
        return matchesFilter && matchesSearch;
      }),
    [filter, normalizedSearch, openCups],
  );
  const liveCount = useMemo(
    () => tournaments.filter((item) => getTournamentStatus(item, now) === 'Live').length,
    [now, tournaments],
  );
  const showEmptyNotify = filter === 'All games' && !normalizedSearch;

  const handleNotify = () => {
    setNotifyMessage('Push notifications are not available yet.');
  };

  return (
    <Page
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      onRefresh={() => reload().catch(() => undefined)}
      refreshing={refreshing}
    >
      {dataError ? (
        <Card className="mb-4 p-4">
          <Text className="text-sm font-bold text-app-red">Couldn’t load cups</Text>
          <Text className="mt-1 text-xs leading-5 text-app-muted">{dataError}</Text>
        </Card>
      ) : null}

      <TabHeader title="BGE ARENA" rightAction={<UpdateTopButton />} />

      <Card className="mb-4 overflow-hidden border-app-hairline">
        <View className="bg-app-raised/70 p-4">
          <View className="flex-row items-center gap-3">
            <View className="min-w-0 flex-1">
              <Text
                adjustsFontSizeToFit
                className="text-[20px] font-black leading-6 tracking-[-0.4px] text-app-text"
                numberOfLines={1}
              >
                Drop into the next lobby
              </Text>
              <Text className="mt-1 text-xs font-medium text-app-muted">Squad slots open daily</Text>
            </View>
            <View className="h-11 w-11 items-center justify-center rounded-2xl border border-app-accent/20 bg-app-accent-soft">
              <AppIcon name="sword-cross" size={22} tone="accent" />
            </View>
          </View>
          <Button
            className="mt-4"
            icon={<AppIcon name="trophy-outline" size={17} tone="background" />}
            label="My Tournaments"
            onPress={() => router.navigate('/(tabs)/my-tournaments')}
          />
        </View>
      </Card>

      <View className="mb-4 flex-row gap-3">
        <Card className="min-w-0 flex-1 flex-row items-center gap-3 border-app-hairline p-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-app-accent-soft">
            <AppIcon name="wallet-outline" size={18} tone="accent" />
          </View>
          <View className="min-w-0 flex-1">
            {loading ? (
              <SkeletonBlock className="h-5 w-16" />
            ) : (
              <NumericText className="text-base font-black text-app-text">{formatRupees(balance)}</NumericText>
            )}
            <Text className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.8px] text-app-muted">
              Balance
            </Text>
          </View>
        </Card>
        <Card className="min-w-0 flex-1 flex-row items-center gap-3 border-app-hairline p-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-app-cyan/10">
            <AppIcon name="trophy-outline" size={18} tone="cyan" />
          </View>
          <View className="min-w-0 flex-1">
            {loading ? (
              <SkeletonBlock className="h-5 w-6" />
            ) : (
              <NumericText className="text-base font-black text-app-text">{liveCount}</NumericText>
            )}
            <Text className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.8px] text-app-muted">
              Live cups
            </Text>
          </View>
        </Card>
      </View>

      <View className="mb-2 h-11 flex-row items-center gap-3 rounded-2xl border border-app-border bg-app-panel px-4">
        <AppIcon name="magnify" size={19} tone="muted" />
        <TextInput
          accessibilityLabel="Search cups or games"
          className="flex-1 py-2 text-sm text-app-text"
          onChangeText={(value) => {
            setSearch(value);
            setVisibleCupCount(20);
          }}
          placeholder="Search cups or games"
          placeholderTextColor={typeof mutedColor === 'string' ? mutedColor : '#94a3b8'}
          returnKeyType="search"
          value={search}
        />
        {search ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            className="h-8 w-8 items-center justify-center"
            onPress={() => {
              setSearch('');
              setVisibleCupCount(20);
            }}
          >
            <AppIcon name="close-circle" size={18} tone="muted" />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        className="mb-1 flex-grow-0"
        contentContainerClassName="gap-2 pr-1"
      >
        {filters.map((item) => {
          const selected = filter === item;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={`min-h-9 items-center justify-center rounded-full border px-3.5 ${
                selected
                  ? 'border-app-accent bg-app-accent'
                  : 'border-app-border bg-app-surface active:bg-app-raised'
              }`}
              onPress={() => {
                setFilter(item);
                setVisibleCupCount(20);
              }}
            >
              <Text
                className={`text-[10px] font-extrabold tracking-[0.4px] ${
                  selected ? 'text-app-accent-foreground' : 'text-app-muted'
                }`}
              >
                {item === 'All games' ? 'ALL' : item}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <SectionTitle
        title="Tournaments"
        action={
          <NumericText className="text-[10px] font-bold text-app-muted">
            {loading ? '— live' : `${liveCount} live`}
          </NumericText>
        }
      />

      {loading ? (
        <View accessible accessibilityLabel="Loading open cups">
          {[0, 1].map((item) => (
            <TournamentCardSkeleton key={`cup-skeleton-${item}`} />
          ))}
        </View>
      ) : visibleCups.length > 0 ? (
        visibleCups.slice(0, visibleCupCount).map((tournament) => (
          <TournamentCard
            key={tournament.id}
            tournament={tournament}
            joined={joinedTournamentIds.includes(tournament.id)}
          />
        ))
      ) : !dataError ? (
        <Card className="flex-row items-center gap-3 border-app-hairline px-3 py-3">
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-app-accent-soft">
            <AppIcon name="trophy-outline" size={18} tone="accent" />
          </View>
          <Text className="min-w-0 flex-1 text-[11px] font-bold text-app-text">
            {showEmptyNotify ? 'No cups live right now' : 'No matching cups'}
          </Text>
          {showEmptyNotify ? (
            <Pressable
              accessibilityRole="button"
              className="rounded-full border border-app-accent/25 bg-app-accent-soft px-3 py-2 active:opacity-70"
              onPress={handleNotify}
            >
              <Text className="text-[9px] font-extrabold text-app-accent">Notify me</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              className="rounded-full border border-app-border bg-app-raised px-3 py-2 active:opacity-70"
              onPress={() => {
                setFilter('All games');
                setSearch('');
                setVisibleCupCount(20);
              }}
            >
              <Text className="text-[9px] font-extrabold text-app-muted">Reset</Text>
            </Pressable>
          )}
        </Card>
      ) : null}
      {!loading && visibleCups.length > visibleCupCount ? (
        <Button
          className="mb-3"
          label={`Show more cups (${visibleCups.length - visibleCupCount} remaining)`}
          onPress={() => setVisibleCupCount((count) => count + 20)}
          variant="secondary"
        />
      ) : null}
      {notifyMessage && showEmptyNotify ? (
        <Text accessibilityLiveRegion="polite" className="mt-2 px-1 text-[10px] text-app-muted">
          {notifyMessage}
        </Text>
      ) : null}
    </Page>
  );
}
