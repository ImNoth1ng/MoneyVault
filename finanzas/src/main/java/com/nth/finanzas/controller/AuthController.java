package com.nth.finanzas.controller;

import com.nth.finanzas.dto.AuthRequest;
import com.nth.finanzas.dto.AuthResponse;
import com.nth.finanzas.dto.ChangePasswordRequest;
import com.nth.finanzas.dto.PasskeyVerifyRequest;
import com.nth.finanzas.dto.RegisterRequest;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.UserRepository;
import com.nth.finanzas.service.PasskeyService;
import com.nth.finanzas.service.SessionService;
import com.nth.finanzas.service.UserAccountService;
import com.nth.finanzas.util.ClientIpUtil;
import com.nth.finanzas.service.RateLimiterService;
import com.nth.finanzas.util.SecurityUtil;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import lombok.extern.slf4j.Slf4j;
import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.tags.Tag;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Autenticación", description = "Registro y acceso al sistema mediante JWT")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final UserRepository userRepository;
    private final UserAccountService userAccountService;
    private final SessionService sessionService;
    private final PasskeyService passkeyService;
    private final PasswordEncoder passwordEncoder;
    private final RateLimiterService rateLimiterService;
    private final HttpServletRequest httpRequest;

    private String getClientIp() {
        return ClientIpUtil.clientIp(httpRequest);
    }

    @GetMapping("/registration-status")
    @Operation(summary = "Estado del registro",
            description = "Indica si registrarse requiere código de invitación (siempre, salvo cuando aún no hay usuarios).")
    public ResponseEntity<Map<String, Boolean>> registrationStatus() {
        return ResponseEntity.ok(Map.of("invitationRequired", userAccountService.isInvitationRequired()));
    }

    @PostMapping("/register")
    @Operation(
            summary = "Registrar usuario",
            description = "Crea una cuenta con el rol ROLE_USER. Requiere un código de invitación vigente generado por un administrador.")
    @ApiResponses({
            @ApiResponse(responseCode = "201", description = "Usuario registrado con éxito"),
            @ApiResponse(responseCode = "400", description = "Los datos enviados no son válidos o el usuario ya existe"),
            @ApiResponse(responseCode = "429", description = "Demasiados intentos de registro")
    })
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        String registerRateKey = "reg:" + getClientIp();
        if (rateLimiterService.isBlocked(registerRateKey)) {
            long remaining = rateLimiterService.getRemainingBlockMinutes(registerRateKey);
            log.warn("Registro bloqueado para IP={} por exceso de intentos", getClientIp());
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body("Demasiados intentos. Por favor intenta de nuevo en " + remaining + " minutos.");
        }

        log.info("Intento de registro para username={}", request.getUsername());

        // Validar que contraseña coincida
        if (!request.getPassword().equals(request.getPasswordConfirm())) {
            log.warn("Registro rechazado por contraseñas distintas para username={}", request.getUsername());
            return ResponseEntity.badRequest().body("Las contraseñas no coinciden");
        }

        // Contabilizar cada intento para evitar spam de cuentas o adivinar códigos desde la misma IP
        rateLimiterService.recordFailedAttempt(registerRateKey);

        try {
            User user = userAccountService.register(request);
            log.info("Usuario registrado correctamente username={} id={}", user.getUsername(), user.getId());
        } catch (IllegalArgumentException e) {
            log.warn("Registro rechazado para username={}: {}", request.getUsername(), e.getMessage());
            return ResponseEntity.badRequest().body(e.getMessage());
        }

        return ResponseEntity.status(HttpStatus.CREATED).body("Usuario registrado con éxito");
    }

    @PostMapping("/login")
    @Operation(
            summary = "Iniciar sesión",
            description = "Autentica al usuario y devuelve un token JWT junto con sus datos básicos.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Autenticación exitosa"),
            @ApiResponse(responseCode = "401", description = "Usuario o contraseña incorrectos"),
            @ApiResponse(responseCode = "429", description = "Demasiados intentos fallidos")
    })
    public ResponseEntity<?> login(@Valid @RequestBody AuthRequest request) {
        String clientIp = getClientIp();
        String userKey = "user:" + request.getUsername().trim().toLowerCase();

        if (rateLimiterService.isBlocked(clientIp) || rateLimiterService.isBlocked(userKey)) {
            long remaining = Math.max(
                    rateLimiterService.getRemainingBlockMinutes(clientIp),
                    rateLimiterService.getRemainingBlockMinutes(userKey)
            );
            log.warn("Login bloqueado para IP={} username={} por exceso de intentos fallidos", clientIp, request.getUsername());
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body("Demasiados intentos fallidos. Por favor intenta de nuevo en " + remaining + " minutos.");
        }

        log.info("Intento de login para username={}", request.getUsername());
        try {
            authenticationManager.authenticate(
                    new UsernamePasswordAuthenticationToken(request.getUsername(), request.getPassword())
            );
        } catch (Exception e) {
            rateLimiterService.recordFailedAttempt(clientIp);
            rateLimiterService.recordFailedAttempt(userKey);
            log.warn("Login fallido para username={}: {}", request.getUsername(), e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Usuario o contraseña incorrectos");
        }

        rateLimiterService.resetAttempts(clientIp);
        rateLimiterService.resetAttempts(userKey);

        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        AuthResponse response = sessionService.issue(user);

        log.info("Login exitoso para username={} id={}", user.getUsername(), user.getId());

        return ResponseEntity.ok(response);
    }

    @PostMapping("/change-password")
    @Operation(
            summary = "Cambiar contraseña",
            description = "Cambia la contraseña del usuario autenticado previa verificación de la contraseña actual.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Contraseña actualizada; devuelve un token nuevo (las demás sesiones se cierran)"),
            @ApiResponse(responseCode = "400", description = "La contraseña actual es incorrecta o los datos son inválidos"),
            @ApiResponse(responseCode = "401", description = "Usuario no autenticado"),
            @ApiResponse(responseCode = "429", description = "Demasiados intentos fallidos")
    })
    public ResponseEntity<?> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        String clientIp = getClientIp();
        if (rateLimiterService.isBlocked(clientIp)) {
            long remaining = rateLimiterService.getRemainingBlockMinutes(clientIp);
            log.warn("Cambio de contraseña bloqueado para IP={} por exceso de intentos fallidos", clientIp);
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body("Demasiados intentos fallidos. Por favor intenta de nuevo en " + remaining + " minutos.");
        }

        Long userId;
        try {
            userId = SecurityUtil.getCurrentUserId();
        } catch (Exception e) {
            log.warn("Intento de cambio de contraseña sin autenticación válida");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Usuario no autenticado");
        }

        log.info("Intento de cambio de contraseña para userId={}", userId);

        if (!request.getNewPassword().equals(request.getNewPasswordConfirm())) {
            log.warn("Cambio de contraseña rechazado para userId={}: las nuevas contraseñas no coinciden", userId);
            return ResponseEntity.badRequest().body("Las nuevas contraseñas no coinciden");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
            rateLimiterService.recordFailedAttempt(clientIp);
            log.warn("Cambio de contraseña rechazado para userId={}: contraseña actual incorrecta", userId);
            return ResponseEntity.badRequest().body("La contraseña actual es incorrecta");
        }
        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            return ResponseEntity.badRequest().body("La nueva contraseña debe ser distinta de la actual");
        }

        // Cierra las demás sesiones; esta sigue con el token nuevo que se devuelve
        User updated = userAccountService.changePassword(userId, request.getNewPassword());
        rateLimiterService.resetAttempts(clientIp);

        log.info("Contraseña actualizada exitosamente para userId={}", userId);
        return ResponseEntity.ok(sessionService.build(updated));
    }

    @PostMapping("/passkey/options")
    @Operation(summary = "Opciones para entrar con passkey",
            description = "Inicia la ceremonia WebAuthn sin usuario: el navegador ofrece las passkeys guardadas para este dominio.")
    public ResponseEntity<?> passkeyLoginOptions() {
        String clientIp = getClientIp();
        if (rateLimiterService.isBlocked(clientIp)) {
            return tooManyAttempts(clientIp);
        }
        return ResponseEntity.ok(passkeyService.startAuthentication(httpRequest.getHeader("Origin")));
    }

    @PostMapping("/passkey/verify")
    @Operation(summary = "Entrar con passkey", description = "Verifica la firma de la passkey y devuelve el JWT.")
    @ApiResponses({
            @ApiResponse(responseCode = "200", description = "Autenticación exitosa"),
            @ApiResponse(responseCode = "401", description = "Passkey no reconocida o cuenta bloqueada"),
            @ApiResponse(responseCode = "429", description = "Demasiados intentos fallidos")
    })
    public ResponseEntity<?> passkeyLogin(@Valid @RequestBody PasskeyVerifyRequest request) {
        String clientIp = getClientIp();
        if (rateLimiterService.isBlocked(clientIp)) {
            return tooManyAttempts(clientIp);
        }
        User user;
        try {
            user = passkeyService.finishAuthentication(httpRequest.getHeader("Origin"), request.getRequestId(), request.getCredential());
        } catch (BadCredentialsException e) {
            rateLimiterService.recordFailedAttempt(clientIp);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(e.getMessage());
        }
        rateLimiterService.resetAttempts(clientIp);
        log.info("Login con passkey exitoso para username={} id={}", user.getUsername(), user.getId());
        return ResponseEntity.ok(sessionService.issue(user));
    }

    private ResponseEntity<String> tooManyAttempts(String key) {
        long remaining = rateLimiterService.getRemainingBlockMinutes(key);
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .body("Demasiados intentos fallidos. Por favor intenta de nuevo en " + remaining + " minutos.");
    }
}
