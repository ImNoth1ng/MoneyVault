package com.nth.finanzas.dto;

import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import io.swagger.v3.oas.annotations.media.Schema;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(name = "AccountResponse", description = "Representación pública de una cuenta bancaria")
public class AccountResponse {
    @Schema(description = "Identificador de la cuenta", example = "1")
    private Long id;
    @Schema(description = "Nombre de la cuenta", example = "Cuenta Corriente Banco X")
    private String name;
    @Schema(description = "Tipo de cuenta", example = "DEBIT")
    private String type;
    @Schema(description = "Saldo actual", example = "5000.00")
    private BigDecimal currentBalance;
    @Schema(description = "Límite de crédito", example = "15000.00", nullable = true)
    private BigDecimal creditLimit;
    @Schema(description = "Crédito utilizado / deuda actual", example = "5000.00", nullable = true)
    private BigDecimal usedCredit;
    @Schema(description = "Día de corte mensual (1 al 31) para tarjetas de crédito", example = "5", nullable = true)
    private Integer cutOffDay;
    @Schema(description = "Día límite de pago mensual (1 al 31) para tarjetas de crédito", example = "25", nullable = true)
    private Integer paymentDueDay;
    @Schema(description = "Moneda usada", example = "MXN")
    private String currency;
    @Schema(description = "Indica si el saldo está apartado y no se suma al dinero disponible")
    private Boolean setAside;
    private String rewardUnit;
    private BigDecimal pointValue;
    @Schema(description = "Cuenta predeterminada para gastos")
    private Boolean defaultExpense;
    @Schema(description = "Cuenta predeterminada para ingresos")
    private Boolean defaultIncome;
    @Schema(description = "Cuenta predeterminada de origen para transferencias")
    private Boolean defaultTransferSource;
    @Schema(description = "Cuenta predeterminada de destino para transferencias")
    private Boolean defaultTransferDestination;
    @Schema(description = "Cantidad de billetes de $1000", example = "5")
    private Integer b1000Count;
    @Schema(description = "Cantidad de billetes de $500", example = "10")
    private Integer b500Count;
    @Schema(description = "Cantidad de billetes de $200", example = "8")
    private Integer b200Count;
    @Schema(description = "Cantidad de billetes de $100", example = "15")
    private Integer b100Count;
    @Schema(description = "Cantidad de billetes de $50", example = "20")
    private Integer b50Count;
    @Schema(description = "Cantidad de billetes de $20", example = "10")
    private Integer b20Count;
    @Schema(description = "La cuenta tiene miembros además del dueño; su saldo no entra en el dinero libre de nadie")
    private Boolean shared;
    @Schema(description = "Rol del usuario actual en la cuenta", example = "OWNER")
    private String role;
    private Long ownerId;
    private String ownerUsername;
    private java.util.List<AccountMemberResponse> members;
    @Schema(description = "Fecha de creación", example = "2026-08-04T10:30:00")
    private LocalDateTime createdAt;
}
