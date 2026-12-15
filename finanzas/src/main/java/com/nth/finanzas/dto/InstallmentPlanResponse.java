package com.nth.finanzas.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InstallmentPlanResponse {
    private Long id;
    private Long creditAccountId;
    private String creditAccountName;
    private String description;
    private BigDecimal principal;
    private Integer months;
    private BigDecimal interestRate;
    private Boolean interestFree;
    private BigDecimal monthlyPayment;
    private BigDecimal totalAmount;
    private BigDecimal totalInterest;
    private LocalDateTime purchaseDate;
    private Long transactionId;
    private Boolean active;
    private LocalDateTime settledAt;

    private Integer installmentsBilled;
    private BigDecimal billedAmount;
    private BigDecimal remainingAmount;
    private LocalDate nextCutOffDate;
    private BigDecimal nextInstallmentAmount;
    private List<ScheduleItem> schedule;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ScheduleItem {
        private Integer number;
        private LocalDate cutOffDate;
        private BigDecimal amount;
        private Boolean billed;
    }
}
