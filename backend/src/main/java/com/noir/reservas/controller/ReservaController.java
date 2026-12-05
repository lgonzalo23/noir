package com.noir.reservas.controller;

import java.util.List;
import com.noir.reservas.dto.*;
import com.noir.reservas.security.UsuarioPrincipal;
import com.noir.reservas.service.ReservaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/reservas")
public class ReservaController {
    private final ReservaService service;

    public ReservaController(ReservaService service) {
        this.service = service;
    }

    @PostMapping("/cotizar")
    public CotizacionResponse cotizar(@Valid @RequestBody ReservaRequest request) {
        return service.cotizar(request);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ReservaResponse registrar(@Valid @RequestBody ReservaRequest request,
                                     @AuthenticationPrincipal UsuarioPrincipal principal) {
        return service.registrar(request, principal.id());
    }

    @GetMapping("/mis-reservas")
    public List<ReservaResponse> misReservas(@AuthenticationPrincipal UsuarioPrincipal principal) {
        return service.misReservas(principal.id());
    }

    @GetMapping("/{id}")
    public ReservaResponse obtener(@PathVariable Long id, @AuthenticationPrincipal UsuarioPrincipal principal) {
        return service.obtener(id, principal.id());
    }

    @PatchMapping("/{id}/cancelar")
    public ReservaResponse cancelar(@PathVariable Long id, @AuthenticationPrincipal UsuarioPrincipal principal) {
        return service.cancelar(id, principal.id());
    }
}
