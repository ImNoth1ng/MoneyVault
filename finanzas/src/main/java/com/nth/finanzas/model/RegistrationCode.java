package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Código de invitación de un solo uso para registrarse en el sistema.
 * Solo se guarda el hash SHA-256 del código: el texto se muestra una única vez al administrador.
 */
@Entity
@Table(name = "registration_codes")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RegistrationCode {

    public enum Status { PENDING, USED, EXPIRED, REVOKED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code_hash", nullable = false, unique = true, length = 64)
    private String codeHash;

    // Últimos caracteres del código, para reconocerlo en la lista sin guardarlo completo
    @Column(name = "code_hint", nullable = false, length = 8)
    private String codeHint;

    // Para quién es o para qué (opcional)
    @Column(length = 120)
    private String note;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by_id")
    private User createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "used_at")
    private LocalDateTime usedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "used_by_id")
    private User usedBy;

    // Se conserva el nombre aunque el usuario que lo usó se elimine después
    @Column(name = "used_by_username", length = 50)
    private String usedByUsername;

    @Column(nullable = false)
    @Builder.Default
    private Boolean revoked = false;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }

    public Status statusAt(LocalDateTime now) {
        if (usedAt != null) return Status.USED;
        if (Boolean.TRUE.equals(revoked)) return Status.REVOKED;
        if (!expiresAt.isAfter(now)) return Status.EXPIRED;
        return Status.PENDING;
    }
}
