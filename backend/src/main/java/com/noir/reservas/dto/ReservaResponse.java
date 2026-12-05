package com.noir.reservas.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import com.noir.reservas.model.EstadoReserva;
import com.noir.reservas.model.Reserva;

public record ReservaResponse(Long id, Long vehiculoId, String marca, String modelo,
                               LocalDate fechaInicio, LocalDate fechaFin, long dias,
                               BigDecimal precioDiario, BigDecimal total, EstadoReserva estado) {
    public static ReservaResponse from(Reserva reserva) {
        return new ReservaResponse(reserva.getId(), reserva.getVehiculo().getId(),
                reserva.getVehiculo().getMarca(), reserva.getVehiculo().getModelo(),
                reserva.getFechaInicio(), reserva.getFechaFin(),
                ChronoUnit.DAYS.between(reserva.getFechaInicio(), reserva.getFechaFin()),
                reserva.getPrecioDiario(), reserva.getTotal(), reserva.getEstado());
    }
}
