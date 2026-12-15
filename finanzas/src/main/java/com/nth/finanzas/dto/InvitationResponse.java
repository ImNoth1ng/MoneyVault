package com.nth.finanzas.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvitationResponse {
    private Long id;
    private Long accountId;
    private String accountName;
    private String accountType;
    private String invitedByUsername;
    private String targetUsernameOrEmail;
    // Solo se expone al dueño de la cuenta (para copiar el enlace)
    private String token;
    private String status; // PENDING | USED | EXPIRED | REVOKED
    private LocalDateTime expiresAt;
    private LocalDateTime usedAt;
    private String usedByUsername;
    private LocalDateTime createdAt;
}
