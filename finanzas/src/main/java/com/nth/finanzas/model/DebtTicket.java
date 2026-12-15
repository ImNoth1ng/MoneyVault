package com.nth.finanzas.model;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(name = "debt_tickets", indexes = {
    @Index(name = "idx_issue_paid", columnList = "issue_date, is_paid")
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DebtTicket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "debtor_id", nullable = false)
    private Debtor debtor;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(length = 255)
    private String description;

    @Column(name = "issue_date", nullable = false)
    private LocalDateTime issueDate;

    @Column(nullable = false, precision = 19, scale = 4)
    private BigDecimal totalAmount;

    @Column(name = "is_paid", nullable = false)
    @Builder.Default
    private Boolean isPaid = false;

    // STANDARD: se cobra de una sola vez. INSTALLMENT: se cobra en abonos y no cuenta en el dinero libre.
    @Enumerated(EnumType.STRING)
    @Column(name = "ticket_type", length = 20)
    @Builder.Default
    private TicketType ticketType = TicketType.STANDARD;

    @OneToMany(mappedBy = "debtTicket", cascade = CascadeType.ALL, orphanRemoval = true)
    @Builder.Default
    private Set<TicketItem> items = new HashSet<>();

    @OneToMany(mappedBy = "debtTicket", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("paymentDate DESC")
    @Builder.Default
    private List<DebtTicketPayment> payments = new ArrayList<>();

    /** Filas antiguas tienen ticket_type NULL: se tratan como STANDARD. */
    public boolean isInstallment() {
        return ticketType == TicketType.INSTALLMENT;
    }

    /** Suma de los abonos recibidos. */
    public BigDecimal getPaidAmount() {
        return payments.stream()
                .map(p -> p.getAmount() != null ? p.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Lo que falta por cobrar (nunca negativo). */
    public BigDecimal getRemainingAmount() {
        BigDecimal total = totalAmount != null ? totalAmount : BigDecimal.ZERO;
        return total.subtract(getPaidAmount()).max(BigDecimal.ZERO);
    }

    @PrePersist
    protected void onCreate() {
        if (issueDate == null) {
            issueDate = LocalDateTime.now();
        }
        if (ticketType == null) {
            ticketType = TicketType.STANDARD;
        }
    }

    public enum TicketType {
        STANDARD, INSTALLMENT
    }
}
