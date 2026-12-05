package com.noir.reservas.service;

import com.noir.reservas.dto.*;
import com.noir.reservas.model.*;
import com.noir.reservas.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminDashboardService {
    private final VehiculoRepository vehiculos;
    private final UsuarioRepository usuarios;
    private final ReservaRepository reservas;
    public AdminDashboardService(VehiculoRepository vehiculos, UsuarioRepository usuarios, ReservaRepository reservas) {
        this.vehiculos = vehiculos; this.usuarios = usuarios; this.reservas = reservas;
    }
    @Transactional(readOnly = true)
    public DashboardResponse obtener() {
        return new DashboardResponse(vehiculos.count(), vehiculos.countByActivoTrue(), usuarios.countByRol(Rol.CLIENTE),
                reservas.countByEstado(EstadoReserva.CONFIRMADA), reservas.countByEstado(EstadoReserva.CANCELADA),
                reservas.findTop5ByOrderByIdDesc().stream().map(AdminReservaResponse::from).toList());
    }
}
