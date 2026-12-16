package com.nth.finanzas.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

/** Paso 1 del registro: confirmar la contraseña antes de ligar un autenticador nuevo a la cuenta. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PasskeyRegistrationRequest {
    @NotBlank(message = "Confirma tu contraseña actual")
    @Size(max = 72, message = "La contraseña no puede superar 72 caracteres")
    private String currentPassword;
}
