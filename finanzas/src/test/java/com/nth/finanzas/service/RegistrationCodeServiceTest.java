package com.nth.finanzas.service;

import com.nth.finanzas.dto.RegistrationCodeResponse;
import com.nth.finanzas.model.RegistrationCode;
import com.nth.finanzas.model.User;
import com.nth.finanzas.repository.RegistrationCodeRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class RegistrationCodeServiceTest {

    private final RegistrationCodeRepository repo = mock(RegistrationCodeRepository.class);
    private final RegistrationCodeService service = new RegistrationCodeService(repo);

    @Test
    void generatedCodeIsShownOnceAndOnlyHashIsStored() {
        when(repo.save(any())).thenAnswer(i -> {
            RegistrationCode c = i.getArgument(0);
            c.setId(1L);
            c.setCreatedAt(LocalDateTime.now());
            return c;
        });
        RegistrationCodeResponse res = service.create(new User(), "Para Beto", 7);

        assertThat(res.getCode()).matches("MV-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}");
        assertThat(res.getStatus()).isEqualTo("PENDING");
        verify(repo).save(argThat(c -> c.getCodeHash().length() == 64
                && !c.getCodeHash().contains(res.getCode())
                && c.getCodeHash().equals(RegistrationCodeService.hash(RegistrationCodeService.normalize(res.getCode())))));
    }

    @Test
    void codeIsAcceptedWithoutDashesOrCase() {
        String code = "MV-ABCD-EFGH-JKMN";
        RegistrationCode stored = RegistrationCode.builder().id(3L)
                .codeHash(RegistrationCodeService.hash(RegistrationCodeService.normalize(code)))
                .expiresAt(LocalDateTime.now().plusDays(1)).revoked(false).build();
        when(repo.findByCodeHash(stored.getCodeHash())).thenReturn(Optional.of(stored));

        assertThat(service.findUsable(" mv abcd-efgh jkmn ")).isSameAs(stored);
    }

    @Test
    void usedExpiredRevokedOrUnknownCodesAreRejected() {
        String code = "MV-ABCD-EFGH-JKMN";
        RegistrationCode stored = RegistrationCode.builder().id(3L)
                .codeHash(RegistrationCodeService.hash(RegistrationCodeService.normalize(code)))
                .expiresAt(LocalDateTime.now().minusMinutes(1)).revoked(false).build();
        when(repo.findByCodeHash(anyString())).thenReturn(Optional.empty());
        when(repo.findByCodeHash(stored.getCodeHash())).thenReturn(Optional.of(stored));

        assertThatThrownBy(() -> service.findUsable(code)).isInstanceOf(IllegalArgumentException.class);
        stored.setExpiresAt(LocalDateTime.now().plusDays(1));
        stored.setRevoked(true);
        assertThatThrownBy(() -> service.findUsable(code)).isInstanceOf(IllegalArgumentException.class);
        stored.setRevoked(false);
        stored.setUsedAt(LocalDateTime.now());
        assertThatThrownBy(() -> service.findUsable(code)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.findUsable("MV-ZZZZ-ZZZZ-ZZZZ")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.findUsable("")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void consumeFailsWhenAnotherRegistrationWonTheRace() {
        RegistrationCode code = RegistrationCode.builder().id(3L).build();
        User u = new User();
        u.setUsername("beto");
        when(repo.consume(eq(3L), eq(u), eq("beto"), any())).thenReturn(0);
        assertThatThrownBy(() -> service.consume(code, u)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void validityIsBounded() {
        assertThatThrownBy(() -> service.create(new User(), null, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.create(new User(), null, 31)).isInstanceOf(IllegalArgumentException.class);
    }
}
