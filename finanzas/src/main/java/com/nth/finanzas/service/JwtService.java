package com.nth.finanzas.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.function.Function;
import javax.crypto.SecretKey;
import org.springframework.beans.factory.annotation.Value;
import com.nth.finanzas.model.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

@Service
public class JwtService {

    @Value("${app.jwt.secret}")
    private String secretKey;

    @Value("${app.jwt.expiration-ms:86400000}")
    private long jwtExpirationMs;

    public String extractUsername(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public <T> T extractClaim(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = extractAllClaims(token);
        return claimsResolver.apply(claims);
    }

    /** Claim con la versión de sesión del usuario: si no coincide con la de la BD el token deja de servir. */
    static final String SESSION_VERSION_CLAIM = "sv";

    public String generateToken(UserDetails userDetails) {
        int sessionVersion = userDetails instanceof User u ? u.getEffectiveSessionVersion() : 0;
        return Jwts.builder()
                .subject(userDetails.getUsername())
                .claim(SESSION_VERSION_CLAIM, sessionVersion)
                .issuedAt(new Date(System.currentTimeMillis()))
                .expiration(new Date(System.currentTimeMillis() + jwtExpirationMs))
                .signWith(getSignInKey(), Jwts.SIG.HS256)
                .compact();
    }

    public boolean isTokenValid(String token, UserDetails userDetails) {
        final Claims claims = extractAllClaims(token);
        if (!claims.getSubject().equals(userDetails.getUsername()) || claims.getExpiration().before(new Date())) {
            return false;
        }
        if (!userDetails.isEnabled()) {
            return false;
        }
        if (userDetails instanceof User u) {
            // Tokens emitidos antes de esta función no traen el claim: equivalen a la versión 0
            Number tokenVersion = claims.get(SESSION_VERSION_CLAIM, Number.class);
            int version = tokenVersion != null ? tokenVersion.intValue() : 0;
            return version == u.getEffectiveSessionVersion();
        }
        return true;
    }

    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(getSignInKey())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    private SecretKey getSignInKey() {
        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(secretKey);
            if (keyBytes.length < 32) {
                keyBytes = secretKey.getBytes(StandardCharsets.UTF_8);
            }
        } catch (Exception e) {
            keyBytes = secretKey.getBytes(StandardCharsets.UTF_8);
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }
}
