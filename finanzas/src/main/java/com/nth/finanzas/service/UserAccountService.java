package com.nth.finanzas.service;

import com.nth.finanzas.dto.RegisterRequest;
import com.nth.finanzas.dto.UserProfileResponse;
import com.nth.finanzas.model.RegistrationCode;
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

/** Registro por invitación, perfil del usuario y cambios sobre su propia cuenta. */
@Service
@Slf4j
@RequiredArgsConstructor
public class UserAccountService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final PasskeyCredentialRepository passkeyRepository;
    private final RegistrationCodeService registrationCodeService;
    private final UserDeletionService userDeletionService;
    private final PasswordEncoder passwordEncoder;

    /** Sin usuarios en el sistema el primer registro no necesita código y ese usuario queda como administrador. */
    @Transactional(readOnly = true)
    public boolean isInvitationRequired() {
        return userRepository.count() > 0;
    }

    @Transactional
    public User register(RegisterRequest request) {
        boolean firstUser = !isInvitationRequired();
        RegistrationCode code = firstUser ? null : registrationCodeService.findUsable(request.getInvitationCode());

        String username = request.getUsername().trim();
        String email = request.getEmail().trim();
        if (userRepository.existsByUsername(username) || userRepository.existsByEmail(email)) {
            throw new IllegalArgumentException("El usuario o email ya está registrado");
        }

        User user = User.builder()
                .username(username)
                .email(email)
                .password(passwordEncoder.encode(request.getPassword()))
                .enabled(true)
                .build();
        user.getRoles().add(role(Role.USER));
        if (firstUser) {
            user.getRoles().add(role(Role.ADMIN));
            log.info("Primer usuario del sistema: {} queda como administrador", username);
        }
        userRepository.save(user);
        if (code != null) {
            registrationCodeService.consume(code, user);
        }
        return user;
    }

    @Transactional(readOnly = true)
    public UserProfileResponse profile(Long userId) {
        return toProfile(find(userId), passkeyRepository.countByUserId(userId));
    }

    @Transactional
    public UserProfileResponse updateDisplayName(Long userId, String displayName) {
        User user = find(userId);
        String name = displayName == null ? "" : displayName.trim().replaceAll("\\s+", " ");
        user.setDisplayName(name.isEmpty() ? null : name);
        userRepository.save(user);
        return toProfile(user, passkeyRepository.countByUserId(userId));
    }

    public boolean passwordMatches(User user, String rawPassword) {
        return rawPassword != null && passwordEncoder.matches(rawPassword, user.getPassword());
    }

    /** Cambia la contraseña e invalida las demás sesiones abiertas. */
    @Transactional
    public User changePassword(Long userId, String newPassword) {
        User user = find(userId);
        user.setPassword(passwordEncoder.encode(newPassword));
        user.setMustChangePassword(false);
        user.bumpSessionVersion();
        return userRepository.save(user);
    }

    @Transactional
    public void deleteOwnAccount(Long userId) {
        User user = find(userId);
        ensureNotLastAdmin(user, "Eres el único administrador. Nombra a otro administrador antes de eliminar tu cuenta.");
        userDeletionService.deleteUserAndData(userId);
    }

    void ensureNotLastAdmin(User user, String message) {
        if (user.isAdmin() && userRepository.countByRoleName(Role.ADMIN) <= 1) {
            throw new IllegalArgumentException(message);
        }
    }

    public User find(Long userId) {
        return userRepository.findById(userId).orElseThrow(() -> new IllegalArgumentException("Usuario no encontrado."));
    }

    private Role role(String name) {
        return roleRepository.findByName(name).orElseThrow(() -> new IllegalStateException("Rol no encontrado: " + name));
    }

    static UserProfileResponse toProfile(User user, long passkeyCount) {
        return UserProfileResponse.builder()
                .id(user.getId())
                .username(user.getUsername())
                .displayName(user.getDisplayName())
                .email(user.getEmail())
                .admin(user.isAdmin())
                .enabled(user.isEnabled())
                .mustChangePassword(user.isPasswordChangeRequired())
                .passkeyCount(passkeyCount)
                .createdAt(user.getCreatedAt())
                .lastLoginAt(user.getLastLoginAt())
                .build();
    }
}
