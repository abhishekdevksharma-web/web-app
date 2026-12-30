import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import type {
  Tournament,
  TournamentRosterInput,
  TournamentRosterMember,
  WalletTransaction,
  WithdrawalRequest,
} from '../types';
import type { TeamMember as CachedTeamMember } from '../lib/team-cache';
import { useAuth } from './auth-state';
import { getTournamentStatus } from '../lib/tournament-phase';

export type AppState = {
  serverTime: string | null;
  balance: number;
  tournaments: Tournament[];
  joinedTournamentIds: string[];
  pendingPaymentTournamentIds: string[];
  websiteSeededPendingPaymentTournamentIds: string[];
  paidTournamentIds: string[];
  registrationRosters: Record<string, TournamentRosterMember[]>;
  transactions: WalletTransaction[];
  withdrawals: WithdrawalRequest[];
};

export const initialState: AppState = {
  serverTime: null,
  balance: 0,
  tournaments: [],
  joinedTournamentIds: [],
  pendingPaymentTournamentIds: [],
  websiteSeededPendingPaymentTournamentIds: [],
  paidTournamentIds: [],
  registrationRosters: {},
  transactions: [],
  withdrawals: [],
};

const DASHBOARD_REFRESH_INTERVAL_MS = 120_000;
const DASHBOARD_RETRY_COOLDOWN_MS = 60_000;

type AppContextValue = AppState & {
  loading: boolean;
  refreshing: boolean;
  dataError: string;
  now: number;
  reload: (options?: { dedupe?: boolean; showIndicator?: boolean }) => Promise<void>;
  reloadIfStale: () => Promise<void>;
  joinTournament: (
    id: string,
    roster?: TournamentRosterInput,
    options?: { saveTeam?: boolean },
  ) => Promise<
    | { status: 'joined'; teamMembers?: CachedTeamMember[] }
    | { status: 'already-joined' | 'insufficient-balance' | 'unavailable' }
  >;
  cancelTournamentRegistration: (id: string) => Promise<void>;
  updateTournamentRoster: (id: string, roster: TournamentRosterInput) => Promise<void>;
  requestWithdrawal: (
    amount: number,
    upiId: string,
  ) => Promise<'requested' | 'invalid' | 'insufficient-balance'>;
  payTournament: (id: string) => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState(initialState);
  const [loadState, setLoadState] = useState<{ userId: string | null; loading: boolean }>({
    userId: null,
    loading: false,
  });
  const [refreshState, setRefreshState] = useState<{ userId: string | null; refreshing: boolean }>({
    userId: null,
    refreshing: false,
  });
  const [dataError, setDataError] = useState('');
  const [clockTick, setClockTick] = useState(Date.now());
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState(0);
  const { user, request } = useAuth();
  const userId = user?.id ?? null;
  const activeUserId = useRef(userId);
  const loadedUserId = useRef<string | null>(null);
  const lastSuccessfulLoadAt = useRef<number | null>(null);
  const lastAttempt = useRef<{ userId: string; at: number } | null>(null);
  const requestId = useRef(0);
  const inFlightReload = useRef<{ userId: string; promise: Promise<void> } | null>(null);
  activeUserId.current = userId;
  const loading = Boolean(userId) && (loadState.userId !== userId || loadState.loading);
  const refreshing = Boolean(userId) && refreshState.userId === userId && refreshState.refreshing;

  useEffect(() => {
    const timer = setInterval(() => setClockTick(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);
  const now = clockTick + serverClockOffsetMs;

  const reload = useCallback(async (options: { dedupe?: boolean; showIndicator?: boolean } = {}) => {
    if (!userId) return;
    const pending = inFlightReload.current;
    if (options.dedupe !== false && pending?.userId === userId) {
      await pending.promise;
      return;
    }

    const alreadyLoaded = loadedUserId.current === userId;
    const currentRequestId = ++requestId.current;
    lastAttempt.current = { userId, at: Date.now() };
    if (!alreadyLoaded) {
      setLoadState({ userId, loading: true });
      setRefreshState({ userId, refreshing: false });
    } else {
      setRefreshState({ userId, refreshing: options.showIndicator !== false });
    }

    const task = (async () => {
      try {
        const dashboard = await request<AppState>('/api/player/dashboard');
        if (activeUserId.current !== userId || requestId.current !== currentRequestId) return;
        if (dashboard.serverTime) {
          setServerClockOffsetMs(Date.parse(dashboard.serverTime) - Date.now());
        }
        setState({
          ...dashboard,
          registrationRosters: dashboard.registrationRosters ?? {},
          websiteSeededPendingPaymentTournamentIds:
            dashboard.websiteSeededPendingPaymentTournamentIds ?? [],
        });
        loadedUserId.current = userId;
        lastSuccessfulLoadAt.current = Date.now();
        setDataError('');
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to load your player data.';
        if (activeUserId.current === userId && requestId.current === currentRequestId) setDataError(message);
        throw error;
      } finally {
        if (activeUserId.current === userId && requestId.current === currentRequestId) {
          if (!alreadyLoaded) setLoadState({ userId, loading: false });
          setRefreshState({ userId, refreshing: false });
        }
      }
    })();
    inFlightReload.current = { userId, promise: task };

    try {
      await task;
    } finally {
      if (inFlightReload.current?.promise === task) inFlightReload.current = null;
    }
  }, [request, userId]);

  const reloadIfStale = useCallback(async () => {
    if (!userId) return;
    const lastLoadedAt = lastSuccessfulLoadAt.current;
    if (
      loadedUserId.current === userId &&
      lastLoadedAt !== null &&
      Date.now() - lastLoadedAt < DASHBOARD_REFRESH_INTERVAL_MS
    ) {
      return;
    }
    const previousAttempt = lastAttempt.current;
    if (
      previousAttempt?.userId === userId &&
      Date.now() - previousAttempt.at < DASHBOARD_RETRY_COOLDOWN_MS
    ) {
      return;
    }
    await reload({ showIndicator: false });
  }, [reload, userId]);

  useEffect(() => {
    if (!userId) {
      loadedUserId.current = null;
      lastSuccessfulLoadAt.current = null;
      lastAttempt.current = null;
      requestId.current += 1;
      inFlightReload.current = null;
      setState(initialState);
      setDataError('');
      setLoadState({ userId: null, loading: false });
      setRefreshState({ userId: null, refreshing: false });
      return;
    }
    if (loadedUserId.current !== userId) {
      setState(initialState);
      setDataError('');
      setLoadState({ userId, loading: true });
    }
    void reload().catch(() => undefined);
  }, [reload, userId]);

  const joinTournament = useCallback(
    async (id: string, roster?: TournamentRosterInput, options: { saveTeam?: boolean } = {}) => {
      const tournament = state.tournaments.find((item) => item.id === id);
      if (
        !tournament ||
        getTournamentStatus(tournament, now) !== 'Registration open' ||
        tournament.registered >= tournament.capacity
      ) {
        return { status: 'unavailable' as const };
      }
      if (state.joinedTournamentIds.includes(id)) return { status: 'already-joined' as const };
      const scheduled = tournament.registrationStartsAt !== null;
      if (!scheduled && state.balance < tournament.entryFee) {
        return { status: 'insufficient-balance' as const };
      }

      const result = await request<{
        paymentStatus: 'PENDING' | 'PAID' | 'NOT_REQUIRED';
        balance: number;
        teamMembers?: CachedTeamMember[];
      }>(`/api/player/tournaments/${encodeURIComponent(id)}/join`, {
        method: 'POST',
        ...(roster
          ? { body: { roster, ...(options.saveTeam ? { saveTeam: true } : {}) } }
          : {}),
      });
      setState((current) => ({
        ...current,
        balance: result.balance,
        registrationRosters: {
          ...current.registrationRosters,
          [id]: roster
            ? [
                { ...roster.captain, isCaptain: true },
                ...roster.teammates.map((member) => ({ ...member, isCaptain: false })),
              ]
            : [],
        },
        tournaments: current.tournaments.map((item) =>
          item.id === id ? { ...item, registered: item.registered + 1 } : item,
        ),
        joinedTournamentIds: [...current.joinedTournamentIds, id],
        pendingPaymentTournamentIds:
          result.paymentStatus === 'PENDING'
            ? [...current.pendingPaymentTournamentIds, id]
            : current.pendingPaymentTournamentIds,
        paidTournamentIds:
          result.paymentStatus === 'PAID' ? [...current.paidTournamentIds, id] : current.paidTournamentIds,
      }));
      return {
        status: 'joined' as const,
        ...(result.teamMembers ? { teamMembers: result.teamMembers } : {}),
      };
    },
    [now, request, state.balance, state.joinedTournamentIds, state.tournaments],
  );

  const cancelTournamentRegistration = useCallback(
    async (id: string) => {
      const result = await request<{ registered: number }>(
        `/api/player/tournaments/${encodeURIComponent(id)}/registration`,
        { method: 'DELETE' },
      );
      setState((current) => {
        const registrationRosters = { ...current.registrationRosters };
        delete registrationRosters[id];
        return {
          ...current,
          registrationRosters,
          tournaments: current.tournaments.map((item) =>
            item.id === id ? { ...item, registered: result.registered } : item,
          ),
          joinedTournamentIds: current.joinedTournamentIds.filter((tournamentId) => tournamentId !== id),
          pendingPaymentTournamentIds: current.pendingPaymentTournamentIds.filter(
            (tournamentId) => tournamentId !== id,
          ),
          websiteSeededPendingPaymentTournamentIds:
            current.websiteSeededPendingPaymentTournamentIds.filter((tournamentId) => tournamentId !== id),
          paidTournamentIds: current.paidTournamentIds.filter((tournamentId) => tournamentId !== id),
        };
      });
    },
    [request],
  );

  const updateTournamentRoster = useCallback(
    async (id: string, roster: TournamentRosterInput) => {
      const result = await request<{ teamMembers: TournamentRosterMember[] }>(
        `/api/player/tournaments/${encodeURIComponent(id)}/registration/roster`,
        { method: 'PATCH', body: { roster } },
      );
      setState((current) => ({
        ...current,
        registrationRosters: {
          ...current.registrationRosters,
          [id]: result.teamMembers,
        },
      }));
    },
    [request],
  );

  const payTournament = useCallback(
    async (id: string) => {
      const result = await request<{ balance: number }>(
        `/api/player/tournaments/${encodeURIComponent(id)}/pay`,
        { method: 'POST' },
      );
      setState((current) => ({
        ...current,
        balance: result.balance,
        pendingPaymentTournamentIds: current.pendingPaymentTournamentIds.filter(
          (tournamentId) => tournamentId !== id,
        ),
        websiteSeededPendingPaymentTournamentIds:
          current.websiteSeededPendingPaymentTournamentIds.filter((tournamentId) => tournamentId !== id),
        paidTournamentIds: current.paidTournamentIds.includes(id)
          ? current.paidTournamentIds
          : [...current.paidTournamentIds, id],
      }));
    },
    [request],
  );

  const requestWithdrawal = useCallback(
    async (amount: number, upiId: string) => {
      if (!Number.isSafeInteger(amount) || amount <= 0 || !upiId.trim()) return 'invalid' as const;
      if (amount > state.balance) return 'insufficient-balance' as const;

      await request('/api/player/withdrawals', {
        method: 'POST',
        body: { amount, upiId: upiId.trim() },
      });
      await reload({ dedupe: false });
      return 'requested' as const;
    },
    [reload, request, state.balance],
  );

  const value = useMemo(
    () => ({
      ...state,
      loading,
      refreshing,
      dataError,
      now,
      reload,
      reloadIfStale,
      joinTournament,
      cancelTournamentRegistration,
      updateTournamentRoster,
      payTournament,
      requestWithdrawal,
    }),
    [
      dataError,
      cancelTournamentRegistration,
      joinTournament,
      loading,
      now,
      payTournament,
      refreshing,
      reload,
      reloadIfStale,
      requestWithdrawal,
      updateTournamentRoster,
      state,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
}
