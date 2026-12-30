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
import * as BrowserStorage from '../lib/browser-storage';
import { apiRequest, ApiError } from '../lib/api';

export type UserRole = 'PLAYER' | 'ADMIN';
export type AuthUser = {
  id: string;
  email: string | null;
  phone: string | null;
  displayName: string;
  role: UserRole;
};

export type PhoneVerificationResult =
  | { accessToken: string }
  | { userJsonUrl: string }
  | { nativeJwt: string };

type SessionResponse = {
  user: AuthUser;
  accessToken: string;
  refreshToken?: string;
};

type AuthSession = SessionResponse;
type AuthContextValue = {
  user: AuthUser | null;
  loading: boolean;
  notice: string;
  requiredRole: UserRole;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithPhone: (result: PhoneVerificationResult) => Promise<void>;
  signUp: (displayName: string, email: string, password: string) => Promise<void>;
  updateProfile: (displayName: string) => Promise<void>;
  linkPhone: (result: PhoneVerificationResult) => Promise<void>;
  signOut: () => Promise<void>;
  clearNotice: () => void;
  request: <T>(
    path: string,
    options?: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
  ) => Promise<T>;
};

const REFRESH_TOKEN_KEY = 'bge.refresh-token';
const REFRESH_LOCK_NAME = 'bge-auth-refresh';
const PHONE_EMAIL_CLIENT_ID = process.env.EXPO_PUBLIC_PHONE_EMAIL_CLIENT_ID?.trim();
const AuthContext = createContext<AuthContextValue | null>(null);

async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return await navigator.locks.request<Promise<T>>(REFRESH_LOCK_NAME, task);
  }
  return task();
}

function phoneVerificationBody(result: PhoneVerificationResult) {
  if ('nativeJwt' in result) return { accessToken: result.nativeJwt };
  if ('userJsonUrl' in result) return result;
  if (!PHONE_EMAIL_CLIENT_ID) {
    throw new Error('Phone verification is not configured for this web build.');
  }
  return { ...result, clientId: PHONE_EMAIL_CLIENT_ID };
}

export function AuthProvider({
  children,
  requiredRole,
}: PropsWithChildren<{ requiredRole: UserRole }>) {
  const [session, setSessionState] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const sessionRef = useRef<AuthSession | null>(null);
  const refreshPromise = useRef<Promise<AuthSession> | null>(null);

  const storeSession = useCallback(async (next: AuthSession) => {
    if (next.user.role !== requiredRole) {
      throw new Error(
        requiredRole === 'PLAYER'
          ? 'This account is for the admin app. Sign in with a player account.'
          : 'This account is for the player app. Sign in with an admin account.',
      );
    }
    if (next.refreshToken) {
      await BrowserStorage.setItemAsync(REFRESH_TOKEN_KEY, next.refreshToken);
    } else {
      await BrowserStorage.deleteItemAsync(REFRESH_TOKEN_KEY);
    }
    sessionRef.current = next;
    setSessionState(next);
    setNotice('');
  }, [requiredRole]);

  const clearSession = useCallback(async () => {
    sessionRef.current = null;
    setSessionState(null);
    await BrowserStorage.deleteItemAsync(REFRESH_TOKEN_KEY);
  }, []);

  const refreshSession = useCallback((): Promise<AuthSession> => {
    if (refreshPromise.current) return refreshPromise.current;
    const current = sessionRef.current;
    const task = withRefreshLock(async () => {
      let refreshToken = current?.refreshToken;
      if (!refreshToken) {
        refreshToken = (await BrowserStorage.getItemAsync(REFRESH_TOKEN_KEY)) ?? undefined;
      }
      try {
        const next = await apiRequest<SessionResponse>('/api/auth/refresh', {
          method: 'POST',
          body: { ...(refreshToken ? { refreshToken } : {}), role: requiredRole },
          cookieSession: true,
        });
        await storeSession(next);
        return next;
      } catch (error) {
        if (
          (error instanceof ApiError && (error.status === 401 || error.status === 403)) ||
          (error instanceof Error && error.message.includes('This account is for the'))
        ) {
          await clearSession();
        }
        throw error;
      }
    });
    refreshPromise.current = task;
    void task.finally(() => {
      if (refreshPromise.current === task) refreshPromise.current = null;
    }).catch(() => undefined);
    return task;
  }, [clearSession, requiredRole, storeSession]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        await refreshSession();
      } catch (error) {
        if (!active) return;
        if (error instanceof ApiError && error.status === 401) {
          setNotice('');
          return;
        }
        setNotice(error instanceof Error ? error.message : 'Unable to restore your session.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void restoreSession();
    return () => {
      active = false;
    };
  }, [refreshSession]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const next = await apiRequest<SessionResponse>('/api/auth/login', {
        method: 'POST',
        body: { email, password, role: requiredRole },
        cookieSession: true,
      });
      await storeSession(next);
    },
    [requiredRole, storeSession],
  );

  const signInWithPhone = useCallback(
    async (result: PhoneVerificationResult) => {
      const path = 'nativeJwt' in result
        ? '/api/auth/phone-session'
        : '/api/auth/phone-session-web';
      const next = await apiRequest<SessionResponse>(path, {
        method: 'POST',
        body: phoneVerificationBody(result),
        cookieSession: true,
      });
      await storeSession(next);
    },
    [storeSession],
  );

  const signUp = useCallback(
    async (displayName: string, email: string, password: string) => {
      if (requiredRole !== 'PLAYER') throw new Error('Admin accounts are provisioned by the server owner.');
      const next = await apiRequest<SessionResponse>('/api/auth/register', {
        method: 'POST',
        body: { displayName, email, password },
        cookieSession: true,
      });
      await storeSession(next);
    },
    [requiredRole, storeSession],
  );

  const signOut = useCallback(async () => {
    const current = sessionRef.current;
    try {
      if (current) {
        await apiRequest<void>('/api/auth/logout', {
          method: 'POST',
          body: current.refreshToken ? { refreshToken: current.refreshToken } : {},
          cookieSession: true,
        });
      }
    } catch (error) {
      setNotice('Signed out on this device, but the server could not revoke the session.');
      throw error;
    } finally {
      await clearSession();
    }
  }, [clearSession]);

  const request = useCallback(
    async <T,>(
      path: string,
      options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {},
    ): Promise<T> => {
      const current = sessionRef.current;
      if (!current) throw new ApiError('Sign in to continue.', 401);
      try {
        return await apiRequest<T>(path, { ...options, accessToken: current.accessToken });
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        const refreshed = await refreshSession();
        return apiRequest<T>(path, { ...options, accessToken: refreshed.accessToken });
      }
    },
    [refreshSession],
  );

  const updateProfile = useCallback(
    async (displayName: string) => {
      const updatedUser = await request<AuthUser>('/api/player/profile', {
        method: 'PATCH',
        body: { displayName },
      });
      const current = sessionRef.current;
      if (!current) throw new ApiError('Sign in to continue.', 401);
      const next = { ...current, user: updatedUser };
      sessionRef.current = next;
      setSessionState(next);
    },
    [request],
  );

  const linkPhone = useCallback(
    async (result: PhoneVerificationResult) => {
      const updatedUser = await request<AuthUser>('/api/player/phone', {
        method: 'POST',
        body: phoneVerificationBody(result),
      });
      const current = sessionRef.current;
      if (!current) throw new ApiError('Sign in to continue.', 401);
      const next = { ...current, user: updatedUser };
      sessionRef.current = next;
      setSessionState(next);
    },
    [request],
  );

  const clearNotice = useCallback(() => setNotice(''), []);
  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      loading,
      notice,
      requiredRole,
      signIn,
      signInWithPhone,
      signUp,
      updateProfile,
      linkPhone,
      signOut,
      clearNotice,
      request,
    }),
    [clearNotice, linkPhone, loading, notice, request, requiredRole, session, signIn, signInWithPhone, signOut, signUp, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
