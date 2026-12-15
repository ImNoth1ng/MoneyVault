package com.nth.finanzas.service;

import com.nth.finanzas.dto.FinancialSummaryDTO;
import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.DebtTicket;
import com.nth.finanzas.repository.AccountRepository;
import com.nth.finanzas.repository.DebtTicketRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import com.nth.finanzas.repository.AccountMemberRepository;

/**
 * Calcula el dinero libre y sus componentes con las mismas reglas que el frontend (utils/financeCalc.ts).
 * Mantener ambos en sincronía.
 */
@Service
@RequiredArgsConstructor
public class FinancialSummaryService {

    private final AccountRepository accountRepository;
    private final DebtTicketRepository debtTicketRepository;
    private final AccountMemberRepository accountMemberRepository;

    @Transactional(readOnly = true)
    public FinancialSummaryDTO computeForUser(Long userId) {
        // Las cuentas compartidas (con miembros) no entran en el dinero libre de nadie, ni del dueño
        Set<Long> shared = new HashSet<>(accountMemberRepository.findSharedAccountIdsOwnedBy(userId));
        List<Account> accounts = accountRepository.findByUserId(userId).stream()
                .filter(a -> !shared.contains(a.getId()))
                .collect(Collectors.toList());
        List<DebtTicket> unpaidTickets = debtTicketRepository.findByUserIdAndIsPaid(userId, false);
        return compute(accounts, unpaidTickets);
    }

    /** Lógica pura, sin acceso a BD, para poder probarla de forma aislada. */
    public static FinancialSummaryDTO compute(List<Account> accounts, List<DebtTicket> unpaidTickets) {
        BigDecimal liquidity = BigDecimal.ZERO;
        BigDecimal setAside = BigDecimal.ZERO;
        BigDecimal creditDebt = BigDecimal.ZERO;

        for (Account a : accounts) {
            if (!countsTowardsFreeMoney(a)) {
                continue;
            }
            BigDecimal bal = nz(a.getCurrentBalance());
            switch (a.getType()) {
                case DEBIT, CASH -> {
                    if (Boolean.TRUE.equals(a.getSetAside())) {
                        setAside = setAside.add(bal);
                    } else {
                        liquidity = liquidity.add(bal);
                    }
                }
                case CREDIT -> creditDebt = creditDebt.add(bal);
                default -> { /* VALES, INVESTMENT, REWARDS: no son liquidez, no forman parte del dinero libre */ }
            }
        }

        BigDecimal pending = BigDecimal.ZERO;
        for (DebtTicket t : unpaidTickets) {
            if (Boolean.TRUE.equals(t.getIsPaid()) || !countsTowardsReceivable(t)) {
                continue;
            }
            pending = pending.add(nz(t.getTotalAmount()));
        }

        return FinancialSummaryDTO.builder()
                .liquidity(liquidity)
                .setAsideLiquidity(setAside)
                .pendingReceivable(pending)
                .creditDebt(creditDebt)
                .freeMoney(liquidity.add(pending).subtract(creditDebt))
                .build();
    }

    /** Punto de extensión: cuentas que no son liquidez (recompensas, compartidas) se excluyen aquí. */
    static boolean countsTowardsFreeMoney(Account account) {
        return account.getType() != null;
    }

    /** Los tickets a abonos se cobran en partes: no cuentan como por cobrar inmediato en el dinero libre. */
    static boolean countsTowardsReceivable(DebtTicket ticket) {
        return !ticket.isInstallment();
    }

    private static BigDecimal nz(BigDecimal v) {
        return v != null ? v : BigDecimal.ZERO;
    }
}
