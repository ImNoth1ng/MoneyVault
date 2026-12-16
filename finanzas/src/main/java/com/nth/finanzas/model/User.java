package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.time.LocalDateTime;
import java.util.*;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User implements UserDetails {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false, length = 50)
    private String username;

    @Column(name = "password_hash", nullable = false, length = 255)
    private String password;

    @Column(unique = true, nullable = false, length = 100)
    private String email;

    @Column(nullable = false)
    @Builder.Default
    private Boolean enabled = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    // Preferencia de tema de la interfaz; NULL (nunca eligió) se trata como LIGHT, el predeterminado
    @Enumerated(EnumType.STRING)
    @Column(name = "theme_preference", length = 10)
    private ThemePreference themePreference;

    public enum ThemePreference { DARK, LIGHT }

    public ThemePreference getEffectiveTheme() {
        return themePreference != null ? themePreference : ThemePreference.LIGHT;
    }

    // Nombre para mostrar (editable por el usuario); el username sigue siendo el identificador de acceso
    @Column(name = "display_name", length = 80)
    private String displayName;

    // Identificador opaco y aleatorio del usuario para WebAuthn (no revela el id ni el username)
    @Column(name = "webauthn_user_handle", unique = true, length = 100)
    private String webauthnUserHandle;

    // Se incrementa al cambiar/restablecer la contraseña o bloquear la cuenta: invalida los JWT emitidos antes
    @Column(name = "session_version")
    private Integer sessionVersion;

    // El administrador restableció la contraseña: el usuario debe elegir una nueva al entrar
    @Column(name = "must_change_password")
    private Boolean mustChangePassword;

    @Column(name = "last_login_at")
    private LocalDateTime lastLoginAt;

    public int getEffectiveSessionVersion() {
        return sessionVersion != null ? sessionVersion : 0;
    }

    public void bumpSessionVersion() {
        sessionVersion = getEffectiveSessionVersion() + 1;
    }

    public boolean isPasswordChangeRequired() {
        return Boolean.TRUE.equals(mustChangePassword);
    }

    public boolean hasRole(String roleName) {
        return roles != null && roles.stream().anyMatch(r -> roleName.equals(r.getName()));
    }

    public boolean isAdmin() {
        return hasRole(Role.ADMIN);
    }

    public String getEffectiveDisplayName() {
        return displayName != null && !displayName.isBlank() ? displayName : username;
    }

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "user_roles", joinColumns = @JoinColumn(name = "user_id"), inverseJoinColumns = @JoinColumn(name = "role_id"))
    @Builder.Default
    private Set<Role> roles = new HashSet<>();

    @OneToMany(mappedBy = "user", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private Set<Account> accounts = new HashSet<>();

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return roles.stream().map(role -> new SimpleGrantedAuthority(role.getName())).toList();
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    @Override
    public boolean isEnabled() {
        return !Boolean.FALSE.equals(enabled);
    }
}
