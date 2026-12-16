package com.nth.finanzas.integration;

import com.nth.finanzas.model.*;
import com.nth.finanzas.repository.RoleRepository;
import com.nth.finanzas.service.AdminUserService;
import com.nth.finanzas.service.UserDeletionService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Eliminar un usuario borra sus datos y respeta las cuentas compartidas de otros (H2 en memoria). */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:deltest;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect",
        "spring.jpa.properties.hibernate.dialect=org.hibernate.dialect.H2Dialect",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "app.admin.bootstrap-username=root"
})
@Transactional
class UserDeletionIntegrationTest {

    @Autowired EntityManager em;
    @Autowired UserDeletionService deletionService;
    @Autowired AdminUserService adminUserService;
    @Autowired RoleRepository roleRepository;

    private User user(String name, boolean admin) {
        User u = User.builder().username(name).email(name + "@example.com").password("x").enabled(true).build();
        u.getRoles().add(roleRepository.findByName(Role.USER).orElseThrow());
        if (admin) u.getRoles().add(roleRepository.findByName(Role.ADMIN).orElseThrow());
        em.persist(u);
        return u;
    }

    private Account account(User owner, String name) {
        Account a = Account.builder().user(owner).name(name).type(Account.AccountType.DEBIT).currentBalance(BigDecimal.TEN).build();
        em.persist(a);
        return a;
    }

    private Transaction tx(User user, Account account) {
        Transaction t = Transaction.builder().user(user).account(account).amount(BigDecimal.ONE)
                .type(TransactionType.EXPENSE).transactionDate(LocalDateTime.now()).build();
        em.persist(t);
        return t;
    }

    @Test
    void deletesOwnDataAndHandsSharedMovementsToTheOwner() {
        User admin = user("root", true);
        User ana = user("ana", false);
        User beto = user("beto", false);

        Account anaAccount = account(ana, "Nómina Ana");
        tx(ana, anaAccount);
        em.persist(BalanceSnapshot.builder().user(ana).account(anaAccount).snapshotAmount(BigDecimal.TEN)
                .snapshotDate(LocalDateTime.now()).frequency(BalanceSnapshot.SnapshotFrequency.MONTHLY).build());

        Debtor debtor = Debtor.builder().user(ana).name("Carlos").build();
        em.persist(debtor);
        DebtTicket ticket = DebtTicket.builder().user(ana).debtor(debtor).description("Cena")
                .issueDate(LocalDateTime.now()).totalAmount(BigDecimal.TEN).build();
        em.persist(ticket);
        em.persist(TicketItem.builder().debtTicket(ticket).concept("Tacos").amount(BigDecimal.TEN).build());
        em.persist(DebtTicketPayment.builder().debtTicket(ticket).user(ana).amount(BigDecimal.ONE)
                .paymentDate(LocalDateTime.now()).build());

        // Cuenta compartida de Beto en la que Ana es miembro y registró un gasto
        Account shared = account(beto, "Casa");
        em.persist(AccountMember.builder().account(shared).user(ana).joinedAt(LocalDateTime.now()).build());
        Transaction anaOnShared = tx(ana, shared);
        Transaction betoOwn = tx(beto, shared);
        em.persist(AccountInvitation.builder().account(shared).invitedBy(beto).token("tok-1")
                .expiresAt(LocalDateTime.now().plusDays(1)).usedAt(LocalDateTime.now()).usedBy(ana).build());

        em.persist(PasskeyCredential.builder().user(ana).credentialId("cred-ana").publicKeyCose("pk")
                .signatureCount(0L).name("Laptop").build());
        RegistrationCode code = RegistrationCode.builder().codeHash("h".repeat(64)).codeHint("ABCD").createdBy(admin)
                .expiresAt(LocalDateTime.now().plusDays(1)).usedAt(LocalDateTime.now()).usedBy(ana).usedByUsername("ana").build();
        em.persist(code);
        em.flush();
        em.clear(); // como en una petición real: contexto de persistencia limpio

        Long anaId = ana.getId();
        Long anaAccountId = anaAccount.getId();
        Long sharedId = shared.getId();
        adminUserService.deleteUser(admin.getId(), anaId);
        em.flush();
        em.clear();

        assertThat(em.find(User.class, anaId)).isNull();
        assertThat(em.find(Account.class, anaAccountId)).isNull();
        assertThat(count("select count(d) from Debtor d")).isZero();
        assertThat(count("select count(t) from DebtTicket t")).isZero();
        assertThat(count("select count(i) from TicketItem i")).isZero();
        assertThat(count("select count(p) from DebtTicketPayment p")).isZero();
        assertThat(count("select count(s) from BalanceSnapshot s")).isZero();
        assertThat(count("select count(p) from PasskeyCredential p")).isZero();
        assertThat(count("select count(m) from AccountMember m")).isZero();

        // La cuenta de Beto sigue intacta y el gasto de Ana pasa a Beto
        assertThat(em.find(Account.class, sharedId)).isNotNull();
        assertThat(em.find(Transaction.class, anaOnShared.getId()).getUser().getId()).isEqualTo(beto.getId());
        assertThat(em.find(Transaction.class, betoOwn.getId()).getUser().getId()).isEqualTo(beto.getId());
        assertThat(em.find(Transaction.class, betoOwn.getId())).isNotNull();
        AccountInvitation inv = em.createQuery("select i from AccountInvitation i", AccountInvitation.class).getSingleResult();
        assertThat(inv.getUsedBy()).isNull();

        // El código conserva el nombre de quien lo usó
        RegistrationCode reloaded = em.find(RegistrationCode.class, code.getId());
        assertThat(reloaded.getUsedBy()).isNull();
        assertThat(reloaded.getUsedByUsername()).isEqualTo("ana");
        assertThat(reloaded.getCreatedBy().getId()).isEqualTo(admin.getId());
    }

    @Test
    void lastAdminIsProtected() {
        User admin = user("root", true);
        User other = user("other", false);
        em.flush();
        assertThatThrownBy(() -> adminUserService.deleteUser(admin.getId(), admin.getId()))
                .isInstanceOf(IllegalArgumentException.class);
        // Un admin no puede bloquearse ni quitarse el rol a sí mismo
        assertThatThrownBy(() -> adminUserService.setEnabled(admin.getId(), admin.getId(), false))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> adminUserService.setAdmin(admin.getId(), admin.getId(), false))
                .isInstanceOf(IllegalArgumentException.class);
        // Resetear la contraseña de otro cierra sus sesiones y exige cambiarla
        var reset = adminUserService.resetPassword(admin.getId(), other.getId());
        assertThat(reset.temporaryPassword()).hasSize(14);
        em.flush();
        em.clear();
        User reloaded = em.find(User.class, other.getId());
        assertThat(reloaded.isPasswordChangeRequired()).isTrue();
        assertThat(reloaded.getEffectiveSessionVersion()).isEqualTo(1);
        // Con otro admin ya se puede retirar el rol al primero
        adminUserService.setAdmin(admin.getId(), other.getId(), true);
        adminUserService.setAdmin(other.getId(), admin.getId(), false);
        em.flush();
        em.clear();
        assertThat(em.find(User.class, admin.getId()).isAdmin()).isFalse();
    }

    private long count(String jpql) {
        return em.createQuery(jpql, Long.class).getSingleResult();
    }
}
