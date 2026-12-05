package com.noir.reservas.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import com.noir.reservas.model.EstadoReserva;
import com.noir.reservas.model.Reserva;

public record AdminReservaResponse(Long id, Long usuarioId, String clienteNombre, String clienteCorreo,
        Long vehiculoId, String marca, String modelo, LocalDate fechaInicio, LocalDate fechaFin,
        long dias, BigDecimal precioDiario, BigDecimal total, EstadoReserva estado) {
    public static AdminReservaResponse from(Reserva reserva) {
        ReservaResponse r = ReservaResponse.from(reserva);
        return new AdminReservaResponse(r.id(), reserva.getUsuario().getId(),
                reserva.getUsuario().getNombre(), reserva.getUsuario().getCorreo(), r.vehiculoId(),
                r.marca(), r.modelo(), r.fechaInicio(), r.fechaFin(), r.dias(), r.precioDiario(), r.total(), r.estado());
    }
}
