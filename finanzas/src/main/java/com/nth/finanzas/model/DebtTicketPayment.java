package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Abono parcial recibido para un ticket "a pagos" (INSTALLMENT).
 * Cada abono genera un movimiento de ingreso (transactionId) en la cuenta donde se recibió.
 */
@Entity
@Table(name = "debt_ticket_payments", indexes = {
    @Index(name = "idx_payment_ticket", columnList = "debt_ticket_id"),
    @Index(name = "idx_payment_transaction", columnList = "transaction_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DebtTicketPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "debt_ticket_id", nullable = false)
    private DebtTicket debtTicket;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // Cuenta donde se recibió el abono. Si la cuenta se elimina, el abono conserva su nombre.
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    @Column(name = "account_name", length = 100)
    private String accountName;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal amount;

    @Column(name = "payment_date", nullable = false)
    private LocalDateTime paymentDate;

    @Column(length = 255)
    private String notes;

    @Column(name = "transaction_id")
    private Long transactionId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (paymentDate == null) paymentDate = LocalDateTime.now();
    }
}
