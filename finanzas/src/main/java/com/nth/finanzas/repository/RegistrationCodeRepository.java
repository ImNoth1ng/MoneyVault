package com.nth.finanzas.repository;

import com.nth.finanzas.model.RegistrationCode;
import com.nth.finanzas.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface RegistrationCodeRepository extends JpaRepository<RegistrationCode, Long> {
    Optional<RegistrationCode> findByCodeHash(String codeHash);

    @Query("select c from RegistrationCode c left join fetch c.createdBy order by c.createdAt desc")
    List<RegistrationCode> findAllWithCreator();

    /** Marca el código como usado solo si sigue vigente; devuelve 0 si otro registro lo consumió antes. */
    @Modifying(flushAutomatically = true)
    @Query("update RegistrationCode c set c.usedAt = :now, c.usedBy = :user, c.usedByUsername = :username "
            + "where c.id = :id and c.usedAt is null and c.revoked = false and c.expiresAt > :now")
    int consume(@Param("id") Long id, @Param("user") User user, @Param("username") String username,
                @Param("now") LocalDateTime now);

    @Modifying
    @Query("update RegistrationCode c set c.usedBy = null where c.usedBy.id = :userId")
    int detachUsedBy(@Param("userId") Long userId);

    @Modifying
    @Query("update RegistrationCode c set c.createdBy = null where c.createdBy.id = :userId")
    int detachCreatedBy(@Param("userId") Long userId);
}
