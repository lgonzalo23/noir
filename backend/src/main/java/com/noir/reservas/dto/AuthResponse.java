package com.noir.reservas.dto;

public record AuthResponse(String token, String tipo, long expiresIn, PerfilResponse usuario) {
}
