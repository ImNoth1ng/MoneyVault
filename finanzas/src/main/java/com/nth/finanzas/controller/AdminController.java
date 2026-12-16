package com.nth.finanzas.controller;

import com.nth.finanzas.dto.*;
import com.nth.finanzas.model.User;
import com.nth.finanzas.service.AdminUserService;
import com.nth.finanzas.service.RegistrationCodeService;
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
import java.util.Map;

/** Panel de administración. Solo ROLE_ADMIN (ver SecurityConfig). */
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@Tag(name = "Administración", description = "Usuarios, recuperación de acceso y códigos de invitación")
@SecurityRequirement(name = "bearerAuth")
public class AdminController {

    private final AdminUserService adminUserService;
    private final RegistrationCodeService registrationCodeService;

    // ==================== Usuarios ====================

    @GetMapping("/users")
    @Operation(summary = "Listar usuarios")
    public List<UserProfileResponse> users() {
        return adminUserService.listUsers();
    }

    @PostMapping("/users/{id}/reset-password")
    @Operation(summary = "Restablecer contraseña",
            description = "Genera una contraseña temporal (se muestra una vez), cierra sus sesiones y le pide cambiarla al entrar.")
    public PasswordResetResponse resetPassword(@PathVariable Long id) {
        return adminUserService.resetPassword(adminId(), id);
    }

    @PutMapping("/users/{id}/status")
    @Operation(summary = "Bloquear o desbloquear usuario")
    public UserProfileResponse status(@PathVariable Long id, @Valid @RequestBody AdminUserStatusRequest request) {
        return adminUserService.setEnabled(adminId(), id, request.getEnabled());
    }

    @PutMapping("/users/{id}/role")
    @Operation(summary = "Otorgar o retirar el rol de administrador")
    public UserProfileResponse role(@PathVariable Long id, @Valid @RequestBody AdminUserRoleRequest request) {
        return adminUserService.setAdmin(adminId(), id, request.getAdmin());
    }

    @DeleteMapping("/users/{id}")
    @Operation(summary = "Eliminar usuario y todos sus datos")
    public ResponseEntity<Void> deleteUser(@PathVariable Long id) {
        adminUserService.deleteUser(adminId(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/users/{id}/passkeys")
    @Operation(summary = "Passkeys de un usuario")
    public List<PasskeyResponse> passkeys(@PathVariable Long id) {
        return adminUserService.listPasskeys(id);
    }

    @DeleteMapping("/users/{id}/passkeys/{passkeyId}")
    @Operation(summary = "Eliminar una passkey de un usuario")
    public ResponseEntity<Void> deletePasskey(@PathVariable Long id, @PathVariable Long passkeyId) {
        adminUserService.deletePasskey(adminId(), id, passkeyId);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/users/{id}/passkeys")
    @Operation(summary = "Eliminar todas las passkeys de un usuario")
    public Map<String, Integer> deleteAllPasskeys(@PathVariable Long id) {
        return Map.of("removed", adminUserService.deleteAllPasskeys(adminId(), id));
    }

    // ==================== Códigos de invitación ====================

    @GetMapping("/registration-codes")
    @Operation(summary = "Listar códigos de invitación")
    public List<RegistrationCodeResponse> codes() {
        return registrationCodeService.list();
    }

    @PostMapping("/registration-codes")
    @Operation(summary = "Generar código de invitación",
            description = "Código de un solo uso para registrarse. El texto completo solo se devuelve en esta respuesta.")
    public ResponseEntity<RegistrationCodeResponse> createCode(@Valid @RequestBody(required = false) RegistrationCodeRequest request) {
        RegistrationCodeRequest body = request != null ? request : new RegistrationCodeRequest();
        User admin = SecurityUtil.getCurrentUser();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(registrationCodeService.create(admin, body.getNote(), body.getValidDays()));
    }

    @DeleteMapping("/registration-codes/{id}")
    @Operation(summary = "Revocar código de invitación")
    public ResponseEntity<Void> revokeCode(@PathVariable Long id) {
        registrationCodeService.revoke(id);
        return ResponseEntity.noContent().build();
    }

    private Long adminId() {
        return SecurityUtil.getCurrentUserId();
    }
}
