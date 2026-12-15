package com.nth.finanzas.controller;

import com.nth.finanzas.dto.InstallmentPlanRequest;
import com.nth.finanzas.dto.InstallmentPlanResponse;
import com.nth.finanzas.dto.MonthlyDueResponse;
import com.nth.finanzas.service.InstallmentPlanService;
import com.nth.finanzas.util.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;

@RestController
@RequestMapping("/api/v1/installment-plans")
@RequiredArgsConstructor
@Tag(name = "Compras a meses", description = "Compras a meses sin intereses (MSI) o con intereses ligadas a tarjetas de crédito")
@SecurityRequirement(name = "bearerAuth")
public class InstallmentPlanController {

    private final InstallmentPlanService service;

    @PostMapping
    @Operation(summary = "Registrar compra a meses", description = "Crea el gasto completo en la tarjeta y el plan de mensualidades por corte.")
    public ResponseEntity<InstallmentPlanResponse> create(@Valid @RequestBody InstallmentPlanRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(SecurityUtil.getCurrentUserId(), request));
    }

    @GetMapping
    @Operation(summary = "Listar compras a meses", description = "Opcionalmente filtradas por tarjeta (accountId).")
    public ResponseEntity<List<InstallmentPlanResponse>> list(@RequestParam(required = false) Long accountId) {
        return ResponseEntity.ok(service.list(SecurityUtil.getCurrentUserId(), accountId));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Detalle de compra a meses", description = "Incluye el calendario de mensualidades por corte.")
    public ResponseEntity<InstallmentPlanResponse> get(@PathVariable Long id) {
        return ResponseEntity.ok(service.get(SecurityUtil.getCurrentUserId(), id));
    }

    @GetMapping("/credit-cards/{accountId}/monthly-due")
    @Operation(summary = "Mensualidades de un mes", description = "Suma de las mensualidades a meses que caen en el corte del mes indicado (YYYY-MM, default: mes actual).")
    public ResponseEntity<MonthlyDueResponse> monthlyDue(@PathVariable Long accountId, @RequestParam(required = false) String month) {
        YearMonth ym;
        try {
            ym = month != null && !month.isBlank() ? YearMonth.parse(month) : YearMonth.now();
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("El mes debe tener formato YYYY-MM");
        }
        return ResponseEntity.ok(service.monthlyDue(SecurityUtil.getCurrentUserId(), accountId, ym));
    }

    @PostMapping("/{id}/settle")
    @Operation(summary = "Liquidar anticipadamente", description = "El plan deja de generar mensualidades futuras. No modifica saldos.")
    public ResponseEntity<InstallmentPlanResponse> settle(@PathVariable Long id) {
        return ResponseEntity.ok(service.settle(SecurityUtil.getCurrentUserId(), id));
    }

    @PostMapping("/{id}/reactivate")
    @Operation(summary = "Reactivar plan", description = "Revierte una liquidación anticipada.")
    public ResponseEntity<InstallmentPlanResponse> reactivate(@PathVariable Long id) {
        return ResponseEntity.ok(service.reactivate(SecurityUtil.getCurrentUserId(), id));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Eliminar plan", description = "Con removePurchase=true también elimina el gasto de la tarjeta y revierte la deuda.")
    public ResponseEntity<Void> delete(@PathVariable Long id, @RequestParam(defaultValue = "false") boolean removePurchase) {
        service.delete(SecurityUtil.getCurrentUserId(), id, removePurchase);
        return ResponseEntity.noContent().build();
    }
}
