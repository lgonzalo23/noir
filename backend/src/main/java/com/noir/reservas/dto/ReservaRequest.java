package com.noir.reservas.dto;

import java.time.LocalDate;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

public record ReservaRequest(@NotNull @Positive Long vehiculoId,
                             @NotNull LocalDate fechaInicio,
                             @NotNull LocalDate fechaFin) {
}
