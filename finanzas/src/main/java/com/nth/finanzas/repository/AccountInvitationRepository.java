package com.nth.finanzas.repository;

import com.nth.finanzas.model.AccountInvitation;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AccountInvitationRepository extends JpaRepository<AccountInvitation, Long> {
    Optional<AccountInvitation> findByToken(String token);

    /** Bloqueo de fila al aceptar: evita que dos usuarios usen la misma invitación a la vez. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from AccountInvitation i where i.token = :token")
    Optional<AccountInvitation> findByTokenForUpdate(@Param("token") String token);

    List<AccountInvitation> findByAccountIdOrderByCreatedAtDesc(Long accountId);

    Optional<AccountInvitation> findByIdAndAccountId(Long id, Long accountId);

    @Modifying
    @Query("delete from AccountInvitation i where i.account.id = :accountId")
    void deleteByAccountId(@Param("accountId") Long accountId);
}
