package com.nth.finanzas.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class RegistrationCodeResponse {
    private Long id;
    // Solo viene al crearlo: después únicamente se conoce el hash
    private String code;
    private String codeHint;
    private String note;
    // PENDING | USED | EXPIRED | REVOKED
    private String status;
    private String createdBy;
    private LocalDateTime createdAt;
    private LocalDateTime expiresAt;
    private LocalDateTime usedAt;
    private String usedBy;
}
