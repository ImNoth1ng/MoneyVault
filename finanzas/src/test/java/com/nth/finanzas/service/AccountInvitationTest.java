package com.nth.finanzas.service;

import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.AccountInvitation;
import com.nth.finanzas.model.User;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AccountInvitationTest {

    private static final LocalDateTime NOW = LocalDateTime.of(2026, 12, 15, 12, 0);

    private static User user(long id, String username) {
        User u = new User();
        u.setId(id);
        u.setUsername(username);
        u.setEmail(username + "@example.com");
        return u;
    }

    private final User owner = user(1, "ana");
    private final User guest = user(2, "beto");
    private final Account account = Account.builder().id(10L).user(owner).name("Casa").type(Account.AccountType.DEBIT).build();

    private AccountInvitation invitation(String target) {
        return AccountInvitation.builder()
                .account(account).invitedBy(owner).token("t").targetUsernameOrEmail(target)
                .expiresAt(NOW.plusHours(72)).revoked(false).build();
    }

    @Test
    void validInvitationIsAccepted() {
        assertThatCode(() -> AccountSharingService.validateAcceptance(invitation(null), guest, account, NOW, false))
                .doesNotThrowAnyException();
        // dirigida por email, sin distinguir mayúsculas
        assertThatCode(() -> AccountSharingService.validateAcceptance(invitation("BETO@example.com"), guest, account, NOW, false))
                .doesNotThrowAnyException();
    }

    @Test
    void expiredInvitationIsRejected() {
        AccountInvitation inv = invitation(null);
        inv.setExpiresAt(NOW.minusMinutes(1));
        assertThat(inv.statusAt(NOW)).isEqualTo(AccountInvitation.Status.EXPIRED);
        assertThatThrownBy(() -> AccountSharingService.validateAcceptance(inv, guest, account, NOW, false))
                .hasMessageContaining("expiró");
    }

    @Test
    void usedInvitationCannotBeReused() {
        AccountInvitation inv = invitation(null);
        inv.setUsedAt(NOW.minusHours(1));
        inv.setUsedBy(user(3, "carla"));
        assertThatThrownBy(() -> AccountSharingService.validateAcceptance(inv, guest, account, NOW, false))
                .hasMessageContaining("ya fue utilizada");
    }

    @Test
    void revokedInvitationIsRejected() {
        AccountInvitation inv = invitation(null);
        inv.setRevoked(true);
        assertThatThrownBy(() -> AccountSharingService.validateAcceptance(inv, guest, account, NOW, false))
                .hasMessageContaining("cancelada");
    }

    @Test
    void targetedInvitationRejectsOtherUsers() {
        assertThatThrownBy(() -> AccountSharingService.validateAcceptance(invitation("carla"), guest, account, NOW, false))
                .hasMessageContaining("otro usuario");
    }

    @Test
    void ownerAndExistingMembersCannotAccept() {
        assertThatThrownBy(() -> AccountSharingService.validateAcceptance(invitation(null), owner, account, NOW, false))
                .hasMessageContaining("dueño");
        assertThatThrownBy(() -> AccountSharingService.validateAcceptance(invitation(null), guest, account, NOW, true))
                .hasMessageContaining("Ya eres miembro");
    }

    @Test
    void tokensAreRandomAndLinksAreNormalized() {
        String a = AccountSharingService.newToken();
        assertThat(a).hasSize(43).isNotEqualTo(AccountSharingService.newToken());
        assertThat(AccountSharingService.normalize(" https://app/invitaciones/" + a + " ")).isEqualTo(a);
    }
}
