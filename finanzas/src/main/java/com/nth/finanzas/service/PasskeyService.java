package com.nth.finanzas.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nth.finanzas.dto.PasskeyOptionsResponse;
import com.nth.finanzas.dto.PasskeyResponse;
import com.nth.finanzas.model.PasskeyCredential;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.PasskeyCredentialRepository;
import com.nth.finanzas.repository.UserRepository;
import com.yubico.webauthn.*;
import com.yubico.webauthn.data.*;
import com.yubico.webauthn.data.exception.Base64UrlException;
import com.yubico.webauthn.exception.AssertionFailedException;
import com.yubico.webauthn.exception.RegistrationFailedException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

/**
 * Passkeys (WebAuthn) con la librería java-webauthn-server de Yubico.
 *
 * El Relying Party ID se toma del dominio desde el que el navegador hace la petición (cabecera Origin),
 * siempre que ese origen esté en app.webauthn.allowed-origins. Así la misma API sirve en localhost y en
 * producción. Las passkeys quedan ligadas a ese dominio.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class PasskeyService {

    static final int MAX_PASSKEYS_PER_USER = 20;
    private static final long CEREMONY_TIMEOUT_MS = 120_000;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PasskeyCredentialRepository passkeyRepository;
    private final UserRepository userRepository;
    private final WebAuthnChallengeStore challengeStore;
    private final ObjectMapper objectMapper;

    @Value("${app.webauthn.allowed-origins:http://localhost:5173,http://localhost:8888}")
    private String allowedOriginsProperty;

    @Value("${app.webauthn.rp-name:MoneyVault}")
    private String rpName;

    private final Map<String, RelyingParty> relyingParties = new ConcurrentHashMap<>();

    // ==================== Registro de una passkey (usuario autenticado) ====================

    @Transactional
    public PasskeyOptionsResponse startRegistration(Long userId, String origin) {
        RelyingParty rp = relyingPartyFor(origin);
        User user = userRepository.findById(userId).orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
        if (passkeyRepository.countByUserId(userId) >= MAX_PASSKEYS_PER_USER) {
            throw new IllegalArgumentException("Alcanzaste el máximo de " + MAX_PASSKEYS_PER_USER + " passkeys. Elimina alguna para agregar otra.");
        }
        ensureUserHandle(user);

        PublicKeyCredentialCreationOptions options = rp.startRegistration(StartRegistrationOptions.builder()
                .user(UserIdentity.builder()
                        .name(user.getUsername())
                        .displayName(user.getEffectiveDisplayName())
                        .id(userHandleOf(user))
                        .build())
                .authenticatorSelection(AuthenticatorSelectionCriteria.builder()
                        // Credencial "descubrible": permite entrar sin escribir el usuario
                        .residentKey(ResidentKeyRequirement.REQUIRED)
                        // Exige biometría o PIN: la passkey sustituye a la contraseña, no solo a un segundo factor
                        .userVerification(UserVerificationRequirement.REQUIRED)
                        .build())
                .timeout(CEREMONY_TIMEOUT_MS)
                .build());
        try {
            String requestId = challengeStore.put(WebAuthnChallengeStore.Kind.REGISTRATION, userId,
                    rp.getIdentity().getId(), options.toJson());
            return new PasskeyOptionsResponse(requestId, publicKeyNode(options.toCredentialsCreateJson()));
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("No se pudieron generar las opciones de la passkey", e);
        }
    }

    @Transactional
    public PasskeyResponse finishRegistration(Long userId, String origin, String requestId, String name, JsonNode credential) {
        RelyingParty rp = relyingPartyFor(origin);
        WebAuthnChallengeStore.Pending pending = challengeStore.take(requestId, WebAuthnChallengeStore.Kind.REGISTRATION, userId);
        if (pending == null || !pending.rpId().equals(rp.getIdentity().getId())) {
            throw new IllegalArgumentException("La solicitud de passkey expiró. Vuelve a intentarlo.");
        }
        User user = userRepository.findById(userId).orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        RegistrationResult result;
        try {
            PublicKeyCredentialCreationOptions request = PublicKeyCredentialCreationOptions.fromJson(pending.requestJson());
            result = rp.finishRegistration(FinishRegistrationOptions.builder()
                    .request(request)
                    .response(PublicKeyCredential.parseRegistrationResponseJson(objectMapper.writeValueAsString(credential)))
                    .build());
        } catch (RegistrationFailedException e) {
            log.warn("Registro de passkey rechazado para userId={}: {}", userId, e.getMessage());
            throw new IllegalArgumentException("El navegador no pudo verificar la passkey. Intenta de nuevo.");
        } catch (Exception e) {
            log.warn("Respuesta de registro de passkey inválida para userId={}: {}", userId, e.getMessage());
            throw new IllegalArgumentException("La respuesta de la passkey no es válida.");
        }

        String credentialId = result.getKeyId().getId().getBase64Url();
        if (passkeyRepository.findByCredentialId(credentialId).isPresent()) {
            throw new IllegalArgumentException("Esta passkey ya está registrada.");
        }

        PasskeyCredential saved = passkeyRepository.save(PasskeyCredential.builder()
                .user(user)
                .credentialId(credentialId)
                .publicKeyCose(result.getPublicKeyCose().getBase64Url())
                .signatureCount(result.getSignatureCount())
                .name(cleanName(name))
                .transports(result.getKeyId().getTransports()
                        .map(ts -> ts.stream().map(AuthenticatorTransport::getId).collect(Collectors.joining(",")))
                        .orElse(null))
                .backupEligible(result.isBackupEligible())
                .backedUp(result.isBackedUp())
                .build());
        log.info("Passkey registrada para userId={} passkeyId={}", userId, saved.getId());
        return map(saved);
    }

    // ==================== Inicio de sesión con passkey (público) ====================

    public PasskeyOptionsResponse startAuthentication(String origin) {
        RelyingParty rp = relyingPartyFor(origin);
        // Sin username: el navegador muestra las passkeys guardadas para este dominio
        AssertionRequest request = rp.startAssertion(StartAssertionOptions.builder()
                .userVerification(UserVerificationRequirement.REQUIRED)
                .timeout(CEREMONY_TIMEOUT_MS)
                .build());
        try {
            String requestId = challengeStore.put(WebAuthnChallengeStore.Kind.AUTHENTICATION, null,
                    rp.getIdentity().getId(), request.toJson());
            return new PasskeyOptionsResponse(requestId, publicKeyNode(request.toCredentialsGetJson()));
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new IllegalStateException("No se pudieron generar las opciones de la passkey", e);
        }
    }

    /** Verifica la firma de la passkey y devuelve el usuario. Lanza BadCredentialsException si no es válida. */
    @Transactional
    public User finishAuthentication(String origin, String requestId, JsonNode credential) {
        RelyingParty rp = relyingPartyFor(origin);
        WebAuthnChallengeStore.Pending pending = challengeStore.take(requestId, WebAuthnChallengeStore.Kind.AUTHENTICATION, null);
        if (pending == null || !pending.rpId().equals(rp.getIdentity().getId())) {
            throw new BadCredentialsException("La solicitud de passkey expiró. Vuelve a intentarlo.");
        }

        AssertionResult result;
        try {
            AssertionRequest request = AssertionRequest.fromJson(pending.requestJson());
            result = rp.finishAssertion(FinishAssertionOptions.builder()
                    .request(request)
                    .response(PublicKeyCredential.parseAssertionResponseJson(objectMapper.writeValueAsString(credential)))
                    .build());
        } catch (AssertionFailedException e) {
            log.warn("Inicio de sesión con passkey rechazado: {}", e.getMessage());
            throw new BadCredentialsException("Passkey no reconocida.");
        } catch (Exception e) {
            log.warn("Respuesta de passkey inválida: {}", e.getMessage());
            throw new BadCredentialsException("Passkey no reconocida.");
        }
        if (!result.isSuccess()) {
            throw new BadCredentialsException("Passkey no reconocida.");
        }

        PasskeyCredential passkey = passkeyRepository.findByCredentialId(result.getCredentialId().getBase64Url())
                .orElseThrow(() -> new BadCredentialsException("Passkey no reconocida."));
        User user = passkey.getUser();
        if (!user.isEnabled()) {
            throw new BadCredentialsException("Passkey no reconocida.");
        }
        passkey.setSignatureCount(result.getSignatureCount());
        passkey.setBackedUp(result.isBackedUp());
        passkey.setLastUsedAt(LocalDateTime.now());
        passkeyRepository.save(passkey);
        return user;
    }

    // ==================== Gestión ====================

    @Transactional(readOnly = true)
    public List<PasskeyResponse> list(Long userId) {
        return passkeyRepository.findByUserIdOrderByCreatedAtAsc(userId).stream().map(this::map).toList();
    }

    @Transactional
    public PasskeyResponse rename(Long userId, Long passkeyId, String name) {
        PasskeyCredential passkey = passkeyRepository.findByIdAndUserId(passkeyId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Passkey no encontrada."));
        passkey.setName(cleanName(name));
        return map(passkeyRepository.save(passkey));
    }

    @Transactional
    public void delete(Long userId, Long passkeyId) {
        PasskeyCredential passkey = passkeyRepository.findByIdAndUserId(passkeyId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Passkey no encontrada."));
        passkeyRepository.delete(passkey);
        log.info("Passkey eliminada userId={} passkeyId={}", userId, passkeyId);
    }

    @Transactional
    public int deleteAll(Long userId) {
        return passkeyRepository.deleteAllByUserId(userId);
    }

    // ==================== Relying Party ====================

    Set<String> allowedOrigins() {
        return Arrays.stream(allowedOriginsProperty.split(","))
                .map(String::trim)
                .map(o -> o.endsWith("/") ? o.substring(0, o.length() - 1) : o)
                .filter(o -> !o.isEmpty() && !o.contains("*"))
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    RelyingParty relyingPartyFor(String origin) {
        if (origin == null || origin.isBlank() || !allowedOrigins().contains(origin.trim())) {
            log.warn("Ceremonia de passkey desde un origen no permitido: {}", origin);
            throw new IllegalArgumentException("Las passkeys no están habilitadas para este dominio.");
        }
        String rpId = hostOf(origin.trim());
        return relyingParties.computeIfAbsent(rpId, id -> RelyingParty.builder()
                .identity(RelyingPartyIdentity.builder().id(id).name(rpName).build())
                .credentialRepository(new JpaCredentialRepository())
                .origins(allowedOrigins().stream().filter(o -> id.equals(hostOf(o))).collect(Collectors.toSet()))
                .build());
    }

    static String hostOf(String origin) {
        try {
            String host = URI.create(origin).getHost();
            if (host == null) throw new IllegalArgumentException("Origen inválido: " + origin);
            return host.toLowerCase(Locale.ROOT);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Origen inválido: " + origin);
        }
    }

    private JsonNode publicKeyNode(String credentialsJson) {
        try {
            return objectMapper.readTree(credentialsJson).get("publicKey");
        } catch (Exception e) {
            throw new IllegalStateException("No se pudieron generar las opciones de la passkey", e);
        }
    }

    private void ensureUserHandle(User user) {
        if (user.getWebauthnUserHandle() == null) {
            byte[] bytes = new byte[32];
            RANDOM.nextBytes(bytes);
            user.setWebauthnUserHandle(new ByteArray(bytes).getBase64Url());
            userRepository.save(user);
        }
    }

    private static ByteArray userHandleOf(User user) {
        try {
            return ByteArray.fromBase64Url(user.getWebauthnUserHandle());
        } catch (Base64UrlException e) {
            throw new IllegalStateException("Identificador WebAuthn inválido", e);
        }
    }

    private static String cleanName(String name) {
        String n = name == null ? "" : name.trim();
        if (n.isEmpty()) n = "Passkey";
        return n.length() > 60 ? n.substring(0, 60) : n;
    }

    PasskeyResponse map(PasskeyCredential p) {
        return PasskeyResponse.builder()
                .id(p.getId())
                .name(p.getName())
                .createdAt(p.getCreatedAt())
                .lastUsedAt(p.getLastUsedAt())
                .synced(Boolean.TRUE.equals(p.getBackedUp()))
                .transports(p.getTransports() == null || p.getTransports().isBlank()
                        ? List.of() : List.of(p.getTransports().split(",")))
                .build();
    }

    /** Puente entre la librería de Yubico y nuestras tablas. */
    private class JpaCredentialRepository implements CredentialRepository {

        @Override
        public Set<PublicKeyCredentialDescriptor> getCredentialIdsForUsername(String username) {
            return userRepository.findByUsername(username)
                    .map(u -> passkeyRepository.findByUserIdOrderByCreatedAtAsc(u.getId()).stream()
                            .map(this::descriptor)
                            .filter(Objects::nonNull)
                            .collect(Collectors.toSet()))
                    .orElse(Set.of());
        }

        @Override
        public Optional<ByteArray> getUserHandleForUsername(String username) {
            return userRepository.findByUsername(username)
                    .filter(u -> u.getWebauthnUserHandle() != null)
                    .map(PasskeyService::userHandleOf);
        }

        @Override
        public Optional<String> getUsernameForUserHandle(ByteArray userHandle) {
            return userRepository.findByWebauthnUserHandle(userHandle.getBase64Url()).map(User::getUsername);
        }

        @Override
        public Optional<RegisteredCredential> lookup(ByteArray credentialId, ByteArray userHandle) {
            return passkeyRepository.findByCredentialId(credentialId.getBase64Url())
                    .filter(p -> userHandle.getBase64Url().equals(p.getUser().getWebauthnUserHandle()))
                    .map(this::registered);
        }

        @Override
        public Set<RegisteredCredential> lookupAll(ByteArray credentialId) {
            return passkeyRepository.findByCredentialId(credentialId.getBase64Url())
                    .map(this::registered)
                    .map(Set::of)
                    .orElse(Set.of());
        }

        private RegisteredCredential registered(PasskeyCredential p) {
            try {
                return RegisteredCredential.builder()
                        .credentialId(ByteArray.fromBase64Url(p.getCredentialId()))
                        .userHandle(ByteArray.fromBase64Url(p.getUser().getWebauthnUserHandle()))
                        .publicKeyCose(ByteArray.fromBase64Url(p.getPublicKeyCose()))
                        .signatureCount(p.getSignatureCount())
                        .backupEligible(p.getBackupEligible())
                        .backupState(p.getBackedUp())
                        .build();
            } catch (Base64UrlException e) {
                throw new IllegalStateException("Passkey almacenada con formato inválido", e);
            }
        }

        private PublicKeyCredentialDescriptor descriptor(PasskeyCredential p) {
            try {
                Set<AuthenticatorTransport> transports = p.getTransports() == null || p.getTransports().isBlank()
                        ? null
                        : Arrays.stream(p.getTransports().split(",")).map(AuthenticatorTransport::of).collect(Collectors.toSet());
                return PublicKeyCredentialDescriptor.builder()
                        .id(ByteArray.fromBase64Url(p.getCredentialId()))
                        .transports(Optional.ofNullable(transports))
                        .build();
            } catch (Base64UrlException e) {
                return null;
            }
        }
    }
}
