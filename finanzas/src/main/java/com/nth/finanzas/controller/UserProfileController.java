package com.nth.finanzas.controller;

import com.nth.finanzas.dto.*;
import com.nth.finanzas.model.User;
import com.nth.finanzas.service.PasskeyService;
import com.nth.finanzas.service.RateLimiterService;
import com.nth.finanzas.service.UserAccountService;
import com.nth.finanzas.util.ClientIpUtil;
import com.nth.finanzas.util.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users/me")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Perfil", description = "Perfil del usuario, passkeys y eliminación de la cuenta")
@SecurityRequirement(name = "bearerAuth")
public class UserProfileController {

    private final UserAccountService userAccountService;
    private final PasskeyService passkeyService;
    private final RateLimiterService rateLimiterService;
    private final HttpServletRequest httpRequest;

    @GetMapping
    @Operation(summary = "Mi perfil")
    public ResponseEntity<UserProfileResponse> me() {
        return ResponseEntity.ok(userAccountService.profile(SecurityUtil.getCurrentUserId()));
    }

    @PutMapping
    @Operation(summary = "Actualizar mi nombre", description = "Cambia el nombre para mostrar. Vacío = usar el username.")
    public ResponseEntity<UserProfileResponse> update(@Valid @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(userAccountService.updateDisplayName(SecurityUtil.getCurrentUserId(), request.getDisplayName()));
    }

    @DeleteMapping
    @Operation(summary = "Eliminar mi cuenta",
            description = "Borra la cuenta y todos sus datos. Requiere la contraseña actual y escribir el username.")
    public ResponseEntity<?> deleteMe(@Valid @RequestBody DeleteAccountRequest request) {
        ResponseEntity<String> blocked = checkPassword(request.getCurrentPassword());
        if (blocked != null) return blocked;
        User user = userAccountService.find(SecurityUtil.getCurrentUserId());
        if (!user.getUsername().equals(request.getConfirmUsername().trim())) {
            return ResponseEntity.badRequest().body("El nombre de usuario no coincide.");
        }
        userAccountService.deleteOwnAccount(user.getId());
        return ResponseEntity.noContent().build();
    }

    // ==================== Passkeys ====================

    @GetMapping("/passkeys")
    @Operation(summary = "Mis passkeys")
    public ResponseEntity<List<PasskeyResponse>> passkeys() {
        return ResponseEntity.ok(passkeyService.list(SecurityUtil.getCurrentUserId()));
    }

    @PostMapping("/passkeys/registration/options")
    @Operation(summary = "Iniciar el registro de una passkey",
            description = "Confirma la contraseña actual y devuelve las opciones para navigator.credentials.create().")
    public ResponseEntity<?> registrationOptions(@Valid @RequestBody PasskeyRegistrationRequest request) {
        ResponseEntity<String> blocked = checkPassword(request.getCurrentPassword());
        if (blocked != null) return blocked;
        return ResponseEntity.ok(passkeyService.startRegistration(SecurityUtil.getCurrentUserId(), httpRequest.getHeader("Origin")));
    }

    @PostMapping("/passkeys/registration/verify")
    @Operation(summary = "Guardar la passkey creada por el navegador")
    public ResponseEntity<PasskeyResponse> registrationVerify(@Valid @RequestBody PasskeyVerifyRequest request) {
        PasskeyResponse saved = passkeyService.finishRegistration(SecurityUtil.getCurrentUserId(),
                httpRequest.getHeader("Origin"), request.getRequestId(), request.getName(), request.getCredential());
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }

    @PatchMapping("/passkeys/{id}")
    @Operation(summary = "Renombrar passkey")
    public ResponseEntity<PasskeyResponse> rename(@PathVariable Long id, @Valid @RequestBody PasskeyRenameRequest request) {
        return ResponseEntity.ok(passkeyService.rename(SecurityUtil.getCurrentUserId(), id, request.getName()));
    }

    @DeleteMapping("/passkeys/{id}")
    @Operation(summary = "Eliminar passkey")
    public ResponseEntity<Void> deletePasskey(@PathVariable Long id) {
        passkeyService.delete(SecurityUtil.getCurrentUserId(), id);
        return ResponseEntity.noContent().build();
    }

    /** Verifica la contraseña actual con el limitador de intentos. Devuelve la respuesta de error o null si es correcta. */
    private ResponseEntity<String> checkPassword(String password) {
        String key = "pwd:" + ClientIpUtil.clientIp(httpRequest);
        if (rateLimiterService.isBlocked(key)) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS).body("Demasiados intentos fallidos. Por favor intenta de nuevo en "
                    + rateLimiterService.getRemainingBlockMinutes(key) + " minutos.");
        }
        User user = userAccountService.find(SecurityUtil.getCurrentUserId());
        if (!userAccountService.passwordMatches(user, password)) {
            rateLimiterService.recordFailedAttempt(key);
            return ResponseEntity.badRequest().body("La contraseña actual es incorrecta");
        }
        rateLimiterService.resetAttempts(key);
        return null;
    }
}
