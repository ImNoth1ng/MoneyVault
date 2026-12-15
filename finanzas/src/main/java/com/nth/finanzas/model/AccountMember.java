package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Usuario (distinto del dueño) con acceso a una cuenta compartida. El dueño es siempre account.user. */
@Entity
@Table(name = "account_members", uniqueConstraints = {
    @UniqueConstraint(name = "uk_account_member", columnNames = {"account_id", "user_id"})
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountMember {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "joined_at", nullable = false)
    private LocalDateTime joinedAt;

    @PrePersist
    protected void onCreate() {
        if (joinedAt == null) joinedAt = LocalDateTime.now();
    }
}
