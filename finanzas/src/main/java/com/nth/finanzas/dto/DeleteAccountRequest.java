package com.nth.finanzas.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

/** Confirmación para eliminar la propia cuenta: contraseña actual y el username escrito a mano. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DeleteAccountRequest {
    @NotBlank(message = "Confirma tu contraseña actual")
    @Size(max = 72)
    private String currentPassword;

    @NotBlank(message = "Escribe tu nombre de usuario para confirmar")
    @Size(max = 50)
    private String confirmUsername;
}
