import { create } from 'zustand';
import { AuthResponse, User, LoginRequest, RegisterRequest } from '../types';
import { authService, persistSession } from '../services/authService';
import { profileService } from '../services/profileService';
import { isTokenExpired } from '../utils/jwtUtils';
import { useThemeStore } from './themeStore';

interface AuthStore {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
  setLoading: (loading: boolean) => void;
  logout: () => void;
  initialize: () => void;
  checkTokenExpiration: () => boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  loginWithPasskey: (autofill?: boolean) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<void>;
  /** Aplica una sesión nueva (login, passkey o token renovado tras cambiar la contraseña). */
  applySession: (data: AuthResponse) => void;
  /** Actualiza datos del usuario guardado (nombre, rol, aviso de contraseña) sin tocar el token. */
  patchUser: (changes: Partial<User>) => void;
  /** Relee el perfil del servidor (el rol o el nombre pudieron cambiar en otro dispositivo). */
  refreshProfile: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set, get) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,

  setUser: (user) => set({ user, isAuthenticated: !!user }),
  setToken: (token) => set({ token }),
  setLoading: (isLoading) => set({ isLoading }),

  logout: () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    set({ user: null, token: null, isAuthenticated: false });
  },

  checkTokenExpiration: () => {
    const currentToken = get().token || localStorage.getItem('authToken');
    if (isTokenExpired(currentToken)) {
      get().logout();
      return true;
    }
    return false;
  },

  initialize: () => {
    const token = localStorage.getItem('authToken');
    const userStr = localStorage.getItem('user');

    if (token && userStr) {
      if (isTokenExpired(token)) {
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        set({ user: null, token: null, isAuthenticated: false, isLoading: false });
        return;
      }

      try {
        const user = JSON.parse(userStr);
        set({ token, user, isAuthenticated: true, isLoading: false });
        // La preferencia y el perfil pudieron cambiar en otro dispositivo
        void useThemeStore.getState().syncFromServer();
        void get().refreshProfile();
        return;
      } catch {
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        set({ user: null, token: null, isAuthenticated: false, isLoading: false });
        return;
      }
    }

    set({ user: null, token: null, isAuthenticated: false, isLoading: false });
  },

  login: async (credentials) => {
    set({ isLoading: true });
    try {
      const data = await authService.login(credentials);
      get().applySession(data);
    } finally {
      set({ isLoading: false });
    }
  },

  loginWithPasskey: async (autofill = false) => {
    // El autocompletado espera en segundo plano: no bloquea el formulario
    if (!autofill) set({ isLoading: true });
    try {
      const data = await authService.loginWithPasskey(autofill);
      get().applySession(data);
    } finally {
      if (!autofill) set({ isLoading: false });
    }
  },

  applySession: (data) => {
    const user = persistSession(data);
    useThemeStore.getState().initFromUser(data.theme);
    if (user && data.token) {
      set({ token: data.token, user, isAuthenticated: true });
    }
  },

  patchUser: (changes) => {
    const current = get().user;
    if (!current) return;
    const user = { ...current, ...changes };
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
  },

  refreshProfile: async () => {
    try {
      const profile = await profileService.get();
      get().patchUser({
        displayName: profile.displayName || profile.username,
        firstName: profile.displayName || profile.username,
        isAdmin: profile.admin,
        mustChangePassword: profile.mustChangePassword,
      });
    } catch {
      // Sin red se conserva lo guardado; un 401 ya cierra la sesión en el interceptor
    }
  },

  register: async (payload) => {
    set({ isLoading: true });
    try {
      await authService.register(payload);
      // Auto login after register
      await useAuthStore.getState().login({ username: payload.username, password: payload.password });
    } catch (error) {
      throw error;
    } finally {
      set({ isLoading: false });
    }
  },
}));

