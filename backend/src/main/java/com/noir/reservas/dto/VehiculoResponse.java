package com.noir.reservas.dto;

import java.math.BigDecimal;

import com.noir.reservas.model.Vehiculo;

public record VehiculoResponse(Long id, String marca, String modelo, String categoria,
                               String placa, BigDecimal precioDiario, String transmision,
                               String imagen, boolean activo) {

    public static VehiculoResponse from(Vehiculo vehiculo) {
        return new VehiculoResponse(vehiculo.getId(), vehiculo.getMarca(), vehiculo.getModelo(),
                vehiculo.getCategoria(), vehiculo.getPlaca(), vehiculo.getPrecioDiario(),
                vehiculo.getTransmision(), vehiculo.getImagen(), vehiculo.isActivo());
    }
}
