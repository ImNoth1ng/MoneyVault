package com.nth.finanzas.dto;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminUserRoleRequest {
    @NotNull(message = "Indica si el usuario es administrador")
    private Boolean admin;
}
