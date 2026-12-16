package com.nth.finanzas.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RegistrationCodeRequest {
    @Size(max = 120, message = "La nota no puede superar 120 caracteres")
    private String note;

    @Min(value = 1, message = "La vigencia mínima es 1 día")
    @Max(value = 30, message = "La vigencia máxima es 30 días")
    private Integer validDays;
}
