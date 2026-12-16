import apiClient from '../lib/apiClient';
import { Passkey, UserProfile } from '../types';
import { createPasskeyCredential, PasskeyOptions } from '../utils/webauthn';

const client = apiClient.getClient();

export const profileService = {
  get: async (): Promise<UserProfile> => (await client.get<UserProfile>('/users/me')).data,

  updateDisplayName: async (displayName: string): Promise<UserProfile> =>
    (await client.put<UserProfile>('/users/me', { displayName })).data,

  deleteAccount: async (currentPassword: string, confirmUsername: string): Promise<void> => {
    await client.delete('/users/me', { data: { currentPassword, confirmUsername } });
  },

  listPasskeys: async (): Promise<Passkey[]> => (await client.get<Passkey[]>('/users/me/passkeys')).data,

  /** Confirma la contraseña, crea la passkey en el dispositivo y la registra en el servidor. */
  addPasskey: async (currentPassword: string, name: string): Promise<Passkey> => {
    const { data: options } = await client.post<PasskeyOptions>('/users/me/passkeys/registration/options', {
      currentPassword,
    });
    const credential = await createPasskeyCredential(options.publicKey);
    const { data } = await client.post<Passkey>('/users/me/passkeys/registration/verify', {
      requestId: options.requestId,
      name,
      credential,
    });
    return data;
  },

  renamePasskey: async (id: number, name: string): Promise<Passkey> =>
    (await client.patch<Passkey>(`/users/me/passkeys/${id}`, { name })).data,

  deletePasskey: async (id: number): Promise<void> => {
    await client.delete(`/users/me/passkeys/${id}`);
  },
};
