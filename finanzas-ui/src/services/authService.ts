import apiClient from '../lib/apiClient';
import {
  AuthResponse,
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  User,
} from '../types';
import { getPasskeyAssertion, PasskeyOptions } from '../utils/webauthn';

const client = apiClient.getClient();

/** Guarda el token y los datos del usuario de una respuesta de autenticación. */
export const persistSession = (data: AuthResponse): User | null => {
  if (!data.token) return null;
  apiClient.setToken(data.token);
  const userObj: User = {
    id: String(data.userId),
    username: data.username,
    email: data.email,
    firstName: data.displayName || data.username,
    lastName: '',
    displayName: data.displayName || data.username,
    isAdmin: !!data.admin,
    mustChangePassword: !!data.mustChangePassword,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem('user', JSON.stringify(userObj));
  return userObj;
};

export const authService = {
  login: async (credentials: LoginRequest): Promise<AuthResponse> => {
    const { data } = await client.post<AuthResponse>('/auth/login', credentials);
    persistSession(data);
    return data;
  },

  /**
   * Entrar con passkey. Con `autofill` el navegador ofrece las passkeys en el campo de usuario
   * (mediación condicional) en lugar de abrir un diálogo.
   */
  loginWithPasskey: async (autofill = false): Promise<AuthResponse> => {
    const { data: options } = await client.post<PasskeyOptions>('/auth/passkey/options');
    const credential = await getPasskeyAssertion(options.publicKey, autofill);
    const { data } = await client.post<AuthResponse>('/auth/passkey/verify', {
      requestId: options.requestId,
      credential,
    });
    persistSession(data);
    return data;
  },

  registrationStatus: async (): Promise<{ invitationRequired: boolean }> => {
    const { data } = await client.get<{ invitationRequired: boolean }>('/auth/registration-status');
    return data;
  },

  register: async (payload: RegisterRequest): Promise<string> => {
    const { data } = await client.post('/auth/register', payload);
    return data;
  },

  /** Cambia la contraseña. El servidor cierra las demás sesiones y devuelve un token nuevo para esta. */
  changePassword: async (payload: ChangePasswordRequest): Promise<AuthResponse> => {
    const { data } = await client.post<AuthResponse>('/auth/change-password', payload);
    persistSession(data);
    return data;
  },

  logout: (): void => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
  },
};
