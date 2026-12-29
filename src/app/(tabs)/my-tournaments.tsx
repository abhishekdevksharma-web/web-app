import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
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
  StatusPill,
} from '../../components/ui';
import { useDashboardRefreshOnFocus } from '../../hooks/use-dashboard-refresh-on-focus';
import { useApp } from '../../state/app-state';
import { getTournamentStatus } from '../../lib/tournament-phase';
import { UpdateTopButton } from '../../components/update-manager';

const logFilters = ['All', 'Upcoming', 'History'] as const;
type LogFilter = (typeof logFilters)[number];

export default function MyTournamentsScreen() {
  const { tournaments, joinedTournamentIds, loading, refreshing, dataError, reload, now } = useApp();
  const navigationInProgress = useRef(false);
  const [openingHistoryTournament, setOpeningHistoryTournament] = useState(false);
  useDashboardRefreshOnFocus();
  useFocusEffect(
    useCallback(() => {
      navigationInProgress.current = false;
      setOpeningHistoryTournament(false);
    }, []),
  );
  const [logFilter, setLogFilter] = useState<LogFilter>('All');
  const [upcomingVisibleCount, setUpcomingVisibleCount] = useState(20);
  const [historyVisibleCount, setHistoryVisibleCount] = useState(20);
  const joined = useMemo(
    () => tournaments.filter((item) => joinedTournamentIds.includes(item.id)),
    [joinedTournamentIds, tournaments],
  );
  const upcoming = useMemo(
    () =>
      joined.filter(
        (item) => !['Completed', 'Cancelled'].includes(getTournamentStatus(item, now)),
      ),
    [joined, now],
  );
  const history = useMemo(
    () =>
      joined.filter((item) => ['Completed', 'Cancelled'].includes(getTournamentStatus(item, now))),
    [joined, now],
  );
  const completed = useMemo(
    () => history.filter((item) => getTournamentStatus(item, now) === 'Completed'),
    [history, now],
  );
  const showUpcoming = logFilter !== 'History';
  const showHistory = logFilter !== 'Upcoming';
  const openHistoryTournament = (tournamentId: string) => {
    if (navigationInProgress.current) return;
    navigationInProgress.current = true;
    setOpeningHistoryTournament(true);
    router.navigate(`/tournament/${tournamentId}`);
  };

  return (
    <Page onRefresh={() => reload().catch(() => undefined)} refreshing={refreshing}>
      {dataError ? (
        <Card className="mb-4 p-4">
          <Text className="text-sm font-bold text-app-red">Tournament history could not be loaded</Text>
          <Text className="mt-1 text-xs leading-5 text-app-muted">{dataError}</Text>
        </Card>
      ) : null}
      <TabHeader title="My Tournaments" icon="sword-cross" rightAction={<UpdateTopButton />} />

      <Card className="mb-4 flex-row p-3">
        {[
          { label: 'Registered', value: loading ? '—' : String(upcoming.length) },
          { label: 'Completed', value: loading ? '—' : String(completed.length) },
          { label: 'Win rate', value: '—' },
        ].map((stat, index) => (
          <View
            key={stat.label}
            className={`min-w-0 flex-1 items-center justify-center py-1 ${
              index > 0 ? 'border-l border-app-hairline' : ''
            }`}
          >
            <Text className="text-[9px] font-bold uppercase tracking-wider text-app-muted">{stat.label}</Text>
            {loading && stat.label !== 'Win rate' ? (
              <SkeletonBlock className="mt-1 h-6 w-8" />
            ) : (
              <NumericText
                className={`mt-1 text-xl font-black ${
                  stat.label === 'Win rate' ? 'text-app-accent' : 'text-app-text'
                }`}
              >
                {stat.value}
              </NumericText>
            )}
          </View>
        ))}
      </Card>

      <View className="flex-row rounded-2xl border border-app-border bg-app-surface p-1">
        {logFilters.map((item) => {
          const selected = logFilter === item;
          const count = loading
            ? '—'
            : item === 'Upcoming'
              ? upcoming.length
              : item === 'History'
                ? history.length
                : joined.length;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              className={`min-h-10 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl px-2 ${
                selected ? 'bg-app-raised' : ''
              }`}
              onPress={() => {
                setLogFilter(item);
                setUpcomingVisibleCount(20);
                setHistoryVisibleCount(20);
              }}
            >
              <Text className={`text-xs font-extrabold ${selected ? 'text-app-text' : 'text-app-muted'}`}>
                {item}
              </Text>
              {loading ? (
                <SkeletonBlock className="h-3 w-5" />
              ) : (
                <NumericText
                  className={`text-[10px] font-bold ${selected ? 'text-app-accent' : 'text-app-muted/70'}`}
                >
                  {count}
                </NumericText>
              )}
            </Pressable>
          );
        })}
      </View>

      {showUpcoming ? (
        <>
          <SectionTitle
            title="Upcoming & live"
            action={
              loading ? (
                <SkeletonBlock className="h-3 w-6" />
              ) : (
                <NumericText className="text-xs font-bold text-app-muted">{upcoming.length}</NumericText>
              )
            }
          />
          {loading ? (
            <TournamentCardSkeleton />
          ) : upcoming.length ? (
            upcoming.slice(0, upcomingVisibleCount).map((tournament) => (
              <TournamentCard key={tournament.id} tournament={tournament} joined />
            ))
          ) : !dataError ? (
            <Card className="p-4">
              <View className="flex-row items-start gap-4">
                <View className="h-11 w-11 items-center justify-center rounded-2xl bg-app-surface">
                  <AppIcon name="calendar-search" size={23} tone="muted" />
                </View>
                <View className="flex-1">
                  <Text className="text-base font-extrabold text-app-text">No active tournaments yet</Text>
                  <Text className="mt-1 text-sm leading-5 text-app-muted">
                    Open cups you join will appear here.
                  </Text>
                </View>
              </View>
            </Card>
          ) : null}
          {!loading && upcoming.length > upcomingVisibleCount ? (
            <Button
              className="mb-3"
              label={`Show more (${upcoming.length - upcomingVisibleCount} remaining)`}
              onPress={() => setUpcomingVisibleCount((count) => count + 20)}
              variant="secondary"
            />
          ) : null}
        </>
      ) : null}

      {showHistory ? (
        <>
          <SectionTitle
            title="Match history"
            action={
              loading ? (
                <SkeletonBlock className="h-3 w-6" />
              ) : (
                <NumericText className="text-xs font-bold text-app-muted">{history.length}</NumericText>
              )
            }
          />
          {loading ? (
            <TournamentCardSkeleton />
          ) : history.length ? (
            history.slice(0, historyVisibleCount).map((tournament) => (
              <Pressable
                key={tournament.id}
                accessibilityRole="button"
                className="mb-4 active:opacity-80"
                disabled={openingHistoryTournament}
                onPress={() => openHistoryTournament(tournament.id)}
              >
                <Card className="flex-row items-center gap-3.5 p-4">
                  <View
                    className={`h-11 w-11 items-center justify-center rounded-2xl ${
                      getTournamentStatus(tournament, now) === 'Cancelled' ? 'bg-app-red/10' : 'bg-app-green/10'
                    }`}
                  >
                    <AppIcon
                      name={getTournamentStatus(tournament, now) === 'Cancelled' ? 'close-circle-outline' : 'trophy-outline'}
                      size={22}
                      tone={getTournamentStatus(tournament, now) === 'Cancelled' ? 'red' : 'green'}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-sm font-extrabold text-app-text">{tournament.title}</Text>
                    <Text className="mt-1 text-xs text-app-muted">
                      {tournament.game} · {tournament.startsAt}
                    </Text>
                  </View>
                  <View className="items-end gap-2">
                    <StatusPill
                      label={getTournamentStatus(tournament, now) === 'Cancelled' ? 'Cancelled' : 'Completed'}
                      tone={getTournamentStatus(tournament, now) === 'Cancelled' ? 'red' : 'green'}
                    />
                    <AppIcon name="chevron-right" size={18} tone="muted" />
                  </View>
                </Card>
              </Pressable>
            ))
          ) : !dataError ? (
            <Card className="flex-row items-center gap-3 p-4">
              <AppIcon name="history" size={21} tone="muted" />
              <Text className="flex-1 text-sm text-app-muted">Completed matches will appear here.</Text>
            </Card>
          ) : null}
          {!loading && history.length > historyVisibleCount ? (
            <Button
              className="mb-3"
              label={`Show more history (${history.length - historyVisibleCount} remaining)`}
              onPress={() => setHistoryVisibleCount((count) => count + 20)}
              variant="secondary"
            />
          ) : null}
        </>
      ) : (
        null
      )}
    </Page>
  );
}
