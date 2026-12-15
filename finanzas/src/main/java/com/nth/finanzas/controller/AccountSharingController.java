package com.nth.finanzas.controller;

import com.nth.finanzas.dto.AccountResponse;
import com.nth.finanzas.dto.InvitationRequest;
import com.nth.finanzas.dto.InvitationResponse;
import com.nth.finanzas.service.AccountSharingService;
import com.nth.finanzas.util.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
@Tag(name = "Cuentas compartidas", description = "Invitaciones de un solo uso y miembros de cuentas compartidas")
@SecurityRequirement(name = "bearerAuth")
public class AccountSharingController {

    private final AccountSharingService sharingService;

    @PostMapping("/accounts/{accountId}/invitations")
    @Operation(summary = "Crear invitación", description = "Solo el dueño. Código de un solo uso, vigente 72 horas; opcionalmente dirigido a un usuario.")
    public ResponseEntity<InvitationResponse> createInvitation(@PathVariable Long accountId,
                                                               @Valid @RequestBody(required = false) InvitationRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(sharingService.createInvitation(SecurityUtil.getCurrentUserId(), accountId, request));
    }

    @GetMapping("/accounts/{accountId}/invitations")
    @Operation(summary = "Listar invitaciones de una cuenta", description = "Solo el dueño.")
    public ResponseEntity<List<InvitationResponse>> listInvitations(@PathVariable Long accountId) {
        return ResponseEntity.ok(sharingService.listInvitations(SecurityUtil.getCurrentUserId(), accountId));
    }

    @DeleteMapping("/accounts/{accountId}/invitations/{invitationId}")
    @Operation(summary = "Cancelar invitación", description = "Solo el dueño; la invitación deja de poder usarse.")
    public ResponseEntity<Void> revokeInvitation(@PathVariable Long accountId, @PathVariable Long invitationId) {
        sharingService.revokeInvitation(SecurityUtil.getCurrentUserId(), accountId, invitationId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/accounts/{accountId}/members/{memberUserId}")
    @Operation(summary = "Quitar miembro / salir", description = "El dueño quita a un miembro, o un miembro sale de la cuenta.")
    public ResponseEntity<Void> removeMember(@PathVariable Long accountId, @PathVariable Long memberUserId) {
        sharingService.removeMember(SecurityUtil.getCurrentUserId(), accountId, memberUserId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/invitations/{token}")
    @Operation(summary = "Vista previa de invitación", description = "Cuenta, quién invita y estado (PENDING, USED, EXPIRED, REVOKED).")
    public ResponseEntity<InvitationResponse> preview(@PathVariable String token) {
        return ResponseEntity.ok(sharingService.preview(SecurityUtil.getCurrentUserId(), token));
    }

    @PostMapping("/invitations/{token}/accept")
    @Operation(summary = "Aceptar invitación", description = "Une al usuario actual a la cuenta compartida. Cada invitación se puede usar una sola vez.")
    public ResponseEntity<AccountResponse> accept(@PathVariable String token) {
        return ResponseEntity.ok(sharingService.accept(SecurityUtil.getCurrentUserId(), token));
    }
}
