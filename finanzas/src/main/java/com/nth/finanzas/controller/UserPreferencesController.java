package com.nth.finanzas.controller;

import com.nth.finanzas.dto.UserPreferencesDTO;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.UserRepository;
import com.nth.finanzas.util.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users/me/preferences")
@RequiredArgsConstructor
@Tag(name = "Preferencias", description = "Preferencias de interfaz del usuario")
@SecurityRequirement(name = "bearerAuth")
public class UserPreferencesController {

    private final UserRepository userRepository;

    @GetMapping
    @Operation(summary = "Obtener preferencias", description = "Tema de la interfaz: LIGHT (predeterminado) o DARK.")
    public ResponseEntity<UserPreferencesDTO> get() {
        User user = currentUser();
        return ResponseEntity.ok(new UserPreferencesDTO(user.getEffectiveTheme().name()));
    }

    @PutMapping
    @Transactional
    @Operation(summary = "Guardar preferencias", description = "Guarda el tema elegido para que se aplique en cualquier dispositivo.")
    public ResponseEntity<UserPreferencesDTO> update(@Valid @RequestBody UserPreferencesDTO request) {
        User user = currentUser();
        user.setThemePreference(User.ThemePreference.valueOf(request.getTheme()));
        userRepository.save(user);
        return ResponseEntity.ok(new UserPreferencesDTO(user.getEffectiveTheme().name()));
    }

    private User currentUser() {
        return userRepository.findById(SecurityUtil.getCurrentUserId())
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));
    }
}
