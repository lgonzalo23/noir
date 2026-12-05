package com.noir.reservas.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

import com.noir.reservas.dto.VehiculoResponse;
import com.noir.reservas.repository.VehiculoRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class VehiculoService {

    private final VehiculoRepository repository;

    public VehiculoService(VehiculoRepository repository) {
        this.repository = repository;
    }

    public List<VehiculoResponse> listar(String marca, String categoria,
                                        BigDecimal precioMin, BigDecimal precioMax) {
        if (precioMin != null && precioMax != null && precioMin.compareTo(precioMax) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "precioMin no puede ser mayor que precioMax");
        }
        return repository.findAll((root, query, cb) -> {
            List<Predicate> filtros = new ArrayList<>();
            filtros.add(cb.isTrue(root.get("activo")));
            if (marca != null && !marca.isBlank()) {
                filtros.add(cb.equal(cb.lower(root.get("marca")), marca.trim().toLowerCase(Locale.ROOT)));
            }
            if (categoria != null && !categoria.isBlank()) {
                filtros.add(cb.equal(cb.lower(root.get("categoria")), categoria.trim().toLowerCase(Locale.ROOT)));
            }
            if (precioMin != null) {
                filtros.add(cb.greaterThanOrEqualTo(root.get("precioDiario"), precioMin));
            }
            if (precioMax != null) {
                filtros.add(cb.lessThanOrEqualTo(root.get("precioDiario"), precioMax));
            }
            return cb.and(filtros.toArray(Predicate[]::new));
        }, Sort.by("id")).stream().map(VehiculoResponse::from).toList();
    }

    public VehiculoResponse obtener(Long id) {
        return repository.findByIdAndActivoTrue(id).map(VehiculoResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Vehículo no encontrado"));
    }
}
