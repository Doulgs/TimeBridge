package com.timebridge.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class TokenAuthenticationFilter extends OncePerRequestFilter {
    private final JdbcClient jdbcClient;

    public TokenAuthenticationFilter(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ") && SecurityContextHolder.getContext().getAuthentication() == null) {
            String tokenHash = sha256(header.substring(7));
            jdbcClient.sql("""
                    SELECT u.id, u.email, u.name FROM auth_sessions s
                    JOIN users u ON u.id = s.user_id
                    WHERE s.token_hash = :tokenHash AND s.revoked_at IS NULL AND s.expires_at > now()
                    """)
                    .param("tokenHash", tokenHash)
                    .query((rs, rowNum) -> new AuthenticatedUser(rs.getString("id"), rs.getString("email"), rs.getString("name")))
                    .optional()
                    .ifPresent(user -> SecurityContextHolder.getContext().setAuthentication(
                            new UsernamePasswordAuthenticationToken(user, null, java.util.List.of())));
        }
        filterChain.doFilter(request, response);
    }

    public static String sha256(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return java.util.HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
