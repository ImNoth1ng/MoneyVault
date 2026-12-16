package com.nth.finanzas.dto;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminUserStatusRequest {
    @NotNull(message = "Indica si la cuenta queda activa")
    private Boolean enabled;
}
