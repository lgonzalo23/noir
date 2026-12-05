package com.noir.reservas.dto;

import java.util.List;

public record DashboardResponse(long totalVehiculos, long vehiculosActivos, long totalClientes,
        long reservasConfirmadas, long reservasCanceladas, List<AdminReservaResponse> reservasRecientes) {
}
