package com.nth.finanzas.service;

import com.nth.finanzas.dto.AccountResponse;
import com.nth.finanzas.dto.InvitationRequest;
import com.nth.finanzas.dto.InvitationResponse;
import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.AccountInvitation;
import com.nth.finanzas.model.AccountMember;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.AccountInvitationRepository;
import com.nth.finanzas.repository.AccountMemberRepository;
import com.nth.finanzas.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AccountSharingService {

    public static final Duration INVITATION_TTL = Duration.ofHours(72);
    // Las tarjetas de crédito y de puntos no se comparten: su saldo no es dinero que varias personas puedan mover
    static final Set<Account.AccountType> SHAREABLE_TYPES = EnumSet.of(
            Account.AccountType.DEBIT, Account.AccountType.CASH, Account.AccountType.VALES, Account.AccountType.INVESTMENT);

    private static final SecureRandom RANDOM = new SecureRandom();

    private final AccountAccessService accessService;
    private final AccountInvitationRepository invitationRepository;
    private final AccountMemberRepository memberRepository;
    private final UserRepository userRepository;
    private final AccountService accountService;

    @Transactional
    public InvitationResponse createInvitation(Long userId, Long accountId, InvitationRequest request) {
        Account account = accessService.findOwned(accountId, userId);
        if (!SHAREABLE_TYPES.contains(account.getType())) {
            throw new IllegalArgumentException("Solo se pueden compartir cuentas de débito, efectivo, vales o inversión.");
        }
        User owner = userRepository.findById(userId).orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        String target = request != null && request.getTargetUsernameOrEmail() != null && !request.getTargetUsernameOrEmail().isBlank()
                ? request.getTargetUsernameOrEmail().trim()
                : null;
        if (target != null && (target.equalsIgnoreCase(owner.getUsername()) || target.equalsIgnoreCase(owner.getEmail()))) {
            throw new IllegalArgumentException("No puedes invitarte a ti mismo.");
        }

        AccountInvitation invitation = invitationRepository.save(AccountInvitation.builder()
                .account(account)
                .invitedBy(owner)
                .targetUsernameOrEmail(target)
                .token(newToken())
                .expiresAt(LocalDateTime.now().plus(INVITATION_TTL))
                .revoked(false)
                .build());
        return map(invitation, true);
    }

    @Transactional(readOnly = true)
    public List<InvitationResponse> listInvitations(Long userId, Long accountId) {
        accessService.findOwned(accountId, userId);
        return invitationRepository.findByAccountIdOrderByCreatedAtDesc(accountId).stream()
                .map(i -> map(i, true))
                .collect(Collectors.toList());
    }

    @Transactional
    public void revokeInvitation(Long userId, Long accountId, Long invitationId) {
        accessService.findOwned(accountId, userId);
        AccountInvitation invitation = invitationRepository.findByIdAndAccountId(invitationId, accountId)
                .orElseThrow(() -> new RuntimeException("Invitación no encontrada"));
        if (invitation.getUsedAt() != null) {
            throw new IllegalArgumentException("La invitación ya fue utilizada; para quitar el acceso elimina al miembro.");
        }
        invitation.setRevoked(true);
        invitationRepository.save(invitation);
    }

    /** Vista previa para quien recibe el enlace: qué cuenta es, quién invita y si sigue vigente. */
    @Transactional(readOnly = true)
    public InvitationResponse preview(Long userId, String token) {
        AccountInvitation invitation = invitationRepository.findByToken(normalize(token))
                .orElseThrow(() -> new RuntimeException("Invitación no encontrada"));
        return map(invitation, false);
    }

    /**
     * Acepta una invitación. La fila se bloquea (PESSIMISTIC_WRITE) para que el mismo código
     * no pueda usarse dos veces aunque dos personas lo acepten al mismo tiempo.
     */
    @Transactional
    public AccountResponse accept(Long userId, String token) {
        AccountInvitation invitation = invitationRepository.findByTokenForUpdate(normalize(token))
                .orElseThrow(() -> new RuntimeException("Invitación no encontrada"));
        User user = userRepository.findById(userId).orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
        Account account = invitation.getAccount();

        validateAcceptance(invitation, user, account, LocalDateTime.now(),
                memberRepository.existsByAccountIdAndUserId(account.getId(), userId));

        invitation.setUsedAt(LocalDateTime.now());
        invitation.setUsedBy(user);
        invitationRepository.save(invitation);
        memberRepository.save(AccountMember.builder().account(account).user(user).build());

        return accountService.mapToResponse(account, userId);
    }

    /** Reglas de aceptación, separadas para poder probarlas sin BD. */
    static void validateAcceptance(AccountInvitation invitation, User user, Account account, LocalDateTime now, boolean alreadyMember) {
        switch (invitation.statusAt(now)) {
            case USED -> throw new IllegalArgumentException("Esta invitación ya fue utilizada. Pide una nueva al dueño de la cuenta.");
            case REVOKED -> throw new IllegalArgumentException("Esta invitación fue cancelada por el dueño de la cuenta.");
            case EXPIRED -> throw new IllegalArgumentException("Esta invitación expiró. Pide una nueva al dueño de la cuenta.");
            case PENDING -> { }
        }
        if (account.getUser().getId().equals(user.getId())) {
            throw new IllegalArgumentException("Ya eres el dueño de esta cuenta.");
        }
        if (alreadyMember) {
            throw new IllegalArgumentException("Ya eres miembro de esta cuenta compartida.");
        }
        String target = invitation.getTargetUsernameOrEmail();
        if (target != null && !target.equalsIgnoreCase(user.getUsername()) && !target.equalsIgnoreCase(user.getEmail())) {
            throw new IllegalArgumentException("Esta invitación es para otro usuario.");
        }
    }

    /** El dueño expulsa a un miembro, o un miembro sale por su cuenta. */
    @Transactional
    public void removeMember(Long userId, Long accountId, Long memberUserId) {
        Account account = accessService.findAccessible(accountId, userId);
        boolean isOwner = AccountAccessService.isOwner(account, userId);
        if (!isOwner && !userId.equals(memberUserId)) {
            throw new IllegalArgumentException("Solo el dueño puede quitar a otros miembros.");
        }
        if (account.getUser().getId().equals(memberUserId)) {
            throw new IllegalArgumentException("El dueño no puede salir de su propia cuenta; elimínala o quita a los miembros.");
        }
        AccountMember member = memberRepository.findByAccountIdAndUserId(accountId, memberUserId)
                .orElseThrow(() -> new RuntimeException("Miembro no encontrado"));
        memberRepository.delete(member);
    }

    static String newToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Acepta el token solo o el enlace completo pegado (…/invitaciones/{token}). */
    static String normalize(String token) {
        if (token == null) return "";
        String t = token.trim();
        int slash = t.lastIndexOf('/');
        return slash >= 0 ? t.substring(slash + 1) : t;
    }

    private static InvitationResponse map(AccountInvitation i, boolean includeToken) {
        return InvitationResponse.builder()
                .id(i.getId())
                .accountId(i.getAccount().getId())
                .accountName(i.getAccount().getName())
                .accountType(i.getAccount().getType().name())
                .invitedByUsername(i.getInvitedBy().getUsername())
                .targetUsernameOrEmail(i.getTargetUsernameOrEmail())
                .token(includeToken ? i.getToken() : null)
                .status(i.statusAt(LocalDateTime.now()).name())
                .expiresAt(i.getExpiresAt())
                .usedAt(i.getUsedAt())
                .usedByUsername(i.getUsedBy() != null ? i.getUsedBy().getUsername() : null)
                .createdAt(i.getCreatedAt())
                .build();
    }
}
