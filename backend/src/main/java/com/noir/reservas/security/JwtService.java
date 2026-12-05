package com.noir.reservas.security;

import java.time.Instant;
import java.util.Date;
import java.util.UUID;
import javax.crypto.SecretKey;

import com.noir.reservas.config.JwtProperties;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
    private final SecretKey key;
    private final JwtProperties properties;

    public JwtService(JwtProperties properties) {
        this.properties = properties;
        this.key = Keys.hmacShaKeyFor(Decoders.BASE64.decode(properties.secret()));
    }

    public String crearToken(Long usuarioId) {
        Instant ahora = Instant.now();
        return Jwts.builder().issuer("noir-reservas").subject(usuarioId.toString())
                .id(UUID.randomUUID().toString()).issuedAt(Date.from(ahora))
                .expiration(Date.from(ahora.plusSeconds(properties.expirationSeconds())))
                .signWith(key, Jwts.SIG.HS256).compact();
    }

    public Long obtenerUsuarioId(String token) {
        var claims = Jwts.parser().verifyWith(key).requireIssuer("noir-reservas")
                .sig().clear().add(Jwts.SIG.HS256).and().build()
                .parseSignedClaims(token).getPayload();
        if (claims.getExpiration() == null) {
            throw new JwtException("Token sin expiración");
        }
        return Long.valueOf(claims.getSubject());
    }

    public long expirationSeconds() {
        return properties.expirationSeconds();
    }
}
