package com.nth.finanzas.service;

import com.nth.finanzas.dto.DebtTicketPaymentResponse;
import com.nth.finanzas.dto.DebtTicketRequest;
import com.nth.finanzas.dto.DebtTicketResponse;
import com.nth.finanzas.dto.InstallmentPaymentRequest;
import com.nth.finanzas.dto.TicketItemResponse;
import com.nth.finanzas.dto.TicketPaymentRequest;
import com.nth.finanzas.model.Account;
import com.nth.finanzas.model.DebtTicket;
import com.nth.finanzas.model.DebtTicketPayment;
import com.nth.finanzas.model.Debtor;
import com.nth.finanzas.model.TicketItem;
import com.nth.finanzas.model.Transaction;
import com.nth.finanzas.model.TransactionType;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.AccountRepository;
import com.nth.finanzas.repository.DebtTicketPaymentRepository;
import com.nth.finanzas.repository.DebtTicketRepository;
import com.nth.finanzas.repository.DebtorRepository;
import com.nth.finanzas.repository.TransactionRepository;
import com.nth.finanzas.repository.UserRepository;
import com.nth.finanzas.util.BalanceUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DebtTicketService {

    private final DebtTicketRepository debtTicketRepository;
    private final DebtorRepository debtorRepository;
    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final DebtTicketPaymentRepository paymentRepository;

    @Transactional
    public DebtTicketResponse createDebtTicket(Long userId, DebtTicketRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("Usuario no encontrado"));

        Debtor debtor = resolveDebtor(user, request);

        BigDecimal totalAmount = request.getItems().stream()
                .map(item -> item.getAmount() != null ? item.getAmount() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        DebtTicket ticket = DebtTicket.builder()
                .debtor(debtor)
                .user(user)
                .description(request.getDescription())
                .totalAmount(totalAmount)
                .ticketType(parseTicketType(request.getTicketType()))
                .isPaid(false)
                .build();

        DebtTicket savedTicket = debtTicketRepository.save(ticket);

        for (var itemRequest : request.getItems()) {
            TicketItem item = TicketItem.builder()
                    .debtTicket(savedTicket)
                    .concept(itemRequest.getConcept())
                    .amount(itemRequest.getAmount())
                    .transactionId(itemRequest.getTransactionId())
                    .build();
            savedTicket.getItems().add(item);
        }

        debtTicketRepository.save(savedTicket);
        return mapToResponse(savedTicket);
    }

    @Transactional
    public DebtTicketResponse updateDebtTicket(Long userId, Long ticketId, DebtTicketRequest request) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));

        if (request.getDebtorId() != null || hasText(request.getNewDebtorName())) {
            ticket.setDebtor(resolveDebtor(ticket.getUser(), request));
        }

        if (request.getDescription() != null) {
            ticket.setDescription(request.getDescription());
        }

        if (request.getTicketType() != null) {
            DebtTicket.TicketType newType = parseTicketType(request.getTicketType());
            if (newType != ticket.getTicketType() && !ticket.getPayments().isEmpty()) {
                throw new IllegalArgumentException("No puedes cambiar el tipo de un ticket que ya tiene abonos registrados.");
            }
            ticket.setTicketType(newType);
        }

        if (request.getItems() != null && !request.getItems().isEmpty()) {
            BigDecimal totalAmount = request.getItems().stream()
                    .map(i -> i.getAmount() != null ? i.getAmount() : BigDecimal.ZERO)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            if (totalAmount.compareTo(ticket.getPaidAmount()) < 0) {
                throw new IllegalArgumentException("El total del ticket no puede ser menor a lo ya abonado ("
                        + ticket.getPaidAmount().setScale(2, java.math.RoundingMode.HALF_UP) + ").");
            }

            ticket.getItems().clear();
            for (var itemReq : request.getItems()) {
                TicketItem item = TicketItem.builder()
                        .debtTicket(ticket)
                        .concept(itemReq.getConcept())
                        .amount(itemReq.getAmount())
                        .transactionId(itemReq.getTransactionId())
                        .build();
                ticket.getItems().add(item);
            }
            ticket.setTotalAmount(totalAmount);
            if (ticket.isInstallment()) {
                refreshInstallmentPaidStatus(ticket);
            }
        }

        DebtTicket updatedTicket = debtTicketRepository.save(ticket);
        return mapToResponse(updatedTicket);
    }

    @Transactional(readOnly = true)
    public List<DebtTicketResponse> getTicketsByUserId(Long userId) {
        return debtTicketRepository.findByUserId(userId)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<DebtTicketResponse> getTicketsByDebtorId(Long userId, Long debtorId) {
        debtorRepository.findByIdAndUserId(debtorId, userId)
                .orElseThrow(() -> new RuntimeException("Deudor no encontrado o no autorizado"));

        return debtTicketRepository.findByDebtorIdAndUserId(debtorId, userId)
                .stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public DebtTicketResponse getTicketById(Long userId, Long ticketId) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));
        return mapToResponse(ticket);
    }

    @Transactional
    public DebtTicketResponse markTicketAsPaid(Long userId, Long ticketId) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));
        boolean currentPaid = Boolean.TRUE.equals(ticket.getIsPaid());
        ticket.setIsPaid(!currentPaid);
        DebtTicket updatedTicket = debtTicketRepository.save(ticket);
        return mapToResponse(updatedTicket);
    }

    @Transactional
    public DebtTicketResponse payDebtTicket(Long userId, Long ticketId, TicketPaymentRequest request) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));

        if (ticket.isInstallment()) {
            throw new IllegalArgumentException("Este ticket es a abonos: registra cada pago como un abono.");
        }

        Account account = accountRepository.findByIdAndUserId(request.getAccountId(), userId)
                .orElseThrow(() -> new RuntimeException("Cuenta de destino no encontrada o no pertenece al usuario"));

        BigDecimal totalTicket = ticket.getTotalAmount() != null ? ticket.getTotalAmount() : BigDecimal.ZERO;
        BigDecimal received = request.getAmountReceived() != null ? request.getAmountReceived() : totalTicket;
        BigDecimal surplus = received.subtract(totalTicket);

        // 1. Marcar ticket como pagado
        ticket.setIsPaid(true);
        DebtTicket savedTicket = debtTicketRepository.save(ticket);

        // 2. Sumar monto recibido a la cuenta elegida
        BalanceUtil.applyIncome(account, received);
        accountRepository.save(account);

        // 3. Generar descripción detallada con excedente si existe
        StringBuilder desc = new StringBuilder("Pago ticket #" + ticket.getId());
        if (ticket.getDescription() != null && !ticket.getDescription().isBlank()) {
            desc.append(" (").append(ticket.getDescription()).append(")");
        }
        if (surplus.compareTo(BigDecimal.ZERO) > 0) {
            desc.append(" [Incluye excedente de +$").append(surplus).append("]");
        } else if (surplus.compareTo(BigDecimal.ZERO) < 0) {
            desc.append(" [Abono/Diferencia de -$").append(surplus.abs()).append("]");
        }
        if (request.getNotes() != null && !request.getNotes().isBlank()) {
            desc.append(" - ").append(request.getNotes().trim());
        }

        // 4. Crear movimiento de Ingreso automáticamente
        Transaction transaction = Transaction.builder()
                .user(ticket.getUser())
                .account(account)
                .amount(received)
                .type(TransactionType.INCOME)
                .category("Pago de Ticket")
                .description(truncate(desc.toString(), 500))
                .senderOrRecipient(ticket.getDebtor() != null ? ticket.getDebtor().getName() : "Deudor")
                .debtTicketId(ticket.getId())
                .transactionDate(request.getPaymentDate() != null ? request.getPaymentDate() : LocalDateTime.now())
                .build();
        transactionRepository.save(transaction);

        return mapToResponse(savedTicket);
    }

    /**
     * Registra un abono parcial a un ticket INSTALLMENT: suma el monto a la cuenta elegida,
     * crea el movimiento de ingreso y marca el ticket como pagado cuando ya no queda nada por cobrar.
     */
    @Transactional
    public DebtTicketResponse addInstallmentPayment(Long userId, Long ticketId, InstallmentPaymentRequest request) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));

        if (!ticket.isInstallment()) {
            throw new IllegalArgumentException("Solo los tickets a abonos admiten pagos parciales.");
        }

        BigDecimal amount = request.getAmount();
        validateInstallmentAmount(ticket, amount);

        Account account = accountRepository.findByIdAndUserId(request.getAccountId(), userId)
                .orElseThrow(() -> new RuntimeException("Cuenta de destino no encontrada o no pertenece al usuario"));
        if (account.getType() == Account.AccountType.REWARDS) {
            throw new IllegalArgumentException("Un abono en dinero no puede recibirse en una tarjeta de recompensas.");
        }

        LocalDateTime paymentDate = request.getPaymentDate() != null ? request.getPaymentDate() : LocalDateTime.now();
        String notes = hasText(request.getNotes()) ? request.getNotes().trim() : null;

        BalanceUtil.applyIncome(account, amount);
        accountRepository.save(account);

        int paymentNumber = ticket.getPayments().size() + 1;
        StringBuilder desc = new StringBuilder("Abono #").append(paymentNumber).append(" ticket #").append(ticket.getId());
        if (hasText(ticket.getDescription())) {
            desc.append(" (").append(ticket.getDescription()).append(")");
        }
        if (notes != null) {
            desc.append(" - ").append(notes);
        }

        Transaction transaction = transactionRepository.save(Transaction.builder()
                .user(ticket.getUser())
                .account(account)
                .amount(amount)
                .type(TransactionType.INCOME)
                .category("Abono de Ticket")
                .description(truncate(desc.toString(), 500))
                .senderOrRecipient(ticket.getDebtor() != null ? ticket.getDebtor().getName() : "Deudor")
                .debtTicketId(ticket.getId())
                .transactionDate(paymentDate)
                .build());

        DebtTicketPayment payment = DebtTicketPayment.builder()
                .debtTicket(ticket)
                .user(ticket.getUser())
                .account(account)
                .accountName(account.getName())
                .amount(amount)
                .paymentDate(paymentDate)
                .notes(notes)
                .transactionId(transaction.getId())
                .build();
        ticket.getPayments().add(payment);
        refreshInstallmentPaidStatus(ticket);

        return mapToResponse(debtTicketRepository.save(ticket));
    }

    @Transactional(readOnly = true)
    public List<DebtTicketPaymentResponse> getInstallmentPayments(Long userId, Long ticketId) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));
        return ticket.getPayments().stream().map(this::mapPayment).collect(Collectors.toList());
    }

    /**
     * Elimina un abono: revierte el saldo de la cuenta, borra su movimiento de ingreso
     * y vuelve a dejar el ticket pendiente si aún queda por cobrar.
     */
    @Transactional
    public DebtTicketResponse deleteInstallmentPayment(Long userId, Long ticketId, Long paymentId) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));
        DebtTicketPayment payment = ticket.getPayments().stream()
                .filter(p -> p.getId().equals(paymentId))
                .findFirst()
                .orElseThrow(() -> new RuntimeException("Abono no encontrado"));

        if (payment.getTransactionId() != null) {
            transactionRepository.findByIdAndUserId(payment.getTransactionId(), userId).ifPresent(tx -> {
                Account account = tx.getAccount();
                BalanceUtil.revertIncome(account, tx.getAmount());
                accountRepository.save(account);
                transactionRepository.delete(tx);
            });
        } else if (payment.getAccount() != null) {
            BalanceUtil.revertIncome(payment.getAccount(), payment.getAmount());
            accountRepository.save(payment.getAccount());
        }

        ticket.getPayments().remove(payment);
        refreshInstallmentPaidStatus(ticket);
        return mapToResponse(debtTicketRepository.save(ticket));
    }

    /**
     * Llamado por TransactionService cuando se elimina directamente el movimiento de un abono:
     * borra el registro del abono (el saldo ya lo revirtió TransactionService).
     */
    @Transactional
    public void onInstallmentTransactionDeleted(Long transactionId) {
        paymentRepository.findByTransactionId(transactionId).ifPresent(payment -> {
            DebtTicket ticket = payment.getDebtTicket();
            ticket.getPayments().remove(payment);
            refreshInstallmentPaidStatus(ticket);
            debtTicketRepository.save(ticket);
        });
    }

    /**
     * Llamado por TransactionService cuando se edita el movimiento de un abono: sincroniza monto, cuenta y fecha.
     */
    @Transactional
    public void onInstallmentTransactionUpdated(Transaction transaction) {
        paymentRepository.findByTransactionId(transaction.getId()).ifPresent(payment -> {
            if (transaction.getType() != TransactionType.INCOME) {
                throw new IllegalArgumentException("Este movimiento es un abono de ticket: solo puede ser un ingreso. Elimina el abono desde Deudores si ya no aplica.");
            }
            DebtTicket ticket = payment.getDebtTicket();
            BigDecimal paidWithoutThis = ticket.getPaidAmount().subtract(payment.getAmount());
            BigDecimal total = ticket.getTotalAmount() != null ? ticket.getTotalAmount() : BigDecimal.ZERO;
            if (paidWithoutThis.add(transaction.getAmount()).compareTo(total) > 0) {
                throw new IllegalArgumentException("El abono excede lo que falta por cobrar del ticket.");
            }
            payment.setAmount(transaction.getAmount());
            payment.setAccount(transaction.getAccount());
            payment.setAccountName(transaction.getAccount().getName());
            payment.setPaymentDate(transaction.getTransactionDate());
            refreshInstallmentPaidStatus(ticket);
            debtTicketRepository.save(ticket);
        });
    }

    @Transactional
    public void deleteTicket(Long userId, Long ticketId) {
        DebtTicket ticket = debtTicketRepository.findByIdAndUserId(ticketId, userId)
                .orElseThrow(() -> new RuntimeException("Ticket no encontrado o no autorizado"));
        debtTicketRepository.delete(ticket);
    }

    /** Lógica pura de validación de un abono, separada para pruebas unitarias. */
    static void validateInstallmentAmount(DebtTicket ticket, BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("El abono debe ser mayor a 0.");
        }
        BigDecimal remaining = ticket.getRemainingAmount();
        if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Este ticket ya está liquidado.");
        }
        if (amount.compareTo(remaining) > 0) {
            throw new IllegalArgumentException("El abono (" + amount.setScale(2, java.math.RoundingMode.HALF_UP)
                    + ") excede lo que falta por cobrar (" + remaining.setScale(2, java.math.RoundingMode.HALF_UP) + ").");
        }
    }

    /** Un ticket a abonos queda pagado exactamente cuando ya no falta nada por cobrar. */
    static void refreshInstallmentPaidStatus(DebtTicket ticket) {
        boolean hasTotal = ticket.getTotalAmount() != null && ticket.getTotalAmount().compareTo(BigDecimal.ZERO) > 0;
        ticket.setIsPaid(hasTotal && ticket.getRemainingAmount().compareTo(BigDecimal.ZERO) == 0);
    }

    private Debtor resolveDebtor(User user, DebtTicketRequest request) {
        if (request.getDebtorId() != null) {
            return debtorRepository.findByIdAndUserId(request.getDebtorId(), user.getId())
                    .orElseThrow(() -> new RuntimeException("Deudor no encontrado o no autorizado"));
        }
        if (hasText(request.getNewDebtorName())) {
            String name = request.getNewDebtorName().trim();
            if (name.length() < 2) {
                throw new IllegalArgumentException("El nombre del deudor debe tener al menos 2 caracteres.");
            }
            return debtorRepository.save(Debtor.builder()
                    .user(user)
                    .name(name)
                    .contactInfo(hasText(request.getNewDebtorContact()) ? request.getNewDebtorContact().trim() : null)
                    .build());
        }
        throw new IllegalArgumentException("Selecciona un deudor o escribe el nombre de un deudor nuevo.");
    }

    private static DebtTicket.TicketType parseTicketType(String value) {
        if (value == null || value.isBlank()) return DebtTicket.TicketType.STANDARD;
        return DebtTicket.TicketType.valueOf(value.trim().toUpperCase());
    }

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    private static String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }

    private DebtTicketPaymentResponse mapPayment(DebtTicketPayment p) {
        return DebtTicketPaymentResponse.builder()
                .id(p.getId())
                .ticketId(p.getDebtTicket().getId())
                .accountId(p.getAccount() != null ? p.getAccount().getId() : null)
                .accountName(p.getAccount() != null ? p.getAccount().getName() : p.getAccountName())
                .amount(p.getAmount())
                .paymentDate(p.getPaymentDate())
                .notes(p.getNotes())
                .transactionId(p.getTransactionId())
                .build();
    }

    private DebtTicketResponse mapToResponse(DebtTicket ticket) {
        List<TicketItemResponse> items = ticket.getItems().stream()
                .map(item -> TicketItemResponse.builder()
                        .id(item.getId())
                        .concept(item.getConcept())
                        .amount(item.getAmount())
                        .transactionId(item.getTransactionId())
                        .build())
                .collect(Collectors.toList());

        boolean installment = ticket.isInstallment();
        return DebtTicketResponse.builder()
                .id(ticket.getId())
                .debtorId(ticket.getDebtor().getId())
                .debtorName(ticket.getDebtor().getName())
                .description(ticket.getDescription())
                .issueDate(ticket.getIssueDate())
                .totalAmount(ticket.getTotalAmount())
                .isPaid(ticket.getIsPaid())
                .items(items)
                .ticketType(installment ? DebtTicket.TicketType.INSTALLMENT.name() : DebtTicket.TicketType.STANDARD.name())
                .paidAmount(installment ? ticket.getPaidAmount() : null)
                .remainingAmount(installment ? ticket.getRemainingAmount() : null)
                .payments(installment ? ticket.getPayments().stream().map(this::mapPayment).collect(Collectors.toList()) : List.of())
                .build();
    }
}
