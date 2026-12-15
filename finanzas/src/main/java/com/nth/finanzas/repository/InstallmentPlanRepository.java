package com.nth.finanzas.repository;

import com.nth.finanzas.model.InstallmentPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface InstallmentPlanRepository extends JpaRepository<InstallmentPlan, Long> {
    List<InstallmentPlan> findByUserIdOrderByPurchaseDateDesc(Long userId);

    List<InstallmentPlan> findByUserIdAndCreditAccountIdOrderByPurchaseDateDesc(Long userId, Long creditAccountId);

    Optional<InstallmentPlan> findByIdAndUserId(Long id, Long userId);

    Optional<InstallmentPlan> findByTransactionId(Long transactionId);

    void deleteByCreditAccountId(Long creditAccountId);
}
