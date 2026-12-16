package com.nth.finanzas.service;

import com.nth.finanzas.dto.AccountRequest;
import com.nth.finanzas.dto.AccountResponse;
import com.nth.finanzas.dto.AccountDefaultType;
import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.AccountRepository;
import com.nth.finanzas.repository.AccountInvitationRepository;
import com.nth.finanzas.repository.AccountMemberRepository;
import com.nth.finanzas.dto.AccountMemberResponse;
import com.nth.finanzas.model.AccountMember;
import java.util.ArrayList;
import com.nth.finanzas.repository.DebtTicketPaymentRepository;
import com.nth.finanzas.repository.InstallmentPlanRepository;
import com.nth.finanzas.repository.UserRepository;
import com.nth.finanzas.repository.TransactionRepository;
import com.nth.finanzas.repository.RecurringTransactionRepository;
import com.nth.finanzas.repository.InvestmentHoldingRepository;
import com.nth.finanzas.repository.AuditLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AccountService {

    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final BalanceSnapshotService balanceSnapshotService;
    private final DebtTicketPaymentRepository debtTicketPaymentRepository;
    private final InstallmentPlanRepository installmentPlanRepository;
    private final AccountAccessService accountAccessService;
    private final AccountMemberRepository accountMemberRepository;
    private final AccountInvitationRepository accountInvitationRepository;
    private final TransactionRepository transactionRepository;
    private final RecurringTransactionRepository recurringTransactionRepository;
    private final InvestmentHoldingRepository investmentHoldingRepository;
    private final AuditLogRepository auditLogRepository;

    public AccountResponse createAccount(Long userId, AccountRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        Account account = Account.builder()
                .user(user)
                .name(request.getName())
                .type(Account.AccountType.valueOf(request.getType()))
                .currentBalance(request.getCurrentBalance() != null ? request.getCurrentBalance() : BigDecimal.ZERO)
                .creditLimit(request.getCreditLimit())
                .cutOffDay(sanitizeDayOfMonth(request.getCutOffDay()))
                .paymentDueDay(sanitizeDayOfMonth(request.getPaymentDueDay()))
                .currency(request.getCurrency() != null ? request.getCurrency() : "MXN")
                .setAside(Boolean.TRUE.equals(request.getSetAside()))
                .b1000Count(request.getB1000Count())
                .b500Count(request.getB500Count())
                .b200Count(request.getB200Count())
                .b100Count(request.getB100Count())
                .b50Count(request.getB50Count())
                .b20Count(request.getB20Count())
                .build();

        applyRewardSettings(account, request);
        Account savedAccount = accountRepository.save(account);

        // Snapshot inicial de la cuenta
        balanceSnapshotService.recordAccountBalanceChange(savedAccount);

        return mapToResponse(savedAccount);
    }

    /** Cuentas propias y las compartidas conmigo. */
    @Transactional(readOnly = true)
    public List<AccountResponse> getAccountsByUserId(Long userId) {
        return accountAccessService.findAllAccessible(userId)
                .stream()
                .map(a -> mapToResponse(a, userId))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public AccountResponse getAccountById(Long userId, Long accountId) {
        return mapToResponse(accountAccessService.findAccessible(accountId, userId), userId);
    }

    @Transactional
    public AccountResponse updateAccount(Long userId, Long accountId, AccountRequest request) {
        Account account = accountRepository.findByIdAndUserId(accountId, userId)
                .orElseThrow(() -> new RuntimeException("Cuenta no encontrada o no autorizada"));

        BigDecimal previousBalance = account.getCurrentBalance();
        Account.AccountType previousType = account.getType();

        updateAccountFields(account, request);
        Account updatedAccount = accountRepository.save(account);

        // Solo se registra snapshot si cambió el saldo o el tipo (renombrar no debe ensuciar el histórico)
        boolean balanceChanged = previousBalance == null
                ? updatedAccount.getCurrentBalance() != null
                : updatedAccount.getCurrentBalance() == null || previousBalance.compareTo(updatedAccount.getCurrentBalance()) != 0;
        if (balanceChanged || previousType != updatedAccount.getType()) {
            balanceSnapshotService.recordAccountBalanceChange(updatedAccount);
        }

        return mapToResponse(updatedAccount);
    }

    @Transactional
    public AccountResponse setDefaultAccount(Long userId, Long accountId, AccountDefaultType defaultType) {
        Account account = accountRepository.findByIdAndUserId(accountId, userId)
                .orElseThrow(() -> new RuntimeException("Cuenta no encontrada o no autorizada"));

        List<Account> userAccounts = accountRepository.findByUserId(userId);
        for (Account userAccount : userAccounts) {
            setDefaultValue(userAccount, defaultType, userAccount.getId().equals(accountId));
        }
        accountRepository.saveAll(userAccounts);

        return mapToResponse(account);
    }

    @Transactional
    public AccountResponse clearDefaultAccount(Long userId, Long accountId, AccountDefaultType defaultType) {
        Account account = accountRepository.findByIdAndUserId(accountId, userId)
                .orElseThrow(() -> new RuntimeException("Cuenta no encontrada o no autorizada"));

        setDefaultValue(account, defaultType, false);
        return mapToResponse(accountRepository.save(account));
    }

    private void setDefaultValue(Account account, AccountDefaultType defaultType, boolean value) {
        switch (defaultType) {
            case EXPENSE -> account.setDefaultExpense(value);
            case INCOME -> account.setDefaultIncome(value);
            case TRANSFER_SOURCE -> account.setDefaultTransferSource(value);
            case TRANSFER_DESTINATION -> account.setDefaultTransferDestination(value);
        }
    }

    private void updateAccountFields(Account account, AccountRequest request) {
        if (request.getName() != null) account.setName(request.getName());
        if (request.getType() != null) account.setType(Account.AccountType.valueOf(request.getType()));
        if (request.getCreditLimit() != null) account.setCreditLimit(request.getCreditLimit());
        if (request.getCutOffDay() != null) {
            account.setCutOffDay(sanitizeDayOfMonth(request.getCutOffDay()));
        }
        if (request.getPaymentDueDay() != null) {
            account.setPaymentDueDay(sanitizeDayOfMonth(request.getPaymentDueDay()));
        }
        if (request.getCurrentBalance() != null) account.setCurrentBalance(request.getCurrentBalance());
        if (request.getCurrency() != null) account.setCurrency(request.getCurrency());
        if (request.getSetAside() != null) account.setSetAside(request.getSetAside());
        applyRewardSettings(account, request);

        if (request.getB1000Count() != null) account.setB1000Count(request.getB1000Count());
        if (request.getB500Count() != null) account.setB500Count(request.getB500Count());
        if (request.getB200Count() != null) account.setB200Count(request.getB200Count());
        if (request.getB100Count() != null) account.setB100Count(request.getB100Count());
        if (request.getB50Count() != null) account.setB50Count(request.getB50Count());
        if (request.getB20Count() != null) account.setB20Count(request.getB20Count());
    }

    /** Solo las cuentas REWARDS guardan unidad (dinero o puntos) y valor por punto. */
    private void applyRewardSettings(Account account, AccountRequest request) {
        if (account.getType() != Account.AccountType.REWARDS) {
            account.setRewardUnit(null);
            account.setPointValue(null);
            return;
        }
        if (request.getRewardUnit() != null) {
            account.setRewardUnit(Account.RewardUnit.valueOf(request.getRewardUnit()));
        } else if (account.getRewardUnit() == null) {
            account.setRewardUnit(Account.RewardUnit.POINTS);
        }
        if (account.getRewardUnit() == Account.RewardUnit.POINTS) {
            if (request.getPointValue() != null) account.setPointValue(request.getPointValue());
        } else {
            account.setPointValue(null);
        }
        // Una tarjeta de recompensas nunca es apartado ni tiene límite de crédito
        account.setSetAside(false);
        account.setCreditLimit(null);
    }

    private Integer sanitizeDayOfMonth(Integer day) {
        if (day == null || day <= 0) {
            return null;
        }
        return Math.min(31, Math.max(1, day));
    }

    @Transactional
    public void deleteAccount(Long userId, Long accountId) {
        Account account = accountRepository.findByIdAndUserId(accountId, userId)
                .orElseThrow(() -> new RuntimeException("Cuenta no encontrada o no autorizada"));
        // Conservar el histórico: los snapshots quedan desvinculados con el nombre de la cuenta
        balanceSnapshotService.detachSnapshotsFromAccount(account);
        // Los abonos de tickets conservan el nombre de la cuenta y se desvinculan
        debtTicketPaymentRepository.detachFromAccount(account.getId());
        installmentPlanRepository.deleteByCreditAccountId(account.getId());
        accountInvitationRepository.deleteByAccountId(account.getId());
        accountMemberRepository.deleteByAccountId(account.getId());
        // Movimientos que referencian la cuenta (incluidos los de miembros si era compartida):
        // los que salen de ella se borran; las transferencias que llegaban se conservan sin destino.
        transactionRepository.detachDestinationAccount(account.getId());
        transactionRepository.deleteAllByAccountId(account.getId());
        recurringTransactionRepository.deleteAllByAccountId(account.getId());
        investmentHoldingRepository.deleteAllByAccountId(account.getId());
        auditLogRepository.detachFromAccount(account.getId());
        account.getSnapshots().clear();
        accountRepository.delete(account);
    }

    private AccountResponse mapToResponse(Account account) {
        return mapToResponse(account, account.getUser().getId());
    }

    AccountResponse mapToResponse(Account account, Long viewerId) {
        List<AccountMember> memberRows = accountMemberRepository.findByAccountIdOrderByJoinedAtAsc(account.getId());
        boolean shared = !memberRows.isEmpty();
        List<AccountMemberResponse> members = new ArrayList<>();
        if (shared) {
            members.add(AccountMemberResponse.builder()
                    .userId(account.getUser().getId())
                    .username(account.getUser().getUsername())
                    .role("OWNER")
                    .joinedAt(account.getCreatedAt())
                    .build());
            memberRows.forEach(m -> members.add(AccountMemberResponse.builder()
                    .userId(m.getUser().getId())
                    .username(m.getUser().getUsername())
                    .role("MEMBER")
                    .joinedAt(m.getJoinedAt())
                    .build()));
        }
        return AccountResponse.builder()
                .shared(shared)
                .role(AccountAccessService.isOwner(account, viewerId) ? "OWNER" : "MEMBER")
                .ownerId(account.getUser().getId())
                .ownerUsername(account.getUser().getUsername())
                .members(members)
                .id(account.getId())
                .name(account.getName())
                .type(account.getType().toString())
                .currentBalance(account.getCurrentBalance())
                .creditLimit(account.getCreditLimit())
                .usedCredit(account.getType() == Account.AccountType.CREDIT ? account.getCurrentBalance() : null)
                .cutOffDay(account.getCutOffDay())
                .paymentDueDay(account.getPaymentDueDay())
                .currency(account.getCurrency())
                .setAside(Boolean.TRUE.equals(account.getSetAside()))
                .rewardUnit(account.getRewardUnit() != null ? account.getRewardUnit().name() : null)
                .pointValue(account.getPointValue())
                .defaultExpense(Boolean.TRUE.equals(account.getDefaultExpense()))
                .defaultIncome(Boolean.TRUE.equals(account.getDefaultIncome()))
                .defaultTransferSource(Boolean.TRUE.equals(account.getDefaultTransferSource()))
                .defaultTransferDestination(Boolean.TRUE.equals(account.getDefaultTransferDestination()))
                .b1000Count(account.getB1000Count())
                .b500Count(account.getB500Count())
                .b200Count(account.getB200Count())
                .b100Count(account.getB100Count())
                .b50Count(account.getB50Count())
                .b20Count(account.getB20Count())
                .createdAt(account.getCreatedAt())
                .build();
    }
}
