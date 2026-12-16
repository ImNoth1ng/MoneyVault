package com.nth.finanzas.service;

import com.nth.finanzas.dto.PasskeyResponse;
import com.nth.finanzas.dto.PasswordResetResponse;
import com.nth.finanzas.dto.UserProfileResponse;
import com.nth.finanzas.model.Role;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.PasskeyCredentialRepository;
import com.nth.finanzas.repository.RoleRepository;
import com.nth.finanzas.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Acciones del panel de administración sobre otros usuarios. Sin servicio de correo, recuperar el acceso
 * pasa por aquí: contraseña temporal y/o borrar passkeys perdidas.
 * Sobre sí mismo el administrador usa su perfil, no este panel.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class AdminUserService {

    private static final char[] TEMP_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789".toCharArray();
    private static final int TEMP_LENGTH = 14;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasskeyCredentialRepository passkeyRepository;
    private final PasskeyService passkeyService;
    private final UserAccountService userAccountService;
    private final UserDeletionService userDeletionService;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<UserProfileResponse> listUsers() {
        Map<Long, Long> passkeys = new HashMap<>();
        for (Object[] row : passkeyRepository.countGroupedByUser()) {
            passkeys.put((Long) row[0], (Long) row[1]);
        }
        return userRepository.findAllWithRoles().stream()
                .map(u -> UserAccountService.toProfile(u, passkeys.getOrDefault(u.getId(), 0L)))
                .toList();
    }

    /** Genera una contraseña temporal, cierra sus sesiones y le pide cambiarla al entrar. */
    @Transactional
    public PasswordResetResponse resetPassword(Long adminId, Long userId) {
        User user = other(adminId, userId, "Para cambiar tu propia contraseña usa tu perfil.");
        String temporary = temporaryPassword();
        user.setPassword(passwordEncoder.encode(temporary));
        user.setMustChangePassword(true);
        user.bumpSessionVersion();
        userRepository.save(user);
        log.info("Admin id={} restableció la contraseña de userId={}", adminId, userId);
        return new PasswordResetResponse(user.getUsername(), temporary);
    }

    @Transactional
    public UserProfileResponse setEnabled(Long adminId, Long userId, boolean enabled) {
        User user = other(adminId, userId, "No puedes bloquear tu propia cuenta.");
        if (!enabled) {
            userAccountService.ensureNotLastAdmin(user, "No puedes bloquear al único administrador.");
        }
        if (user.isEnabled() != enabled) {
            user.setEnabled(enabled);
            // Al bloquear se cierran sus sesiones de inmediato
            user.bumpSessionVersion();
            userRepository.save(user);
            log.info("Admin id={} {} a userId={}", adminId, enabled ? "desbloqueó" : "bloqueó", userId);
        }
        return UserAccountService.toProfile(user, passkeyRepository.countByUserId(userId));
    }

    @Transactional
    public UserProfileResponse setAdmin(Long adminId, Long userId, boolean admin) {
        User user = other(adminId, userId, "No puedes cambiar tu propio rol.");
        Role adminRole = roleRepository.findByName(Role.ADMIN).orElseThrow();
        if (admin) {
            user.getRoles().add(adminRole);
        } else {
            user.getRoles().removeIf(r -> Role.ADMIN.equals(r.getName()));
        }
        userRepository.save(user);
        log.info("Admin id={} {} rol de administrador a userId={}", adminId, admin ? "otorgó" : "retiró", userId);
        return UserAccountService.toProfile(user, passkeyRepository.countByUserId(userId));
    }

    @Transactional(readOnly = true)
    public List<PasskeyResponse> listPasskeys(Long userId) {
        userAccountService.find(userId);
        return passkeyService.list(userId);
    }

    @Transactional
    public void deletePasskey(Long adminId, Long userId, Long passkeyId) {
        passkeyService.delete(userId, passkeyId);
        log.info("Admin id={} eliminó la passkey id={} de userId={}", adminId, passkeyId, userId);
    }

    @Transactional
    public int deleteAllPasskeys(Long adminId, Long userId) {
        userAccountService.find(userId);
        int removed = passkeyService.deleteAll(userId);
        log.info("Admin id={} eliminó {} passkeys de userId={}", adminId, removed, userId);
        return removed;
    }

    @Transactional
    public void deleteUser(Long adminId, Long userId) {
        User user = other(adminId, userId, "Para eliminar tu propia cuenta usa tu perfil.");
        userAccountService.ensureNotLastAdmin(user, "No puedes eliminar al único administrador.");
        userDeletionService.deleteUserAndData(userId);
        log.info("Admin id={} eliminó al usuario id={}", adminId, userId);
    }

    private User other(Long adminId, Long userId, String selfMessage) {
        if (Objects.equals(adminId, userId)) {
            throw new IllegalArgumentException(selfMessage);
        }
        return userAccountService.find(userId);
    }

    static String temporaryPassword() {
        StringBuilder sb = new StringBuilder(TEMP_LENGTH);
        for (int i = 0; i < TEMP_LENGTH; i++) {
            sb.append(TEMP_ALPHABET[RANDOM.nextInt(TEMP_ALPHABET.length)]);
        }
        return sb.toString();
    }
}
