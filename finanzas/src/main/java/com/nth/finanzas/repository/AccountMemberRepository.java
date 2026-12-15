package com.nth.finanzas.repository;

import com.nth.finanzas.model.AccountMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

@Repository
public interface AccountMemberRepository extends JpaRepository<AccountMember, Long> {
    List<AccountMember> findByAccountIdOrderByJoinedAtAsc(Long accountId);

    List<AccountMember> findByUserId(Long userId);

    List<AccountMember> findByAccountIdIn(Collection<Long> accountIds);

    Optional<AccountMember> findByAccountIdAndUserId(Long accountId, Long userId);

    boolean existsByAccountIdAndUserId(Long accountId, Long userId);

    boolean existsByAccountId(Long accountId);

    /** Ids de cuentas propias que tienen al menos un miembro (es decir, compartidas por el dueño). */
    @Query("select distinct m.account.id from AccountMember m where m.account.user.id = :ownerId")
    List<Long> findSharedAccountIdsOwnedBy(@Param("ownerId") Long ownerId);

    @Modifying
    @Query("delete from AccountMember m where m.account.id = :accountId")
    void deleteByAccountId(@Param("accountId") Long accountId);
}
