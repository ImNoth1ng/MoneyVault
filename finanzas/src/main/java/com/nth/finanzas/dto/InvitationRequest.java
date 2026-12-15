package com.nth.finanzas.dto;

import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InvitationRequest {
    // Opcional: limitar la invitación a un usuario concreto (username o email)
    @Size(max = 120, message = "El usuario o correo no puede superar 120 caracteres")
    private String targetUsernameOrEmail;
}
