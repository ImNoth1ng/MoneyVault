package com.nth.finanzas.repository;

import com.nth.finanzas.model.Transaction;
import com.nth.finanzas.model.TransactionType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, Long> {

    List<Transaction> findByUserIdOrderByTransactionDateDescCreatedAtDesc(Long userId);

    List<Transaction> findByUserIdAndTypeOrderByTransactionDateDescCreatedAtDesc(Long userId, TransactionType type);

    Optional<Transaction> findByIdAndUserId(Long id, Long userId);

    List<Transaction> findByAccountId(Long accountId);

    List<Transaction> findByDebtTicketId(Long debtTicketId);

    /** Movimientos propios más todos los que tocan una cuenta compartida en la que participo. */
    @Query("select t from Transaction t left join t.destinationAccount d where t.user.id = :userId "
            + "or t.account.id in :sharedIds or d.id in :sharedIds "
            + "order by t.transactionDate desc, t.createdAt desc")
    List<Transaction> findVisibleToUser(@Param("userId") Long userId, @Param("sharedIds") Collection<Long> sharedIds);

    /** Antes de eliminar una cuenta: se borran los movimientos que salen de ella. */
    @Modifying
    @Query("delete from Transaction t where t.account.id = :accountId")
    int deleteAllByAccountId(@Param("accountId") Long accountId);

    /** Antes de eliminar una cuenta: las transferencias que llegaban a ella se conservan sin destino. */
    @Modifying
    @Query("update Transaction t set t.destinationAccount = null where t.destinationAccount.id = :accountId")
    int detachDestinationAccount(@Param("accountId") Long accountId);
}
