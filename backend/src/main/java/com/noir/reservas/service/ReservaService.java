package com.noir.reservas.service;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import com.noir.reservas.dto.*;
import com.noir.reservas.model.*;
import com.noir.reservas.repository.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class ReservaService {
    private final ReservaRepository reservas;
    private final VehiculoRepository vehiculos;
    private final UsuarioRepository usuarios;
    private final Clock reloj;

    public ReservaService(ReservaRepository reservas, VehiculoRepository vehiculos,
                          UsuarioRepository usuarios, Clock reloj) {
        this.reservas = reservas;
        this.vehiculos = vehiculos;
        this.usuarios = usuarios;
        this.reloj = reloj.withZone(ZoneId.of("America/Lima"));
    }

    public CotizacionResponse cotizar(ReservaRequest request) {
        validarFechas(request);
        Vehiculo vehiculo = vehiculos.findByIdAndActivoTrue(request.vehiculoId())
                .orElseThrow(this::vehiculoNoEncontrado);
        comprobarDisponibilidad(request);
        return calcular(request, vehiculo);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ReservaResponse registrar(ReservaRequest request, Long usuarioId) {
        validarFechas(request);
        // El bloqueo se mantiene hasta el commit. READ_COMMITTED evita lecturas
        // antiguas de disponibilidad después de esperar a otra transacción MySQL.
        Vehiculo vehiculo = vehiculos.findByIdParaReservar(request.vehiculoId())
                .filter(Vehiculo::isActivo).orElseThrow(this::vehiculoNoEncontrado);
        comprobarDisponibilidad(request);
        CotizacionResponse costo = calcular(request, vehiculo);
        Usuario usuario = usuarios.findById(usuarioId)
                .filter(u -> u.isActivo() && u.getRol() == Rol.CLIENTE)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Se requiere un cliente activo"));
        Reserva reserva = new Reserva(usuario, vehiculo, request.fechaInicio(), request.fechaFin(),
                costo.precioDiario(), costo.total());
        return ReservaResponse.from(reservas.saveAndFlush(reserva));
    }

    public List<ReservaResponse> misReservas(Long usuarioId) {
        return reservas.findByUsuarioIdOrderByIdDesc(usuarioId).stream().map(ReservaResponse::from).toList();
    }

    public ReservaResponse obtener(Long id, Long usuarioId) {
        return ReservaResponse.from(reservas.findByIdAndUsuarioId(id, usuarioId)
                .orElseThrow(this::reservaNoEncontrada));
    }

    @Transactional
    public ReservaResponse cancelar(Long id, Long usuarioId) {
        Reserva reserva = reservas.findPropiaParaCancelar(id, usuarioId)
                .orElseThrow(this::reservaNoEncontrada);
        aplicarCancelacion(reserva);
        return ReservaResponse.from(reserva);
    }

    @Transactional
    public AdminReservaResponse cancelarComoAdministrador(Long id) {
        Reserva reserva = reservas.findParaCancelar(id).orElseThrow(this::reservaNoEncontrada);
        aplicarCancelacion(reserva);
        return AdminReservaResponse.from(reserva);
    }

    private void aplicarCancelacion(Reserva reserva) {
        if (reserva.getEstado() != EstadoReserva.CONFIRMADA) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La reserva ya está cancelada");
        }
        if (reserva.getFechaInicio().isBefore(LocalDate.now(reloj))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La fecha de inicio de la reserva ya pasó");
        }
        reserva.cancelar();
    }

    private void validarFechas(ReservaRequest request) {
        if (request.fechaInicio().isBefore(LocalDate.now(reloj))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fecha de inicio no puede ser pasada");
        }
        if (!request.fechaFin().isAfter(request.fechaInicio())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fecha de fin debe ser posterior al inicio");
        }
        if (request.fechaFin().getYear() > 9999) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Fecha fuera del rango admitido por MySQL");
        }
    }

    private void comprobarDisponibilidad(ReservaRequest request) {
        boolean superpuesta = reservas.existsByVehiculoIdAndEstadoAndFechaInicioLessThanAndFechaFinGreaterThan(
                request.vehiculoId(), EstadoReserva.CONFIRMADA, request.fechaFin(), request.fechaInicio());
        if (superpuesta) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El vehículo no está disponible en esas fechas");
        }
    }

    private CotizacionResponse calcular(ReservaRequest request, Vehiculo vehiculo) {
        long dias = ChronoUnit.DAYS.between(request.fechaInicio(), request.fechaFin());
        BigDecimal total = vehiculo.getPrecioDiario().multiply(BigDecimal.valueOf(dias));
        if (total.compareTo(new BigDecimal("999999999999.99")) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El importe supera el máximo admitido");
        }
        return new CotizacionResponse(vehiculo.getId(), request.fechaInicio(), request.fechaFin(), dias,
                vehiculo.getPrecioDiario(), total);
    }

    private ResponseStatusException vehiculoNoEncontrado() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Vehículo no encontrado o inactivo");
    }

    private ResponseStatusException reservaNoEncontrada() {
        // Mismo resultado para un ID inexistente y para una reserva de otro cliente.
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "Reserva no encontrada");
    }
}
