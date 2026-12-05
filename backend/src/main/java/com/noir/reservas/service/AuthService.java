package com.noir.reservas.service;

import java.util.Locale;
import com.noir.reservas.dto.*;
import com.noir.reservas.model.Rol;
import com.noir.reservas.model.Usuario;
import com.noir.reservas.repository.UsuarioRepository;
import com.noir.reservas.security.JwtService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private final UsuarioRepository usuarios;
    private final BCryptPasswordEncoder encoder;
    private final JwtService jwt;
    private final String dummyHash;

    public AuthService(UsuarioRepository usuarios, BCryptPasswordEncoder encoder, JwtService jwt) {
        this.usuarios = usuarios;
        this.encoder = encoder;
        this.jwt = jwt;
        this.dummyHash = encoder.encode("usuario-inexistente-comprobacion");
    }

    @Transactional
    public PerfilResponse registrar(RegistroRequest request) {
        String correo = normalizarCorreo(request.correo());
        if (usuarios.existsByCorreoIgnoreCase(correo)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El correo ya está registrado");
        }
        Usuario usuario = new Usuario(request.nombre().trim(), correo,
                encoder.encode(request.password()), Rol.CLIENTE);
        return PerfilResponse.from(usuarios.saveAndFlush(usuario));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        var usuario = usuarios.findByCorreoIgnoreCase(normalizarCorreo(request.correo()));
        boolean passwordCorrecto = encoder.matches(request.password(),
                usuario.map(Usuario::getPasswordHash).orElse(dummyHash));
        if (usuario.isEmpty() || !passwordCorrecto || !usuario.get().isActivo()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Credenciales inválidas");
        }
        Usuario autenticado = usuario.get();
        return new AuthResponse(jwt.crearToken(autenticado.getId()), "Bearer", jwt.expirationSeconds(),
                PerfilResponse.from(autenticado));
    }

    @Transactional(readOnly = true)
    public PerfilResponse perfil(Long id) {
        return usuarios.findById(id).filter(Usuario::isActivo).map(PerfilResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario inválido"));
    }

    public static String normalizarCorreo(String correo) {
        return correo.trim().toLowerCase(Locale.ROOT);
    }
}
