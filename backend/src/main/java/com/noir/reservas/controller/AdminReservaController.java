package com.noir.reservas.controller;

import java.util.List;
import com.noir.reservas.dto.AdminReservaResponse;
import com.noir.reservas.service.AdminReservaService;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/reservas")
public class AdminReservaController {
    private final AdminReservaService service;
    public AdminReservaController(AdminReservaService service) { this.service = service; }
    @GetMapping public List<AdminReservaResponse> listar() { return service.listar(); }
    @GetMapping("/{id}") public AdminReservaResponse obtener(@PathVariable Long id) { return service.obtener(id); }
    @PatchMapping("/{id}/cancelar") public AdminReservaResponse cancelar(@PathVariable Long id) { return service.cancelar(id); }
}
