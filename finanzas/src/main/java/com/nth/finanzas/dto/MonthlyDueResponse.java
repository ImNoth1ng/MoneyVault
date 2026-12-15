package com.nth.finanzas.dto;

import lombok.*;

import java.math.BigDecimal;
import java.util.List;

/** Mensualidades de compras a meses que caen en el corte de un mes para una tarjeta. */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class MonthlyDueResponse {
    private Long creditAccountId;
    private String month; // YYYY-MM
    private BigDecimal totalDue;
    private List<Item> items;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class Item {
        private Long planId;
        private String description;
        private Integer installmentNumber;
        private Integer months;
        private BigDecimal amount;
    }
}
