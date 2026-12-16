package com.nth.finanzas.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

/** Respuesta del navegador a una ceremonia WebAuthn (registro o inicio de sesión). */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PasskeyVerifyRequest {
    @NotBlank(message = "Falta el identificador de la solicitud")
    @Size(max = 64)
    private String requestId;

    // Solo en registro: nombre para reconocer la passkey
    @Size(max = 60, message = "El nombre no puede superar 60 caracteres")
    private String name;

    @NotNull(message = "Falta la credencial")
    private JsonNode credential;
}
