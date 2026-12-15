package com.nth.finanzas.dto;

import lombok.*;
import java.math.BigDecimal;
import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import io.swagger.v3.oas.annotations.media.Schema;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(name = "DebtTicketRequest", description = "Datos para crear un ticket de deuda con sus ítems")
public class DebtTicketRequest {
    @Schema(description = "Identificador del deudor asociado. Obligatorio salvo que se envíe newDebtorName", example = "1")
    private Long debtorId;

    @Schema(description = "Crea un deudor nuevo con este nombre en el mismo paso", nullable = true)
    @Size(max = 100, message = "El nombre del deudor no puede superar 100 caracteres")
    private String newDebtorName;

    @Schema(description = "Contacto del deudor nuevo", nullable = true)
    @Size(max = 255, message = "El contacto no puede superar 255 caracteres")
    private String newDebtorContact;

    @Schema(description = "STANDARD (pago único) o INSTALLMENT (a abonos)", example = "INSTALLMENT", nullable = true)
    @Pattern(regexp = "STANDARD|INSTALLMENT", message = "El tipo de ticket debe ser STANDARD o INSTALLMENT")
    private String ticketType;

    @Schema(description = "Descripción general del ticket", example = "Préstamo para compra de auto", nullable = true)
    @Size(max = 255, message = "La descripción no puede superar 255 caracteres")
    private String description;

    @NotEmpty(message = "Debe incluir al menos un ítem")
    @Schema(description = "Lista de conceptos y montos que componen el ticket")
    @Valid
    private List<TicketItemRequest> items;
}
