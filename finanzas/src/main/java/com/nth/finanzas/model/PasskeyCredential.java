package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Passkey (credencial WebAuthn) registrada por un usuario.
 * Solo se guarda la clave pública: la clave privada nunca sale del autenticador del usuario.
 */
@Entity
@Table(name = "passkey_credentials", indexes = {
    @Index(name = "idx_passkey_user", columnList = "user_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PasskeyCredential {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // Id de la credencial en base64url (lo entrega el autenticador)
    @Column(name = "credential_id", nullable = false, unique = true, length = 512)
    private String credentialId;

    // Clave pública en formato COSE, base64url
    @Column(name = "public_key_cose", nullable = false, length = 2048)
    private String publicKeyCose;

    @Column(name = "signature_count", nullable = false)
    private Long signatureCount;

    // Nombre que el usuario le da para reconocerla ("iPhone", "Llave YubiKey"...)
    @Column(nullable = false, length = 60)
    private String name;

    // Transportes separados por coma (internal, hybrid, usb, nfc, ble)
    @Column(length = 120)
    private String transports;

    @Column(name = "backup_eligible")
    private Boolean backupEligible;

    // true = passkey sincronizada (iCloud, Google, gestor de contraseñas)
    @Column(name = "backed_up")
    private Boolean backedUp;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "last_used_at")
    private LocalDateTime lastUsedAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
