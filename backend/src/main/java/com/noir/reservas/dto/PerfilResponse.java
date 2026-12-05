package com.noir.reservas.dto;

import com.noir.reservas.model.Rol;
import com.noir.reservas.model.Usuario;

public record PerfilResponse(Long id, String nombre, String correo, Rol rol, boolean activo) {
    public static PerfilResponse from(Usuario usuario) {
        return new PerfilResponse(usuario.getId(), usuario.getNombre(), usuario.getCorreo(),
                usuario.getRol(), usuario.isActivo());
    }
}
