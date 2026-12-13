import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi, type LoginInput, type RegisterInput } from '../api/auth.ts';
import { setUnauthorizedHandler } from '../api/client.ts';
import type { User } from '../types/api.ts';
import { tokenStorage } from '../utils/tokenStorage.ts';

export interface AuthState {
  user: User | null;
  /** True while a stored token is being checked with GET /auth/me. */
  checking: boolean;
  login: (input: LoginInput) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Only a stored token needs checking; without one we know immediately we're logged out.
  const [checking, setChecking] = useState(() => tokenStorage.get() !== null);

  // The API client clears a rejected token; this keeps the UI in step with it.
  useEffect(() => {
    setUnauthorizedHandler(() => setUser(null));
    return () => setUnauthorizedHandler(null);
  }, []);

  // Restore the session on page load. A 401 clears the token (in the client); any other
  // failure (server down) leaves it in place so a later reload can still recover.
  useEffect(() => {
    if (!tokenStorage.get()) return;
    let active = true;
    authApi
      .me()
      .then((restored) => active && setUser(restored))
      .catch(() => {})
      .finally(() => active && setChecking(false));
    return () => {
      active = false;
    };
  }, []);

  const startSession = useCallback(({ user: next, token }: { user: User; token: string }) => {
    tokenStorage.set(token);
    setUser(next);
    return next;
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      checking,
      login: async (input) => startSession(await authApi.login(input)),
      register: async (input) => startSession(await authApi.register(input)),
      logout: () => {
        tokenStorage.clear();
        setUser(null);
      },
    }),
    [user, checking, startSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
