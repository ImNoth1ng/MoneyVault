package com.nth.finanzas.service;

import com.nth.finanzas.dto.InstallmentPlanRequest;
import com.nth.finanzas.dto.InstallmentPlanResponse;
import com.nth.finanzas.dto.MonthlyDueResponse;
import com.nth.finanzas.dto.TransactionRequest;
import com.nth.finanzas.dto.TransactionResponse;
import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.InstallmentPlan;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.AccountRepository;
import com.nth.finanzas.repository.InstallmentPlanRepository;
import com.nth.finanzas.repository.TransactionRepository;
import com.nth.finanzas.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InstallmentPlanService {

    private final InstallmentPlanRepository planRepository;
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final TransactionRepository transactionRepository;
    private final TransactionService transactionService;

    /**
     * Registra una compra a meses: crea el gasto por el monto de la compra en la tarjeta
     * (la deuda de la tarjeta sube completa, como en el estado de cuenta) y guarda el plan.
     */
    @Transactional
    public InstallmentPlanResponse create(Long userId, InstallmentPlanRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
        Account card = accountRepository.findByIdAndUserId(request.getCreditAccountId(), userId)
                .orElseThrow(() -> new RuntimeException("Tarjeta no encontrada o no autorizada"));
        if (card.getType() != Account.AccountType.CREDIT) {
            throw new IllegalArgumentException("Las compras a meses solo pueden ligarse a una tarjeta de crédito.");
        }

        BigDecimal rate = request.getInterestRate() != null ? request.getInterestRate() : BigDecimal.ZERO;
        int months = request.getMonths();
        BigDecimal principal = request.getPrincipal();
        BigDecimal monthly = InstallmentPlanCalculator.monthlyPayment(principal, months, rate);
        BigDecimal total = InstallmentPlanCalculator.totalAmount(principal, months, rate);
        LocalDateTime purchaseDate = request.getPurchaseDate() != null ? request.getPurchaseDate() : LocalDateTime.now();

        String label = InstallmentPlanCalculator.isInterestFree(rate)
                ? months + " MSI"
                : months + " meses (" + rate.stripTrailingZeros().toPlainString() + "% anual)";

        TransactionResponse tx = transactionService.createTransaction(userId, TransactionRequest.builder()
                .accountId(card.getId())
                .amount(principal)
                .type("EXPENSE")
                .category(request.getCategory() != null && !request.getCategory().isBlank() ? request.getCategory().trim() : "Compra a meses")
                .description(truncate(request.getDescription().trim() + " - " + label, 500))
                .transactionDate(purchaseDate)
                .build());

        InstallmentPlan plan = planRepository.save(InstallmentPlan.builder()
                .user(user)
                .creditAccount(card)
                .description(request.getDescription().trim())
                .principal(principal)
                .months(months)
                .interestRate(rate)
                .monthlyPayment(monthly)
                .totalAmount(total)
                .purchaseDate(purchaseDate)
                .transactionId(tx.getId())
                .active(true)
                .build());

        transactionRepository.findById(tx.getId()).ifPresent(t -> {
            t.setInstallmentPlanId(plan.getId());
            transactionRepository.save(t);
        });

        return map(plan, LocalDate.now());
    }

    @Transactional(readOnly = true)
    public List<InstallmentPlanResponse> list(Long userId, Long creditAccountId) {
        List<InstallmentPlan> plans = creditAccountId != null
                ? planRepository.findByUserIdAndCreditAccountIdOrderByPurchaseDateDesc(userId, creditAccountId)
                : planRepository.findByUserIdOrderByPurchaseDateDesc(userId);
        LocalDate today = LocalDate.now();
        return plans.stream().map(p -> map(p, today)).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public InstallmentPlanResponse get(Long userId, Long planId) {
        return map(findOwned(userId, planId), LocalDate.now());
    }

    /** Suma de mensualidades cuyo corte cae en el mes indicado para una tarjeta. */
    @Transactional(readOnly = true)
    public MonthlyDueResponse monthlyDue(Long userId, Long creditAccountId, YearMonth month) {
        Account card = accountRepository.findByIdAndUserId(creditAccountId, userId)
                .orElseThrow(() -> new RuntimeException("Tarjeta no encontrada o no autorizada"));
        List<MonthlyDueResponse.Item> items = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        for (InstallmentPlan plan : planRepository.findByUserIdAndCreditAccountIdOrderByPurchaseDateDesc(userId, creditAccountId)) {
            for (InstallmentPlanCalculator.Installment inst : scheduleFor(plan, LocalDate.now())) {
                if (YearMonth.from(inst.cutOffDate()).equals(month)) {
                    items.add(MonthlyDueResponse.Item.builder()
                            .planId(plan.getId())
                            .description(plan.getDescription())
                            .installmentNumber(inst.number())
                            .months(plan.getMonths())
                            .amount(inst.amount())
                            .build());
                    total = total.add(inst.amount());
                }
            }
        }
        return MonthlyDueResponse.builder()
                .creditAccountId(card.getId())
                .month(month.toString())
                .totalDue(total)
                .items(items)
                .build();
    }

    /** Liquidación anticipada: el plan deja de generar mensualidades futuras. No modifica saldos. */
    @Transactional
    public InstallmentPlanResponse settle(Long userId, Long planId) {
        InstallmentPlan plan = findOwned(userId, planId);
        plan.setActive(false);
        plan.setSettledAt(LocalDateTime.now());
        return map(planRepository.save(plan), LocalDate.now());
    }

    @Transactional
    public InstallmentPlanResponse reactivate(Long userId, Long planId) {
        InstallmentPlan plan = findOwned(userId, planId);
        plan.setActive(true);
        plan.setSettledAt(null);
        return map(planRepository.save(plan), LocalDate.now());
    }

    /**
     * Cancela el plan. Con removePurchase=true también elimina el gasto de la tarjeta (revierte la deuda),
     * útil si la compra se registró por error.
     */
    @Transactional
    public void delete(Long userId, Long planId, boolean removePurchase) {
        InstallmentPlan plan = findOwned(userId, planId);
        Long txId = plan.getTransactionId();
        if (removePurchase && txId != null && transactionRepository.findByIdAndUserId(txId, userId).isPresent()) {
            // deleteTransaction también elimina el plan ligado
            transactionService.deleteTransaction(userId, txId);
            return;
        }
        if (txId != null) {
            transactionRepository.findByIdAndUserId(txId, userId).ifPresent(t -> {
                t.setInstallmentPlanId(null);
                transactionRepository.save(t);
            });
        }
        planRepository.delete(plan);
    }

    private InstallmentPlan findOwned(Long userId, Long planId) {
        return planRepository.findByIdAndUserId(planId, userId)
                .orElseThrow(() -> new RuntimeException("Plan a meses no encontrado"));
    }

    /** Un plan liquidado ya no tiene mensualidades después de la fecha de liquidación. */
    private static List<InstallmentPlanCalculator.Installment> scheduleFor(InstallmentPlan plan, LocalDate today) {
        List<InstallmentPlanCalculator.Installment> all = InstallmentPlanCalculator.schedule(
                plan.getPrincipal(), plan.getMonths(), plan.getInterestRate(),
                plan.getPurchaseDate().toLocalDate(), plan.getCreditAccount().getCutOffDay(), today);
        if (Boolean.TRUE.equals(plan.getActive()) || plan.getSettledAt() == null) {
            return all;
        }
        LocalDate settled = plan.getSettledAt().toLocalDate();
        return all.stream().filter(i -> !i.cutOffDate().isAfter(settled)).collect(Collectors.toList());
    }

    static InstallmentPlanResponse map(InstallmentPlan plan, LocalDate today) {
        List<InstallmentPlanCalculator.Installment> schedule = scheduleFor(plan, today);
        int billed = 0;
        BigDecimal billedAmount = BigDecimal.ZERO;
        InstallmentPlanCalculator.Installment next = null;
        for (InstallmentPlanCalculator.Installment i : schedule) {
            if (i.billed()) {
                billed++;
                billedAmount = billedAmount.add(i.amount());
            } else if (next == null) {
                next = i;
            }
        }
        boolean active = Boolean.TRUE.equals(plan.getActive());
        BigDecimal remaining = active ? plan.getTotalAmount().subtract(billedAmount).max(BigDecimal.ZERO) : BigDecimal.ZERO;

        return InstallmentPlanResponse.builder()
                .id(plan.getId())
                .creditAccountId(plan.getCreditAccount().getId())
                .creditAccountName(plan.getCreditAccount().getName())
                .description(plan.getDescription())
                .principal(plan.getPrincipal())
                .months(plan.getMonths())
                .interestRate(plan.getInterestRate())
                .interestFree(InstallmentPlanCalculator.isInterestFree(plan.getInterestRate()))
                .monthlyPayment(plan.getMonthlyPayment())
                .totalAmount(plan.getTotalAmount())
                .totalInterest(plan.getTotalAmount().subtract(plan.getPrincipal()).max(BigDecimal.ZERO))
                .purchaseDate(plan.getPurchaseDate())
                .transactionId(plan.getTransactionId())
                .active(active)
                .settledAt(plan.getSettledAt())
                .installmentsBilled(billed)
                .billedAmount(billedAmount)
                .remainingAmount(remaining)
                .nextCutOffDate(active && next != null ? next.cutOffDate() : null)
                .nextInstallmentAmount(active && next != null ? next.amount() : null)
                .schedule(schedule.stream()
                        .map(i -> InstallmentPlanResponse.ScheduleItem.builder()
                                .number(i.number())
                                .cutOffDate(i.cutOffDate())
                                .amount(i.amount())
                                .billed(i.billed())
                                .build())
                        .collect(Collectors.toList()))
                .build();
    }

    private static String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }
}
