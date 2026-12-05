package com.noir.reservas.dto;

import java.math.BigDecimal;
import jakarta.validation.constraints.*;

public record AdminVehiculoRequest(
        @NotBlank @Size(max = 60) String marca,
        @NotBlank @Size(max = 80) String modelo,
        @NotBlank @Pattern(regexp = "Sedán|SUV|Pickup") String categoria,
        @NotBlank @Size(max = 15) String placa,
        @NotNull @DecimalMin("0.01") @Digits(integer = 10, fraction = 2) BigDecimal precioDiario,
        @NotBlank @Pattern(regexp = "Manual|Automática") String transmision,
        @NotBlank @Size(max = 255) String imagen) {
}
