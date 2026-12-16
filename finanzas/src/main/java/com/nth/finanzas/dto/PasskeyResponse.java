package com.nth.finanzas.dto;

import lombok.*;

import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PasskeyResponse {
    private Long id;
    private String name;
    private LocalDateTime createdAt;
    private LocalDateTime lastUsedAt;
    // Sincronizada en la nube del proveedor (iCloud, Google, gestor de contraseñas)
    private boolean synced;
    private List<String> transports;
}
