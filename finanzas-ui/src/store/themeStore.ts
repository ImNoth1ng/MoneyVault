import { create } from 'zustand';
import apiClient from '../lib/apiClient';

export type ThemeMode = 'DARK' | 'LIGHT';

const STORAGE_KEY = 'theme';

// Tema claro por defecto: solo se usa el oscuro si el usuario lo eligió
const readStoredTheme = (): ThemeMode => (localStorage.getItem(STORAGE_KEY) === 'DARK' ? 'DARK' : 'LIGHT');

/** Aplica el tema en <html> (clase `light`) y lo recuerda en este navegador para evitar parpadeos al cargar. */
const applyTheme = (theme: ThemeMode) => {
  document.documentElement.classList.toggle('light', theme === 'LIGHT');
  localStorage.setItem(STORAGE_KEY, theme);
};

const normalize = (value: unknown): ThemeMode => (String(value).toUpperCase() === 'DARK' ? 'DARK' : 'LIGHT');

interface ThemeStore {
  theme: ThemeMode;
  /** Cambia el tema y lo guarda en las preferencias del usuario (servidor). */
  setTheme: (theme: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
  /** Aplica el tema que viene del servidor (login o al abrir la app) sin volver a guardarlo. */
  initFromUser: (theme?: string | null) => void;
  /** Lee la preferencia guardada en el servidor (otro dispositivo pudo cambiarla). */
  syncFromServer: () => Promise<void>;
}

// Aplicar en cuanto se carga el módulo, antes del primer render
applyTheme(readStoredTheme());

export const useThemeStore = create<ThemeStore>((set, get) => ({
  theme: readStoredTheme(),

  setTheme: async (theme) => {
    applyTheme(theme);
    set({ theme });
    if (!localStorage.getItem('authToken')) return;
    try {
      await apiClient.getClient().put('/users/me/preferences', { theme });
    } catch {
      // Sin red: el tema queda guardado en este navegador y se reintenta en el próximo cambio
    }
  },

  toggleTheme: () => get().setTheme(get().theme === 'LIGHT' ? 'DARK' : 'LIGHT'),

  initFromUser: (theme) => {
    if (!theme) return;
    const next = normalize(theme);
    applyTheme(next);
    set({ theme: next });
  },

  syncFromServer: async () => {
    try {
      const { data } = await apiClient.getClient().get<{ theme: string }>('/users/me/preferences');
      get().initFromUser(data?.theme);
    } catch {
      // Se conserva el tema local
    }
  },
}));
