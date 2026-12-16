package com.nth.finanzas.config;

import com.nth.finanzas.model.Role;
import com.nth.finanzas.repository.RoleRepository;
import com.nth.finanzas.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Slf4j
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;

    // Usuario que siempre debe ser administrador (se promueve al arrancar si existe). Vacío = ninguno
    @Value("${app.admin.bootstrap-username:}")
    private String bootstrapAdmin;

    @Override
    @Transactional
    public void run(String... args) {
        ensureRoleExists(Role.USER);
        ensureRoleExists(Role.ADMIN);
        promoteBootstrapAdmin();
    }

    private void ensureRoleExists(String roleName) {
        if (roleRepository.findByName(roleName).isEmpty()) {
            roleRepository.save(Role.builder().name(roleName).build());
        }
    }

    private void promoteBootstrapAdmin() {
        if (bootstrapAdmin == null || bootstrapAdmin.isBlank()) return;
        userRepository.findByUsername(bootstrapAdmin.trim()).ifPresent(user -> {
            if (!user.isAdmin()) {
                user.getRoles().add(roleRepository.findByName(Role.ADMIN).orElseThrow());
                userRepository.save(user);
                log.info("Usuario {} promovido a administrador", user.getUsername());
            }
        });
    }
}
