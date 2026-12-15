package com.nth.finanzas.service;

import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.AccountMember;
import com.nth.finanzas.repository.AccountMemberRepository;
import com.nth.finanzas.repository.AccountRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Reglas de acceso a cuentas: el dueño y los miembros de una cuenta compartida pueden operarla. */
@Service
@RequiredArgsConstructor
public class AccountAccessService {

    public static final String NOT_FOUND = "Cuenta no encontrada o no autorizada";

    private final AccountRepository accountRepository;
    private final AccountMemberRepository memberRepository;

    /** Cuenta propia o compartida conmigo. */
    @Transactional(readOnly = true)
    public Account findAccessible(Long accountId, Long userId) {
        if (accountId == null) throw new RuntimeException(NOT_FOUND);
        Account account = accountRepository.findById(accountId).orElseThrow(() -> new RuntimeException(NOT_FOUND));
        if (isOwner(account, userId) || memberRepository.existsByAccountIdAndUserId(accountId, userId)) {
            return account;
        }
        throw new RuntimeException(NOT_FOUND);
    }

    /** Solo el dueño (editar, borrar, invitar, expulsar). */
    @Transactional(readOnly = true)
    public Account findOwned(Long accountId, Long userId) {
        return accountRepository.findByIdAndUserId(accountId, userId).orElseThrow(() -> new RuntimeException(NOT_FOUND));
    }

    /** Cuentas propias seguidas de las compartidas conmigo por otros usuarios. */
    @Transactional(readOnly = true)
    public List<Account> findAllAccessible(Long userId) {
        Map<Long, Account> result = new LinkedHashMap<>();
        accountRepository.findByUserId(userId).forEach(a -> result.put(a.getId(), a));
        for (AccountMember m : memberRepository.findByUserId(userId)) {
            result.putIfAbsent(m.getAccount().getId(), m.getAccount());
        }
        return new ArrayList<>(result.values());
    }

    /**
     * Ids de todas las cuentas compartidas en las que participo (como dueño con miembros o como miembro).
     * Sus movimientos son visibles para todos y su saldo no entra en el dinero libre de nadie.
     */
    @Transactional(readOnly = true)
    public Set<Long> sharedAccountIds(Long userId) {
        Set<Long> ids = new HashSet<>(memberRepository.findSharedAccountIdsOwnedBy(userId));
        memberRepository.findByUserId(userId).forEach(m -> ids.add(m.getAccount().getId()));
        return ids;
    }

    @Transactional(readOnly = true)
    public boolean isShared(Long accountId) {
        return accountId != null && memberRepository.existsByAccountId(accountId);
    }

    public static boolean isOwner(Account account, Long userId) {
        return account.getUser() != null && account.getUser().getId().equals(userId);
    }
}
