package com.nth.finanzas.service;

import com.nth.finanzas.dto.FinancialSummaryDTO;
import com.nth.finanzas.model.DebtTicket;
import com.nth.finanzas.model.DebtTicketPayment;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DebtTicketInstallmentTest {

    private static DebtTicket installmentTicket(String total, String... payments) {
        DebtTicket t = DebtTicket.builder()
                .totalAmount(new BigDecimal(total))
                .ticketType(DebtTicket.TicketType.INSTALLMENT)
                .isPaid(false)
                .build();
        for (String p : payments) {
            t.getPayments().add(DebtTicketPayment.builder().debtTicket(t).amount(new BigDecimal(p)).build());
        }
        return t;
    }

    @Test
    void paidAndRemainingAreComputedFromPayments() {
        DebtTicket t = installmentTicket("1000", "300", "200");
        assertThat(t.getPaidAmount()).isEqualByComparingTo("500");
        assertThat(t.getRemainingAmount()).isEqualByComparingTo("500");
    }

    @Test
    void ticketIsPaidOnlyWhenNothingRemains() {
        DebtTicket partial = installmentTicket("1000", "999.99");
        DebtTicketService.refreshInstallmentPaidStatus(partial);
        assertThat(partial.getIsPaid()).isFalse();

        DebtTicket full = installmentTicket("1000", "600", "400");
        DebtTicketService.refreshInstallmentPaidStatus(full);
        assertThat(full.getIsPaid()).isTrue();
    }

    @Test
    void rejectsPaymentsAboveRemainingOrNonPositive() {
        DebtTicket t = installmentTicket("1000", "700");
        assertThatThrownBy(() -> DebtTicketService.validateInstallmentAmount(t, new BigDecimal("300.01")))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> DebtTicketService.validateInstallmentAmount(t, BigDecimal.ZERO))
                .isInstanceOf(IllegalArgumentException.class);
        DebtTicketService.validateInstallmentAmount(t, new BigDecimal("300")); // exacto: válido

        DebtTicket settled = installmentTicket("100", "100");
        assertThatThrownBy(() -> DebtTicketService.validateInstallmentAmount(settled, BigDecimal.ONE))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void installmentTicketsAreExcludedFromFreeMoney() {
        DebtTicket standard = DebtTicket.builder().totalAmount(new BigDecimal("200")).isPaid(false).build();
        DebtTicket legacyNullType = DebtTicket.builder().totalAmount(new BigDecimal("50")).isPaid(false).build();
        legacyNullType.setTicketType(null); // filas anteriores a la columna ticket_type
        DebtTicket installment = installmentTicket("5000", "1000");

        FinancialSummaryDTO s = FinancialSummaryService.compute(List.of(), List.of(standard, legacyNullType, installment));
        assertThat(s.getPendingReceivable()).isEqualByComparingTo("250");
    }
}
