package com.nth.finanzas.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InstallmentPaymentRequest {
    @NotNull(message = "Debes seleccionar la cuenta a donde se recibió el abono")
    private Long accountId;

    @NotNull(message = "El monto del abono es obligatorio")
    @DecimalMin(value = "0.01", message = "El abono debe ser mayor a 0")
    private BigDecimal amount;

    private LocalDateTime paymentDate;

    @Size(max = 255, message = "Las notas no pueden superar 255 caracteres")
    private String notes;
}
