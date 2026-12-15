package com.nth.finanzas.service;

import com.nth.finanzas.dto.FinancialSummaryDTO;
import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.DebtTicket;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class FinancialSummaryServiceTest {

    private static Account account(Account.AccountType type, String balance, boolean setAside) {
        return Account.builder().type(type).currentBalance(new BigDecimal(balance)).setAside(setAside).build();
    }

    private static DebtTicket ticket(String total, boolean paid) {
        return DebtTicket.builder().totalAmount(new BigDecimal(total)).isPaid(paid).build();
    }

    @Test
    void freeMoneyIsLiquidityPlusReceivableMinusCredit() {
        List<Account> accounts = List.of(
                account(Account.AccountType.DEBIT, "1000", false),
                account(Account.AccountType.CASH, "500", false),
                account(Account.AccountType.DEBIT, "300", true),      // apartado: no cuenta
                account(Account.AccountType.CREDIT, "400", false),
                account(Account.AccountType.INVESTMENT, "9999", false), // no es liquidez
                account(Account.AccountType.VALES, "250", false),       // no es liquidez
                account(Account.AccountType.REWARDS, "5000", false));   // puntos/recompensas: no es liquidez

        List<DebtTicket> tickets = List.of(ticket("200", false), ticket("700", true));

        FinancialSummaryDTO s = FinancialSummaryService.compute(accounts, tickets);

        assertThat(s.getLiquidity()).isEqualByComparingTo("1500");
        assertThat(s.getSetAsideLiquidity()).isEqualByComparingTo("300");
        assertThat(s.getPendingReceivable()).isEqualByComparingTo("200");
        assertThat(s.getCreditDebt()).isEqualByComparingTo("400");
        assertThat(s.getFreeMoney()).isEqualByComparingTo("1300");
    }
}
