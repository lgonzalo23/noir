package com.noir.reservas.security;

import java.io.IOException;
import java.util.List;
import com.noir.reservas.repository.UsuarioRepository;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

public class JwtAuthenticationFilter extends OncePerRequestFilter {
    private final JwtService jwt;
    private final UsuarioRepository usuarios;
    private final SecurityErrorHandler errors;

    public JwtAuthenticationFilter(JwtService jwt, UsuarioRepository usuarios, SecurityErrorHandler errors) {
        this.jwt = jwt;
        this.usuarios = usuarios;
        this.errors = errors;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
                                    FilterChain chain) throws ServletException, IOException {
        String header = request.getHeader("Authorization");
        if (header != null) {
            try {
                if (!header.regionMatches(true, 0, "Bearer ", 0, 7)) {
                    throw new BadCredentialsException("Se requiere Bearer");
                }
                Long id = jwt.obtenerUsuarioId(header.substring(7));
                var usuario = usuarios.findById(id).filter(u -> u.isActivo())
                        .orElseThrow(() -> new BadCredentialsException("Usuario inválido"));
                var authentication = UsernamePasswordAuthenticationToken.authenticated(
                        new UsuarioPrincipal(usuario.getId()), null,
                        List.of(new SimpleGrantedAuthority("ROLE_" + usuario.getRol().name())));
                SecurityContextHolder.getContext().setAuthentication(authentication);
            } catch (JwtException | IllegalArgumentException | BadCredentialsException exception) {
                SecurityContextHolder.clearContext();
                errors.commence(request, response, new BadCredentialsException("Token inválido"));
                return;
            }
        }
        chain.doFilter(request, response);
    }
}
