package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Compra a meses (MSI o con intereses) ligada a una tarjeta de crédito.
 * La compra completa se registra como un gasto en la tarjeta (transactionId); el plan
 * calcula cuánto corresponde pagar en cada corte.
 */
@Entity
@Table(name = "installment_plans", indexes = {
    @Index(name = "idx_plan_user", columnList = "user_id"),
    @Index(name = "idx_plan_account", columnList = "credit_account_id")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class InstallmentPlan {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "credit_account_id", nullable = false)
    private Account creditAccount;

    @Column(nullable = false, length = 150)
    private String description;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal principal;

    @Column(nullable = false)
    private Integer months;

    // Tasa anual en porcentaje; 0 = meses sin intereses
    @Column(name = "interest_rate", nullable = false, precision = 9, scale = 4)
    @Builder.Default
    private BigDecimal interestRate = BigDecimal.ZERO;

    @Column(name = "monthly_payment", nullable = false, precision = 19, scale = 4)
    private BigDecimal monthlyPayment;

    @Column(name = "total_amount", nullable = false, precision = 19, scale = 4)
    private BigDecimal totalAmount;

    @Column(name = "purchase_date", nullable = false)
    private LocalDateTime purchaseDate;

    @Column(name = "transaction_id")
    private Long transactionId;

    // false = liquidado anticipadamente: ya no genera mensualidades futuras
    @Column(nullable = false)
    @Builder.Default
    private Boolean active = true;

    @Column(name = "settled_at")
    private LocalDateTime settledAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (purchaseDate == null) purchaseDate = LocalDateTime.now();
    }
}
