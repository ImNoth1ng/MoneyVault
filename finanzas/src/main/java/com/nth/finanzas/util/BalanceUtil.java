package com.nth.finanzas.util;

import com.nth.finanzas.model.Account;

import java.math.BigDecimal;

/**
 * Reglas de saldo por tipo de cuenta. En tarjetas de crédito el saldo es deuda:
 * un ingreso la reduce y un gasto la aumenta. En el resto, un ingreso suma y un gasto resta.
 */
public final class BalanceUtil {

    private BalanceUtil() {
    }

    public static void applyIncome(Account account, BigDecimal amount) {
        BigDecimal bal = nz(account.getCurrentBalance());
        account.setCurrentBalance(isCredit(account) ? bal.subtract(amount) : bal.add(amount));
    }

    public static void revertIncome(Account account, BigDecimal amount) {
        BigDecimal bal = nz(account.getCurrentBalance());
        account.setCurrentBalance(isCredit(account) ? bal.add(amount) : bal.subtract(amount));
    }

    public static void applyExpense(Account account, BigDecimal amount) {
        revertIncome(account, amount);
    }

    public static void revertExpense(Account account, BigDecimal amount) {
        applyIncome(account, amount);
    }

    public static boolean isCredit(Account account) {
        return account.getType() == Account.AccountType.CREDIT;
    }

    private static BigDecimal nz(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }
}
