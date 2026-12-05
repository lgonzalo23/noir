package com.noir.reservas.service;

import java.util.List;
import com.noir.reservas.dto.PerfilResponse;
import com.noir.reservas.model.Rol;
import com.noir.reservas.model.Usuario;
import com.noir.reservas.repository.UsuarioRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class AdminUsuarioService {
    private final UsuarioRepository usuarios;
    public AdminUsuarioService(UsuarioRepository usuarios) { this.usuarios = usuarios; }

    public List<PerfilResponse> listar() {
        return usuarios.findAll(Sort.by("id")).stream().map(PerfilResponse::from).toList();
    }

    public PerfilResponse obtener(Long id) { return PerfilResponse.from(buscar(id)); }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public PerfilResponse estado(Long id, boolean activo, Long administradorId) {
        // Orden fijo de bloqueo: serializa cambios de estado de administradores.
        usuarios.bloquearAdministradores();
        Usuario usuario = buscar(id);
        if (!activo && id.equals(administradorId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No puedes desactivar tu propia cuenta");
        }
        if (!activo && usuario.getRol() == Rol.ADMIN && usuario.isActivo()
                && usuarios.countByRolAndActivoTrue(Rol.ADMIN) <= 1) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Debe conservarse al menos un administrador activo");
        }
        usuario.setActivo(activo);
        return PerfilResponse.from(usuario);
    }

    private Usuario buscar(Long id) {
        return usuarios.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado"));
    }
}
