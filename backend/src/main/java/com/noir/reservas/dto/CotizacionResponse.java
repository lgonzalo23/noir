package com.noir.reservas.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record CotizacionResponse(Long vehiculoId, LocalDate fechaInicio, LocalDate fechaFin,
                                  long dias, BigDecimal precioDiario, BigDecimal total) {
}
