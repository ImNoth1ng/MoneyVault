package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Invitación de un solo uso y con vigencia limitada para unirse a una cuenta compartida. */
@Entity
@Table(name = "account_invitations", indexes = {
    @Index(name = "idx_invitation_account", columnList = "account_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountInvitation {

    public enum Status { PENDING, USED, EXPIRED, REVOKED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "invited_by_id", nullable = false)
    private User invitedBy;

    // Opcional: solo este usuario (username o email) puede aceptarla
    @Column(name = "target_username_or_email", length = 120)
    private String targetUsernameOrEmail;

    @Column(nullable = false, unique = true, length = 64)
    private String token;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "used_at")
    private LocalDateTime usedAt;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "used_by_id")
    private User usedBy;

    @Column(nullable = false)
    @Builder.Default
    private Boolean revoked = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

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
