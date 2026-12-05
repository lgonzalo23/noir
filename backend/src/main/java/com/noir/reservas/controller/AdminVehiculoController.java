package com.noir.reservas.controller;

import java.util.List;
import com.noir.reservas.dto.*;
import com.noir.reservas.service.AdminVehiculoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/vehiculos")
public class AdminVehiculoController {
    private final AdminVehiculoService service;
    public AdminVehiculoController(AdminVehiculoService service) { this.service = service; }
    @GetMapping public List<VehiculoResponse> listar() { return service.listar(); }
    @PostMapping @ResponseStatus(HttpStatus.CREATED)
    public VehiculoResponse crear(@Valid @RequestBody AdminVehiculoRequest datos) { return service.crear(datos); }
    @PutMapping("/{id}")
    public VehiculoResponse editar(@PathVariable Long id, @Valid @RequestBody AdminVehiculoRequest datos) { return service.editar(id, datos); }
    @PatchMapping("/{id}/estado")
    public VehiculoResponse estado(@PathVariable Long id, @Valid @RequestBody EstadoRequest datos) { return service.estado(id, datos.activo()); }
}
