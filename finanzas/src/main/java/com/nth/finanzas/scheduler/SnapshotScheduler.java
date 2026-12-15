package com.nth.finanzas.scheduler;

import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.UserRepository;
import com.nth.finanzas.service.BalanceSnapshotService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;

/**
 * Captura automática del snapshot GLOBAL (dinero libre) de cada usuario los días 1 y 16 de cada mes,
 * para que el histórico quincenal exista aunque el usuario no lo capture manualmente.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class SnapshotScheduler {

    private static final String ZONE = "America/Mexico_City";

    private final UserRepository userRepository;
    private final BalanceSnapshotService balanceSnapshotService;

    @Scheduled(cron = "0 5 0 1,16 * *", zone = ZONE)
    public void captureFortnightlyGlobalSnapshots() {
        LocalDate today = LocalDate.now(ZoneId.of(ZONE));
        int created = 0;
        for (User user : userRepository.findAll()) {
            try {
                if (balanceSnapshotService.captureScheduledGlobalSnapshot(user, today)) {
                    created++;
                }
            } catch (Exception e) {
                log.warn("Snapshot programado falló para el usuario {}: {}", user.getId(), e.getMessage());
            }
        }
        log.info("Snapshots GLOBAL programados creados: {}", created);
    }
}
