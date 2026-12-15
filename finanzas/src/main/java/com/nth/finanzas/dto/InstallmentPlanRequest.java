package com.nth.finanzas.dto;

import jakarta.validation.constraints.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InstallmentPlanRequest {
    @NotNull(message = "Selecciona la tarjeta de crédito")
    private Long creditAccountId;

    @NotBlank(message = "La descripción de la compra es obligatoria")
    @Size(max = 150, message = "La descripción no puede superar 150 caracteres")
    private String description;

    @NotNull(message = "El monto de la compra es obligatorio")
    @DecimalMin(value = "0.01", message = "El monto debe ser mayor a 0")
    private BigDecimal principal;

    @NotNull(message = "El número de meses es obligatorio")
    @Min(value = 2, message = "El plazo mínimo es de 2 meses")
    @Max(value = 60, message = "El plazo máximo es de 60 meses")
    private Integer months;

    // Tasa anual en %; null o 0 = MSI
    @DecimalMin(value = "0", message = "La tasa no puede ser negativa")
    @DecimalMax(value = "300", message = "La tasa anual parece incorrecta")
    private BigDecimal interestRate;

    @Size(max = 100, message = "La categoría no puede superar 100 caracteres")
    private String category;

    private LocalDateTime purchaseDate;
}
