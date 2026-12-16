package com.nth.finanzas.service;

import com.nth.finanzas.model.InstallmentPlan;
import com.nth.finanzas.model.InvestmentHolding;
import com.nth.finanzas.model.Transaction;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.PasskeyCredentialRepository;
import com.nth.finanzas.repository.RegistrationCodeRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Elimina a un usuario y todos sus datos financieros.
 *
 * - Sus cuentas se eliminan igual que desde la pantalla de cuentas (incluye miembros e invitaciones).
 * - En cuentas compartidas de otras personas, sus movimientos e inversiones pasan al dueño de la cuenta
 *   para que el histórico y el saldo de esa cuenta sigan cuadrando.
 * - Deudores, tickets, snapshots, recurrentes, bitácora y passkeys se borran.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class UserDeletionService {

    @PersistenceContext
    private EntityManager em;

    private final AccountService accountService;
    private final PasskeyCredentialRepository passkeyRepository;
    private final RegistrationCodeRepository registrationCodeRepository;

    @Transactional
    public void deleteUserAndData(Long userId) {
        User user = em.find(User.class, userId);
        if (user == null) {
            throw new IllegalArgumentException("Usuario no encontrado.");
        }
        String username = user.getUsername();

        // 1. Cuentas propias
        List<Long> ownedAccountIds = em.createQuery("select a.id from Account a where a.user.id = :uid", Long.class)
                .setParameter("uid", userId).getResultList();
        for (Long accountId : ownedAccountIds) {
            accountService.deleteAccount(userId, accountId);
        }
        em.flush();

        // 2. Lo que registró en cuentas compartidas de otros pasa al dueño de la cuenta
        em.createQuery("select t from Transaction t join fetch t.account a join fetch a.user "
                        + "where t.user.id = :uid and a.user.id <> :uid", Transaction.class)
                .setParameter("uid", userId).getResultList()
                .forEach(t -> t.setUser(t.getAccount().getUser()));
        em.createQuery("select h from InvestmentHolding h join fetch h.account a join fetch a.user "
                        + "where h.user.id = :uid and a.user.id <> :uid", InvestmentHolding.class)
                .setParameter("uid", userId).getResultList()
                .forEach(h -> h.setUser(h.getAccount().getUser()));
        em.createQuery("select p from InstallmentPlan p join fetch p.creditAccount a join fetch a.user "
                        + "where p.user.id = :uid and a.user.id <> :uid", InstallmentPlan.class)
                .setParameter("uid", userId).getResultList()
                .forEach(p -> p.setUser(p.getCreditAccount().getUser()));
        em.flush();

        // 3. Deudores y tickets (hijos primero: los borrados masivos no aplican cascada)
        bulk("delete from TicketItem i where i.debtTicket.id in (select d.id from DebtTicket d where d.user.id = :uid)", userId);
        bulk("delete from DebtTicketPayment p where p.user.id = :uid "
                + "or p.debtTicket.id in (select d.id from DebtTicket d where d.user.id = :uid)", userId);
        bulk("delete from DebtTicket d where d.user.id = :uid", userId);
        bulk("delete from Debtor d where d.user.id = :uid", userId);

        // 4. Resto de datos propios
        bulk("delete from RecurringTransaction r where r.user.id = :uid", userId);
        bulk("delete from InstallmentPlan p where p.user.id = :uid", userId);
        bulk("delete from InvestmentHolding h where h.user.id = :uid", userId);
        bulk("delete from Transaction t where t.user.id = :uid", userId);
        bulk("delete from BalanceSnapshot s where s.user.id = :uid", userId);
        bulk("delete from AuditLog a where a.user.id = :uid", userId);
        bulk("delete from AccountMember m where m.user.id = :uid", userId);
        bulk("delete from AccountInvitation i where i.invitedBy.id = :uid", userId);
        bulk("update AccountInvitation i set i.usedBy = null where i.usedBy.id = :uid", userId);
        passkeyRepository.deleteAllByUserId(userId);
        registrationCodeRepository.detachUsedBy(userId);
        registrationCodeRepository.detachCreatedBy(userId);

        // 5. El usuario (con sus roles); se recarga para no arrastrar colecciones obsoletas
        em.flush();
        em.clear();
        User fresh = em.find(User.class, userId);
        fresh.getRoles().clear();
        fresh.getAccounts().clear();
        em.remove(fresh);
        em.flush();
        log.info("Usuario eliminado con todos sus datos: id={} username={}", userId, username);
    }

    private void bulk(String jpql, Long userId) {
        em.createQuery(jpql).setParameter("uid", userId).executeUpdate();
    }
}
