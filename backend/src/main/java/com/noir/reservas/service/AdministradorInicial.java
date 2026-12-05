package com.noir.reservas.service;

import com.noir.reservas.dto.RegistroRequest;
import com.noir.reservas.model.Rol;
import com.noir.reservas.model.Usuario;
import com.noir.reservas.repository.UsuarioRepository;
import jakarta.validation.Validator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("dev")
@ConditionalOnProperty(name = "noir.admin.enabled", havingValue = "true")
public class AdministradorInicial implements ApplicationRunner {
    private final UsuarioRepository usuarios;
    private final BCryptPasswordEncoder encoder;
    private final Validator validator;
    private final RegistroRequest datos;

    public AdministradorInicial(UsuarioRepository usuarios, BCryptPasswordEncoder encoder, Validator validator,
            @Value("${noir.admin.nombre}") String nombre, @Value("${noir.admin.correo}") String correo,
            @Value("${noir.admin.password}") String password) {
        this.usuarios = usuarios;
        this.encoder = encoder;
        this.validator = validator;
        this.datos = new RegistroRequest(nombre, correo, password);
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!validator.validate(datos).isEmpty()) {
            throw new IllegalStateException("Configuración ADMIN inválida: revisar nombre, correo y contraseña");
        }
        String correo = AuthService.normalizarCorreo(datos.correo());
        var existente = usuarios.findByCorreoIgnoreCase(correo);
        if (existente.isPresent()) {
            if (existente.get().getRol() != Rol.ADMIN) {
                throw new IllegalStateException("El correo ADMIN ya pertenece a un cliente; no se elevará su rol");
            }
            return;
        }
        usuarios.saveAndFlush(new Usuario(datos.nombre().trim(), correo,
                encoder.encode(datos.password()), Rol.ADMIN));
    }
}
