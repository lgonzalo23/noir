package com.noir.reservas.service;

import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import com.noir.reservas.dto.*;
import com.noir.reservas.model.Vehiculo;
import com.noir.reservas.repository.VehiculoRepository;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class AdminVehiculoService {
    private static final Set<String> FOTOS = Set.of("toyota-corolla", "hyundai-elantra", "kia-cerato",
            "hyundai-tucson", "mazda-cx-5", "toyota-rav4", "toyota-hilux", "ford-ranger", "nissan-frontier");
    private final VehiculoRepository vehiculos;

    public AdminVehiculoService(VehiculoRepository vehiculos) { this.vehiculos = vehiculos; }

    public List<VehiculoResponse> listar() {
        return vehiculos.findAll(Sort.by("id")).stream().map(VehiculoResponse::from).toList();
    }

    @Transactional
    public VehiculoResponse crear(AdminVehiculoRequest datos) {
        String placa = normalizarPlaca(datos.placa());
        validarImagen(datos.imagen());
        if (vehiculos.existsByPlacaIgnoreCase(placa)) throw conflictoPlaca();
        return VehiculoResponse.from(vehiculos.saveAndFlush(new Vehiculo(datos.marca().trim(), datos.modelo().trim(),
                datos.categoria(), placa, datos.precioDiario(), datos.transmision(), datos.imagen().trim(), true)));
    }

    @Transactional
    public VehiculoResponse editar(Long id, AdminVehiculoRequest datos) {
        Vehiculo vehiculo = obtenerBloqueado(id);
        String placa = normalizarPlaca(datos.placa());
        validarImagen(datos.imagen());
        if (vehiculos.existsByPlacaIgnoreCaseAndIdNot(placa, id)) throw conflictoPlaca();
        vehiculo.actualizarDatos(datos.marca().trim(), datos.modelo().trim(), datos.categoria(), placa,
                datos.precioDiario(), datos.transmision(), datos.imagen().trim());
        return VehiculoResponse.from(vehiculos.saveAndFlush(vehiculo));
    }

    @Transactional
    public VehiculoResponse estado(Long id, boolean activo) {
        Vehiculo vehiculo = obtenerBloqueado(id);
        vehiculo.setActivo(activo);
        return VehiculoResponse.from(vehiculo);
    }

    private Vehiculo obtenerBloqueado(Long id) {
        return vehiculos.findByIdParaReservar(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vehículo no encontrado"));
    }

    private String normalizarPlaca(String placa) { return placa.trim().toUpperCase(Locale.ROOT); }

    private ResponseStatusException conflictoPlaca() {
        return new ResponseStatusException(HttpStatus.CONFLICT, "La placa ya está registrada");
    }

    private void validarImagen(String imagen) {
        String valor = imagen.trim();
        if (FOTOS.stream().anyMatch(f -> valor.equals("img/vehiculos/" + f + ".jpg"))) return;
        try {
            URI uri = URI.create(valor);
            if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null && uri.getUserInfo() == null) return;
        } catch (IllegalArgumentException ignored) { }
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona una imagen existente o una URL HTTPS válida");
    }
}
