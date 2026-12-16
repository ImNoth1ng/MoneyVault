package com.nth.finanzas.dto;

import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateProfileRequest {
    // Vacío = volver a mostrar el username
    @Size(max = 80, message = "El nombre no puede superar 80 caracteres")
    private String displayName;
}
