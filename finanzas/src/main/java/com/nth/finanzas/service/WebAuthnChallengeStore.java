package com.nth.finanzas.service;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Guarda en memoria las ceremonias WebAuthn en curso (el reto que el servidor emitió) hasta que el
 * navegador responde. Cada reto se usa una sola vez y caduca a los pocos minutos.
 */
@Component
public class WebAuthnChallengeStore {

    public enum Kind { REGISTRATION, AUTHENTICATION }

    public record Pending(Kind kind, Long userId, String rpId, String requestJson, long expiresAtMs) {}

    static final Duration TTL = Duration.ofMinutes(5);
    private static final int MAX_PENDING = 5000;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final Map<String, Pending> pending = new ConcurrentHashMap<>();

    public String put(Kind kind, Long userId, String rpId, String requestJson) {
        long now = System.currentTimeMillis();
        if (pending.size() >= MAX_PENDING) {
            pending.values().removeIf(p -> p.expiresAtMs() <= now);
            if (pending.size() >= MAX_PENDING) {
                throw new IllegalStateException("Demasiadas solicitudes de passkey en curso. Intenta en unos minutos.");
            }
        }
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);
        String requestId = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        pending.put(requestId, new Pending(kind, userId, rpId, requestJson, now + TTL.toMillis()));
        return requestId;
    }

    /** Extrae (y elimina) la ceremonia. Devuelve null si no existe, caducó o es de otro tipo/usuario. */
    public Pending take(String requestId, Kind kind, Long userId) {
        if (requestId == null) return null;
        Pending p = pending.remove(requestId);
        if (p == null || p.kind() != kind || p.expiresAtMs() <= System.currentTimeMillis()) {
            return null;
        }
        if (userId != null && !userId.equals(p.userId())) {
            return null;
        }
        return p;
    }
}
