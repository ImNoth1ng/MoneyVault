package com.nth.finanzas.repository;

import com.nth.finanzas.model.DebtTicketPayment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DebtTicketPaymentRepository extends JpaRepository<DebtTicketPayment, Long> {
    List<DebtTicketPayment> findByDebtTicketIdOrderByPaymentDateDesc(Long debtTicketId);

    Optional<DebtTicketPayment> findByTransactionId(Long transactionId);

    Optional<DebtTicketPayment> findByIdAndDebtTicketId(Long id, Long debtTicketId);

    /** Antes de eliminar una cuenta: los abonos conservan el nombre y se desvinculan. */
    @Modifying
    @Query("update DebtTicketPayment p set p.account = null where p.account.id = :accountId")
    int detachFromAccount(@Param("accountId") Long accountId);
}
