package com.noir.reservas.service;

import java.math.BigDecimal;
import java.util.List;

import com.noir.reservas.model.Vehiculo;
import com.noir.reservas.repository.VehiculoRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@ConditionalOnProperty(name = "noir.catalogo.demo-enabled", havingValue = "true")
public class DatosDemostracion implements ApplicationRunner {

    private final VehiculoRepository repository;

    public DatosDemostracion(VehiculoRepository repository) {
        this.repository = repository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<Vehiculo> vehiculos = List.of(
                vehiculo("Toyota", "Corolla", "Sedán", "DEMO-001", "200.00", "Automática", "sedan"),
                vehiculo("Hyundai", "Elantra", "Sedán", "DEMO-002", "190.00", "Automática", "sedan"),
                vehiculo("Kia", "Cerato", "Sedán", "DEMO-003", "180.00", "Manual", "sedan"),
                vehiculo("Hyundai", "Tucson", "SUV", "DEMO-004", "250.00", "Automática", "suv"),
                vehiculo("Mazda", "CX-5", "SUV", "DEMO-005", "300.00", "Automática", "suv"),
                vehiculo("Toyota", "RAV4", "SUV", "DEMO-006", "280.00", "Automática", "suv"),
                vehiculo("Toyota", "Hilux", "Pickup", "DEMO-007", "320.00", "Manual", "pickup"),
                vehiculo("Ford", "Ranger", "Pickup", "DEMO-008", "350.00", "Automática", "pickup"),
                vehiculo("Nissan", "Frontier", "Pickup", "DEMO-009", "310.00", "Manual", "pickup"));

        // Por placa, sin duplicar ni sobrescribir cambios al reiniciar la aplicación.
        for (Vehiculo vehiculo : vehiculos) {
            if (!repository.existsByPlaca(vehiculo.getPlaca())) {
                repository.save(vehiculo);
            }
        }
    }

    private Vehiculo vehiculo(String marca, String modelo, String categoria, String placa,
                              String precio, String transmision, String imagen) {
        return new Vehiculo(marca, modelo, categoria, placa, new BigDecimal(precio),
                transmision, "/images/vehiculos/" + imagen + ".svg", true);
    }
}
