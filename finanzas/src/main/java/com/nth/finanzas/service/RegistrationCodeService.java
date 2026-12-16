package com.nth.finanzas.service;

import com.nth.finanzas.dto.RegistrationCodeResponse;
import com.nth.finanzas.model.RegistrationCode;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.RegistrationCodeRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;

/**
 * Códigos de invitación para registrarse. Sin servicio de correo, el administrador genera el código
 * en el panel y se lo entrega a la persona por el medio que prefiera.
 */
@Service
@RequiredArgsConstructor
public class RegistrationCodeService {

    public static final int DEFAULT_VALID_DAYS = 7;
    public static final int MAX_VALID_DAYS = 30;

    // Sin caracteres ambiguos (0/O, 1/I/L) para dictarlo o copiarlo a mano sin errores
    private static final char[] ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789".toCharArray();
    private static final int GROUPS = 3;
    private static final int GROUP_SIZE = 4;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final RegistrationCodeRepository repository;

    /** Genera un código nuevo. El texto completo solo viaja en esta respuesta. */
    @Transactional
    public RegistrationCodeResponse create(User admin, String note, Integer validDays) {
        int days = validDays == null ? DEFAULT_VALID_DAYS : validDays;
        if (days < 1 || days > MAX_VALID_DAYS) {
            throw new IllegalArgumentException("La vigencia debe ser de 1 a " + MAX_VALID_DAYS + " días.");
        }
        String code = newCode();
        String normalized = normalize(code);
        RegistrationCode saved = repository.save(RegistrationCode.builder()
                .codeHash(hash(normalized))
                .codeHint(normalized.substring(normalized.length() - 4))
                .note(note != null && !note.isBlank() ? note.trim() : null)
                .createdBy(admin)
                .expiresAt(LocalDateTime.now().plusDays(days))
                .revoked(false)
                .build());
        RegistrationCodeResponse response = map(saved, LocalDateTime.now());
        response.setCode(code);
        return response;
    }

    @Transactional(readOnly = true)
    public List<RegistrationCodeResponse> list() {
        LocalDateTime now = LocalDateTime.now();
        return repository.findAllWithCreator().stream().map(c -> map(c, now)).toList();
    }

    @Transactional
    public void revoke(Long id) {
        RegistrationCode code = repository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Código no encontrado."));
        if (code.getUsedAt() != null) {
            throw new IllegalArgumentException("El código ya se usó; no se puede revocar.");
        }
        code.setRevoked(true);
        repository.save(code);
    }

    /** Busca un código vigente. Lanza IllegalArgumentException si no existe, expiró, se usó o se revocó. */
    @Transactional(readOnly = true)
    public RegistrationCode findUsable(String rawCode) {
        String normalized = normalize(rawCode);
        if (normalized.isEmpty()) {
            throw new IllegalArgumentException(invalidMessage());
        }
        RegistrationCode code = repository.findByCodeHash(hash(normalized))
                .orElseThrow(() -> new IllegalArgumentException(invalidMessage()));
        if (code.statusAt(LocalDateTime.now()) != RegistrationCode.Status.PENDING) {
            throw new IllegalArgumentException(invalidMessage());
        }
        return code;
    }

    /** Consume el código de forma atómica para el usuario recién creado (dentro de la transacción del registro). */
    public void consume(RegistrationCode code, User user) {
        int updated = repository.consume(code.getId(), user, user.getUsername(), LocalDateTime.now());
        if (updated == 0) {
            throw new IllegalArgumentException(invalidMessage());
        }
    }

    static String invalidMessage() {
        return "El código de invitación no es válido, ya se usó o expiró. Pide uno nuevo al administrador.";
    }

    static String normalize(String raw) {
        if (raw == null) return "";
        return raw.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }

    static String newCode() {
        StringBuilder sb = new StringBuilder("MV");
        for (int g = 0; g < GROUPS; g++) {
            sb.append('-');
            for (int i = 0; i < GROUP_SIZE; i++) {
                sb.append(ALPHABET[RANDOM.nextInt(ALPHABET.length)]);
            }
        }
        return sb.toString();
    }

    static String hash(String normalized) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(normalized.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private RegistrationCodeResponse map(RegistrationCode c, LocalDateTime now) {
        return RegistrationCodeResponse.builder()
                .id(c.getId())
                .codeHint(c.getCodeHint())
                .note(c.getNote())
                .status(c.statusAt(now).name())
                .createdBy(c.getCreatedBy() != null ? c.getCreatedBy().getUsername() : null)
                .createdAt(c.getCreatedAt())
                .expiresAt(c.getExpiresAt())
                .usedAt(c.getUsedAt())
                .usedBy(c.getUsedByUsername())
                .build();
    }
}
