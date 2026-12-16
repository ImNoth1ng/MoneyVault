package com.nth.finanzas.service;

import com.nth.finanzas.model.User;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

class JwtSessionVersionTest {

    private JwtService jwt() {
        JwtService s = new JwtService();
        ReflectionTestUtils.setField(s, "secretKey", "PPp27xSTfBwOpRn4/AV6gPzQSnQg+Oi80KdWfCcuAHs=");
        ReflectionTestUtils.setField(s, "jwtExpirationMs", 60_000L);
        return s;
    }

    private User user() {
        User u = new User();
        u.setId(1L);
        u.setUsername("ana");
        u.setEnabled(true);
        return u;
    }

    @Test
    void tokenStopsWorkingAfterPasswordResetOrBlock() {
        JwtService jwt = jwt();
        User u = user();
        String token = jwt.generateToken(u);
        assertThat(jwt.isTokenValid(token, u)).isTrue();

        u.bumpSessionVersion(); // reset de contraseña
        assertThat(jwt.isTokenValid(token, u)).isFalse();
        assertThat(jwt.isTokenValid(jwt.generateToken(u), u)).isTrue();

        String fresh = jwt.generateToken(u);
        u.setEnabled(false); // bloqueado por el admin
        assertThat(jwt.isTokenValid(fresh, u)).isFalse();
    }

    @Test
    void legacyTokensWithoutClaimMatchVersionZero() {
        JwtService jwt = jwt();
        User u = user(); // sessionVersion null = 0
        assertThat(jwt.isTokenValid(jwt.generateToken(u), u)).isTrue();
    }
}
