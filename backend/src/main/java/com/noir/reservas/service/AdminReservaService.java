package com.noir.reservas.service;

import java.util.List;
import com.noir.reservas.dto.AdminReservaResponse;
import com.noir.reservas.repository.ReservaRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class AdminReservaService {
    private final ReservaRepository reservas;
    private final ReservaService servicioReservas;
    public AdminReservaService(ReservaRepository reservas, ReservaService servicioReservas) {
        this.reservas = reservas; this.servicioReservas = servicioReservas;
    }
    public List<AdminReservaResponse> listar() {
        return reservas.findAll(Sort.by(Sort.Direction.DESC, "id")).stream().map(AdminReservaResponse::from).toList();
    }
    public AdminReservaResponse obtener(Long id) {
        return reservas.findById(id).map(AdminReservaResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Reserva no encontrada"));
    }
    @Transactional
    public AdminReservaResponse cancelar(Long id) { return servicioReservas.cancelarComoAdministrador(id); }
}
