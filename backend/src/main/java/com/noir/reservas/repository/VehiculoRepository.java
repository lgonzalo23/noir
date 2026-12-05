package com.noir.reservas.repository;

import java.util.Optional;

import com.noir.reservas.model.Vehiculo;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface VehiculoRepository extends JpaRepository<Vehiculo, Long>, JpaSpecificationExecutor<Vehiculo> {
    boolean existsByPlaca(String placa);
    Optional<Vehiculo> findByIdAndActivoTrue(Long id);
}
