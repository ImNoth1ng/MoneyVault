package com.nth.finanzas.repository;

import com.nth.finanzas.model.PasskeyCredential;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PasskeyCredentialRepository extends JpaRepository<PasskeyCredential, Long> {
    List<PasskeyCredential> findByUserIdOrderByCreatedAtAsc(Long userId);

    Optional<PasskeyCredential> findByCredentialId(String credentialId);

    Optional<PasskeyCredential> findByIdAndUserId(Long id, Long userId);

    long countByUserId(Long userId);

    @Query("select p.user.id, count(p) from PasskeyCredential p group by p.user.id")
    List<Object[]> countGroupedByUser();

    @Modifying
    @Query("delete from PasskeyCredential p where p.user.id = :userId")
    int deleteAllByUserId(@Param("userId") Long userId);
}
