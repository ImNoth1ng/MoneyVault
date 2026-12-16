package com.nth.finanzas.repository;

import com.nth.finanzas.model.RecurringTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface RecurringTransactionRepository extends JpaRepository<RecurringTransaction, Long> {

    List<RecurringTransaction> findByUserIdOrderByNameAscCreatedAtDesc(Long userId);

    Optional<RecurringTransaction> findByIdAndUserId(Long id, Long userId);

    /** Antes de eliminar una cuenta: los recurrentes que la usan ya no pueden ejecutarse. */
    @Modifying
    @Query("delete from RecurringTransaction r where r.account.id = :accountId or r.destinationAccount.id = :accountId")
    int deleteAllByAccountId(@Param("accountId") Long accountId);
}
