package com.nth.finanzas.service;

import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class InstallmentPlanCalculatorTest {

    @Test
    void msiSplitsEvenlyAndTotalEqualsPrincipal() {
        BigDecimal p = new BigDecimal("12000");
        assertThat(InstallmentPlanCalculator.monthlyPayment(p, 12, BigDecimal.ZERO)).isEqualByComparingTo("1000.00");
        assertThat(InstallmentPlanCalculator.totalAmount(p, 12, null)).isEqualByComparingTo("12000.00");
    }

    @Test
    void lastInstallmentAbsorbsRounding() {
        List<BigDecimal> amounts = InstallmentPlanCalculator.installmentAmounts(new BigDecimal("1000"), 3, BigDecimal.ZERO);
        assertThat(amounts).hasSize(3);
        assertThat(amounts.get(0)).isEqualByComparingTo("333.33");
        assertThat(amounts.get(2)).isEqualByComparingTo("333.34");
        assertThat(amounts.stream().reduce(BigDecimal.ZERO, BigDecimal::add)).isEqualByComparingTo("1000");
    }

    @Test
    void interestPlanUsesFrenchAmortization() {
        // 10,000 a 12 meses con 24% anual (2% mensual) -> 945.60 por mes
        BigDecimal monthly = InstallmentPlanCalculator.monthlyPayment(new BigDecimal("10000"), 12, new BigDecimal("24"));
        assertThat(monthly).isEqualByComparingTo("945.60");
        assertThat(InstallmentPlanCalculator.totalAmount(new BigDecimal("10000"), 12, new BigDecimal("24")))
                .isEqualByComparingTo("11347.20");
    }

    @Test
    void firstCutOffIsNextCutAfterPurchase() {
        // Corte día 20: compra el 10 -> primer corte el 20 del mismo mes
        assertThat(InstallmentPlanCalculator.cutOffDateFor(LocalDate.of(2026, 3, 10), 20, 1)).isEqualTo(LocalDate.of(2026, 3, 20));
        // Compra el mismo día del corte -> entra al corte siguiente
        assertThat(InstallmentPlanCalculator.cutOffDateFor(LocalDate.of(2026, 3, 20), 20, 1)).isEqualTo(LocalDate.of(2026, 4, 20));
        // Tercera mensualidad
        assertThat(InstallmentPlanCalculator.cutOffDateFor(LocalDate.of(2026, 3, 10), 20, 3)).isEqualTo(LocalDate.of(2026, 5, 20));
    }

    @Test
    void cutOffDayIsClampedToMonthEnd() {
        // Corte día 31: en febrero cae el 28
        assertThat(InstallmentPlanCalculator.cutOffDateFor(LocalDate.of(2026, 1, 31), 31, 1)).isEqualTo(LocalDate.of(2026, 2, 28));
        assertThat(InstallmentPlanCalculator.cutOffDateFor(LocalDate.of(2026, 1, 31), 31, 2)).isEqualTo(LocalDate.of(2026, 3, 31));
    }

    @Test
    void scheduleMarksBilledInstallments() {
        var schedule = InstallmentPlanCalculator.schedule(new BigDecimal("3000"), 3, BigDecimal.ZERO,
                LocalDate.of(2026, 1, 5), 15, LocalDate.of(2026, 2, 15));
        assertThat(schedule).extracting(InstallmentPlanCalculator.Installment::billed).containsExactly(true, true, false);
    }

    @Test
    void rejectsInvalidTerms() {
        assertThatThrownBy(() -> InstallmentPlanCalculator.monthlyPayment(new BigDecimal("100"), 1, BigDecimal.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> InstallmentPlanCalculator.monthlyPayment(BigDecimal.ZERO, 6, BigDecimal.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
