package com.nth.finanzas.service;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * Cálculos puros de compras a meses en tarjeta de crédito.
 * - MSI (tasa 0): mensualidad = principal / meses; la última absorbe el redondeo.
 * - Con intereses: amortización francesa con tasa mensual = tasa anual / 12.
 * - Calendario: la mensualidad k se carga en el k-ésimo corte posterior a la fecha de compra.
 */
public final class InstallmentPlanCalculator {

    private static final MathContext MC = MathContext.DECIMAL64;

    private InstallmentPlanCalculator() {
    }

    public record Installment(int number, LocalDate cutOffDate, BigDecimal amount, boolean billed) {
    }

    /** Mensualidad base redondeada a centavos. */
    public static BigDecimal monthlyPayment(BigDecimal principal, int months, BigDecimal annualRatePercent) {
        validate(principal, months);
        if (isInterestFree(annualRatePercent)) {
            return principal.divide(BigDecimal.valueOf(months), 2, RoundingMode.HALF_UP);
        }
        BigDecimal r = annualRatePercent.divide(BigDecimal.valueOf(1200), MC);
        // P * r / (1 - (1 + r)^-n)
        BigDecimal onePlusRPowN = BigDecimal.ONE.add(r, MC).pow(months, MC);
        BigDecimal denominator = BigDecimal.ONE.subtract(BigDecimal.ONE.divide(onePlusRPowN, MC), MC);
        return principal.multiply(r, MC).divide(denominator, 2, RoundingMode.HALF_UP);
    }

    /** Total a pagar. En MSI es exactamente el principal. */
    public static BigDecimal totalAmount(BigDecimal principal, int months, BigDecimal annualRatePercent) {
        if (isInterestFree(annualRatePercent)) {
            return principal.setScale(2, RoundingMode.HALF_UP);
        }
        return monthlyPayment(principal, months, annualRatePercent).multiply(BigDecimal.valueOf(months)).setScale(2, RoundingMode.HALF_UP);
    }

    /** Monto de cada mensualidad: todas iguales salvo la última, que ajusta el redondeo para cuadrar el total. */
    public static List<BigDecimal> installmentAmounts(BigDecimal principal, int months, BigDecimal annualRatePercent) {
        BigDecimal monthly = monthlyPayment(principal, months, annualRatePercent);
        BigDecimal total = totalAmount(principal, months, annualRatePercent);
        List<BigDecimal> amounts = new ArrayList<>(months);
        for (int i = 1; i < months; i++) {
            amounts.add(monthly);
        }
        amounts.add(total.subtract(monthly.multiply(BigDecimal.valueOf(months - 1L))));
        return amounts;
    }

    /**
     * Fecha de corte de la k-ésima mensualidad (k empieza en 1). Si el día de corte no existe en el mes
     * (ej. 31 en febrero), se usa el último día del mes. Sin día de corte se usa el día 1.
     */
    public static LocalDate cutOffDateFor(LocalDate purchaseDate, Integer cutOffDay, int k) {
        int day = cutOffDay != null && cutOffDay >= 1 && cutOffDay <= 31 ? cutOffDay : 1;
        LocalDate firstCut = clampDay(purchaseDate.withDayOfMonth(1), day);
        // Una compra hecha el mismo día del corte o después entra en el corte siguiente
        if (!firstCut.isAfter(purchaseDate)) {
            firstCut = clampDay(purchaseDate.withDayOfMonth(1).plusMonths(1), day);
        }
        return clampDay(firstCut.withDayOfMonth(1).plusMonths(k - 1L), day);
    }

    public static List<Installment> schedule(BigDecimal principal, int months, BigDecimal annualRatePercent,
                                             LocalDate purchaseDate, Integer cutOffDay, LocalDate today) {
        List<BigDecimal> amounts = installmentAmounts(principal, months, annualRatePercent);
        List<Installment> result = new ArrayList<>(months);
        for (int k = 1; k <= months; k++) {
            LocalDate cut = cutOffDateFor(purchaseDate, cutOffDay, k);
            result.add(new Installment(k, cut, amounts.get(k - 1), !cut.isAfter(today)));
        }
        return result;
    }

    public static boolean isInterestFree(BigDecimal annualRatePercent) {
        return annualRatePercent == null || annualRatePercent.compareTo(BigDecimal.ZERO) <= 0;
    }

    private static LocalDate clampDay(LocalDate firstOfMonth, int day) {
        return firstOfMonth.withDayOfMonth(Math.min(day, firstOfMonth.lengthOfMonth()));
    }

    private static void validate(BigDecimal principal, int months) {
        if (principal == null || principal.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("El monto de la compra debe ser mayor a 0.");
        }
        if (months < 2 || months > 60) {
            throw new IllegalArgumentException("El plazo debe estar entre 2 y 60 meses.");
        }
    }
}
