package com.nth.finanzas.dto;

import lombok.*;

import java.time.LocalDateTime;

/** Datos de un usuario: perfil propio y filas del panel de administración. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserProfileResponse {
    private Long id;
    private String username;
    private String displayName;
    private String email;
    private boolean admin;
    private boolean enabled;
    private boolean mustChangePassword;
    private long passkeyCount;
    private LocalDateTime createdAt;
    private LocalDateTime lastLoginAt;
}
