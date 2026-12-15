package com.nth.finanzas.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserPreferencesDTO {
    @NotBlank(message = "El tema es obligatorio")
    @Pattern(regexp = "DARK|LIGHT", message = "El tema debe ser DARK o LIGHT")
    private String theme;
}
