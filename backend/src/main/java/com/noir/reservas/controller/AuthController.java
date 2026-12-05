package com.noir.reservas.controller;

import com.noir.reservas.dto.*;
import com.noir.reservas.security.UsuarioPrincipal;
import com.noir.reservas.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService service;

    public AuthController(AuthService service) {
        this.service = service;
    }

    @PostMapping("/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public PerfilResponse registro(@Valid @RequestBody RegistroRequest request) {
        return service.registrar(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return service.login(request);
    }

    @GetMapping("/perfil")
    public PerfilResponse perfil(@AuthenticationPrincipal UsuarioPrincipal principal) {
        return service.perfil(principal.id());
    }
}
