package com.nth.finanzas.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountMemberResponse {
    private Long userId;
    private String username;
    private String role; // OWNER | MEMBER
    private LocalDateTime joinedAt;
}
