package com.nth.finanzas.service;

import com.nth.finanzas.dto.AuthResponse;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/** Emite la sesión (JWT + datos del usuario) tras un inicio de sesión correcto con contraseña o passkey. */
@Service
@RequiredArgsConstructor
public class SessionService {

    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Transactional
    public AuthResponse issue(User user) {
        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);
        return build(user);
    }

    /** Nuevo token sin registrar un inicio de sesión (p. ej. tras cambiar la contraseña). */
    public AuthResponse build(User user) {
        return AuthResponse.builder()
                .token(jwtService.generateToken(user))
                .username(user.getUsername())
                .displayName(user.getEffectiveDisplayName())
                .email(user.getEmail())
                .userId(user.getId())
                .theme(user.getEffectiveTheme().name())
                .admin(user.isAdmin())
                .mustChangePassword(user.isPasswordChangeRequired())
                .build();
    }
}
