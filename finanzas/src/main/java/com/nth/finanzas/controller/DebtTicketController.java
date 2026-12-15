package com.nth.finanzas.controller;

import com.nth.finanzas.dto.DebtTicketRequest;
import com.nth.finanzas.dto.DebtTicketPaymentResponse;
import com.nth.finanzas.dto.DebtTicketResponse;
import com.nth.finanzas.dto.InstallmentPaymentRequest;
import com.nth.finanzas.service.DebtTicketService;
import com.nth.finanzas.util.SecurityUtil;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;

import java.util.List;

@RestController
@RequestMapping("/api/v1/debt-tickets")
@RequiredArgsConstructor
@Tag(name = "Tickets de deuda", description = "Administración de tickets, conceptos e ítems de deuda")
@SecurityRequirement(name = "bearerAuth")
public class DebtTicketController {

    private final DebtTicketService debtTicketService;

    @PostMapping
    @Operation(summary = "Crear ticket de deuda", description = "Registra un nuevo ticket de deuda con uno o más ítems asociados.")
    @ApiResponses({
        @ApiResponse(responseCode = "201", description = "Ticket creado correctamente"),
        @ApiResponse(responseCode = "400", description = "Datos inválidos")
    })
    public ResponseEntity<DebtTicketResponse> createDebtTicket(@Valid @RequestBody DebtTicketRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        DebtTicketResponse response = debtTicketService.createDebtTicket(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Actualizar ticket de deuda", description = "Actualiza la descripción, deudor o ítems de un ticket existente.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Ticket actualizado correctamente"),
        @ApiResponse(responseCode = "400", description = "Datos inválidos"),
        @ApiResponse(responseCode = "404", description = "Ticket no encontrado")
    })
    public ResponseEntity<DebtTicketResponse> updateDebtTicket(
            @PathVariable Long id,
            @Valid @RequestBody DebtTicketRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        DebtTicketResponse response = debtTicketService.updateDebtTicket(userId, id, request);
        return ResponseEntity.ok(response);
    }

    @GetMapping
    @Operation(summary = "Listar mis tickets", description = "Devuelve todos los tickets de deuda del usuario autenticado.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Listado de tickets obtenido correctamente")
    })
    public ResponseEntity<List<DebtTicketResponse>> getAllDebtTickets() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<DebtTicketResponse> tickets = debtTicketService.getTicketsByUserId(userId);
        return ResponseEntity.ok(tickets);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Obtener ticket", description = "Devuelve el detalle de un ticket de deuda por su identificador.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Ticket encontrado"),
        @ApiResponse(responseCode = "404", description = "Ticket no encontrado")
    })
    public ResponseEntity<DebtTicketResponse> getDebtTicket(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        DebtTicketResponse ticket = debtTicketService.getTicketById(userId, id);
        return ResponseEntity.ok(ticket);
    }

    @GetMapping("/debtor/{debtorId}")
    @Operation(summary = "Listar tickets de un deudor", description = "Devuelve todos los tickets asociados a un deudor específico.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Tickets obtenidos correctamente")
    })
    public ResponseEntity<List<DebtTicketResponse>> getTicketsByDebtor(@PathVariable Long debtorId) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<DebtTicketResponse> tickets = debtTicketService.getTicketsByDebtorId(userId, debtorId);
        return ResponseEntity.ok(tickets);
    }

    @PutMapping("/{id}/mark-paid")
    @Operation(summary = "Marcar ticket como pagado (toggle simple)", description = "Marca un ticket de deuda como pagado o desmarcado.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Ticket actualizado"),
        @ApiResponse(responseCode = "404", description = "Ticket no encontrado")
    })
    public ResponseEntity<DebtTicketResponse> markTicketAsPaid(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        DebtTicketResponse response = debtTicketService.markTicketAsPaid(userId, id);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{id}/pay")
    @Operation(summary = "Aceptar pago de ticket con cuenta y excedente", description = "Marca el ticket como pagado, ingresa los fondos a la cuenta seleccionada con opción de registrar excedente y crea el movimiento de ingreso.")
    @ApiResponses({
        @ApiResponse(responseCode = "200", description = "Pago procesado e ingresado a cuenta exitosamente"),
        @ApiResponse(responseCode = "400", description = "Datos de pago inválidos"),
        @ApiResponse(responseCode = "404", description = "Ticket o cuenta no encontrada")
    })
    public ResponseEntity<DebtTicketResponse> payDebtTicket(
            @PathVariable Long id,
            @Valid @RequestBody com.nth.finanzas.dto.TicketPaymentRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        DebtTicketResponse response = debtTicketService.payDebtTicket(userId, id, request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/{id}/payments")
    @Operation(summary = "Registrar abono", description = "Registra un abono parcial a un ticket a pagos (INSTALLMENT): ingresa el monto en la cuenta elegida y crea el movimiento de ingreso. El ticket se marca pagado al liquidarse.")
    @ApiResponses({
        @ApiResponse(responseCode = "201", description = "Abono registrado"),
        @ApiResponse(responseCode = "400", description = "Monto inválido o ticket no es a abonos"),
        @ApiResponse(responseCode = "404", description = "Ticket o cuenta no encontrada")
    })
    public ResponseEntity<DebtTicketResponse> addInstallmentPayment(
            @PathVariable Long id,
            @Valid @RequestBody InstallmentPaymentRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(debtTicketService.addInstallmentPayment(userId, id, request));
    }

    @GetMapping("/{id}/payments")
    @Operation(summary = "Historial de abonos", description = "Devuelve los abonos recibidos de un ticket, del más reciente al más antiguo.")
    public ResponseEntity<List<DebtTicketPaymentResponse>> getInstallmentPayments(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(debtTicketService.getInstallmentPayments(userId, id));
    }

    @DeleteMapping("/{id}/payments/{paymentId}")
    @Operation(summary = "Eliminar abono", description = "Elimina un abono, revierte el saldo de la cuenta y borra su movimiento de ingreso.")
    public ResponseEntity<DebtTicketResponse> deleteInstallmentPayment(@PathVariable Long id, @PathVariable Long paymentId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(debtTicketService.deleteInstallmentPayment(userId, id, paymentId));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar ticket", description = "Elimina un ticket de deuda por su identificador.")
    @ApiResponses({
        @ApiResponse(responseCode = "204", description = "Ticket eliminado correctamente"),
        @ApiResponse(responseCode = "404", description = "Ticket no encontrado")
    })
    public ResponseEntity<Void> deleteDebtTicket(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        debtTicketService.deleteTicket(userId, id);
        return ResponseEntity.noContent().build();
    }
}
