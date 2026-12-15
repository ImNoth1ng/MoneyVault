package com.nth.finanzas.dto;

import lombok.*;

import java.math.BigDecimal;

/**
 * Resumen financiero calculado en el servidor. Es la fuente de verdad para los snapshots GLOBAL y DEBTOR.
 * Dinero libre = liquidez (débito + efectivo no apartados) + por cobrar (tickets de pago único) - deuda de crédito.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FinancialSummaryDTO {
    private BigDecimal liquidity;
    private BigDecimal setAsideLiquidity;
    private BigDecimal pendingReceivable;
    private BigDecimal creditDebt;
    private BigDecimal freeMoney;
}
