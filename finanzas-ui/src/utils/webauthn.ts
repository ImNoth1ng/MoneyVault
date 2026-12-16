import {
  browserSupportsWebAuthn,
  browserSupportsWebAuthnAutofill,
  startAuthentication,
  startRegistration,
  WebAuthnAbortService,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';

/** Respuesta del backend al iniciar una ceremonia WebAuthn. */
export interface PasskeyOptions<T = unknown> {
  requestId: string;
  publicKey: T;
}

export const passkeysSupported = (): boolean => browserSupportsWebAuthn();
export const passkeyAutofillSupported = (): Promise<boolean> => browserSupportsWebAuthnAutofill();
export const cancelPasskeyCeremony = (): void => WebAuthnAbortService.cancelCeremony();

/** Crea una passkey en el dispositivo y devuelve solo los campos que el servidor verifica. */
export const createPasskeyCredential = async (publicKey: unknown) => {
  const res = await startRegistration({ optionsJSON: publicKey as PublicKeyCredentialCreationOptionsJSON });
  return {
    id: res.id,
    rawId: res.rawId,
    type: res.type,
    authenticatorAttachment: res.authenticatorAttachment,
    clientExtensionResults: res.clientExtensionResults ?? {},
    response: {
      clientDataJSON: res.response.clientDataJSON,
      attestationObject: res.response.attestationObject,
      transports: res.response.transports,
    },
  };
};

/** Firma el reto con una passkey guardada (diálogo del navegador o autocompletado). */
export const getPasskeyAssertion = async (publicKey: unknown, autofill = false) => {
  const res = await startAuthentication({
    optionsJSON: publicKey as PublicKeyCredentialRequestOptionsJSON,
    useBrowserAutofill: autofill,
  });
  return {
    id: res.id,
    rawId: res.rawId,
    type: res.type,
    authenticatorAttachment: res.authenticatorAttachment,
    clientExtensionResults: res.clientExtensionResults ?? {},
    response: {
      clientDataJSON: res.response.clientDataJSON,
      authenticatorData: res.response.authenticatorData,
      signature: res.response.signature,
      userHandle: res.response.userHandle,
    },
  };
};

/** true si el usuario cerró o canceló el diálogo de la passkey (no es un error que haya que mostrar). */
export const isPasskeyCancellation = (error: unknown): boolean => {
  const e = error as { name?: string; code?: string; cause?: { name?: string } } | null;
  const name = e?.name || e?.cause?.name;
  return name === 'NotAllowedError' || name === 'AbortError' || e?.code === 'ERROR_CEREMONY_ABORTED';
};

/** Mensaje legible para errores de passkeys, del navegador o de la API. */
export const passkeyErrorMessage = (error: unknown, fallback: string): string => {
  const e = error as {
    name?: string;
    code?: string;
    response?: { data?: unknown };
    message?: string;
  } | null;
  if (e?.code === 'ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED' || e?.name === 'InvalidStateError') {
    return 'Este dispositivo ya tiene una passkey registrada para tu cuenta.';
  }
  if (isPasskeyCancellation(error)) {
    return 'Se canceló la operación o expiró el tiempo para usar la passkey.';
  }
  if (e?.name === 'SecurityError') {
    return 'Este dominio no está autorizado para usar passkeys.';
  }
  const data = e?.response?.data;
  if (typeof data === 'string' && data) return data;
  if (data && typeof data === 'object' && 'message' in data && typeof (data as { message: unknown }).message === 'string') {
    return (data as { message: string }).message;
  }
  return fallback;
};
