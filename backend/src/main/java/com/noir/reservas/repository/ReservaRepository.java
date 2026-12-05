package com.noir.reservas.repository;

import com.noir.reservas.model.Reserva;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import com.noir.reservas.model.EstadoReserva;
import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ReservaRepository extends JpaRepository<Reserva, Long> {
    long countByEstado(EstadoReserva estado);
    List<Reserva> findTop5ByOrderByIdDesc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reserva r where r.id = :id")
    Optional<Reserva> findParaCancelar(@Param("id") Long id);
    boolean existsByVehiculoIdAndEstadoAndFechaInicioLessThanAndFechaFinGreaterThan(
            Long vehiculoId, EstadoReserva estado, LocalDate fechaFin, LocalDate fechaInicio);

    List<Reserva> findByUsuarioIdOrderByIdDesc(Long usuarioId);

    Optional<Reserva> findByIdAndUsuarioId(Long id, Long usuarioId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Reserva r where r.id = :id and r.usuario.id = :usuarioId")
    Optional<Reserva> findPropiaParaCancelar(@Param("id") Long id, @Param("usuarioId") Long usuarioId);
}
