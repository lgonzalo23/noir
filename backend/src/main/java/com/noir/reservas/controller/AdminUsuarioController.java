package com.noir.reservas.controller;

import java.util.List;
import com.noir.reservas.dto.*;
import com.noir.reservas.security.UsuarioPrincipal;
import com.noir.reservas.service.AdminUsuarioService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/usuarios")
public class AdminUsuarioController {
    private final AdminUsuarioService service;
    public AdminUsuarioController(AdminUsuarioService service) { this.service = service; }
    @GetMapping public List<PerfilResponse> listar() { return service.listar(); }
    @GetMapping("/{id}") public PerfilResponse obtener(@PathVariable Long id) { return service.obtener(id); }
    @PatchMapping("/{id}/estado")
    public PerfilResponse estado(@PathVariable Long id, @Valid @RequestBody EstadoRequest datos,
                                 @AuthenticationPrincipal UsuarioPrincipal principal) {
        return service.estado(id, datos.activo(), principal.id());
    }
}
