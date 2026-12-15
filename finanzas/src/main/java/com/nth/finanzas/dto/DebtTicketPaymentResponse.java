package com.nth.finanzas.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DebtTicketPaymentResponse {
    private Long id;
    private Long ticketId;
    private Long accountId;
    private String accountName;
    private BigDecimal amount;
    private LocalDateTime paymentDate;
    private String notes;
    private Long transactionId;
}
