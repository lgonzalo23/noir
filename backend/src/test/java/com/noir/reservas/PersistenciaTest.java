package com.noir.reservas;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.noir.reservas.model.*;
import com.noir.reservas.repository.*;
import jakarta.persistence.EntityManager;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Transactional
class PersistenciaTest {

    @Autowired private UsuarioRepository usuarios;
    @Autowired private VehiculoRepository vehiculos;
    @Autowired private ReservaRepository reservas;
    @Autowired private EntityManager entityManager;
    @Autowired private Validator validator;

    @Test
    void persisteRelacionesEnumsEImportesExactos() {
        Usuario usuario = usuarios.save(new Usuario("Cliente de prueba", "cliente@example.test",
                "hash-ficticio-solo-para-pruebas", Rol.CLIENTE));
        Vehiculo vehiculo = vehiculos.save(new Vehiculo("Prueba", "Decimal", "Sedán", "TEST-DECIMAL",
                new BigDecimal("123.45"), "Manual", "/images/vehiculos/sedan.svg", true));
        Reserva reserva = reservas.saveAndFlush(new Reserva(usuario, vehiculo,
                LocalDate.of(2027, 1, 10), LocalDate.of(2027, 1, 13),
                vehiculo.getPrecioDiario(), new BigDecimal("370.35")));
        Long id = reserva.getId();
        entityManager.clear();

        Reserva guardada = reservas.findById(id).orElseThrow();
        assertEquals(usuario.getId(), guardada.getUsuario().getId());
        assertEquals(vehiculo.getId(), guardada.getVehiculo().getId());
        assertEquals(Rol.CLIENTE, guardada.getUsuario().getRol());
        assertEquals(EstadoReserva.CONFIRMADA, guardada.getEstado());
        assertEquals(new BigDecimal("123.45"), guardada.getPrecioDiario());
        assertEquals(new BigDecimal("370.35"), guardada.getTotal());
    }

    @Test
    void validaDatosObligatoriosYPreciosPositivos() {
        Vehiculo invalido = new Vehiculo("", "Modelo", "SUV", "TEST-INVALIDO",
                new BigDecimal("-1.00"), "Manual", "/images/vehiculos/suv.svg", true);
        var errores = validator.validate(invalido);
        assertTrue(errores.stream().anyMatch(e -> e.getPropertyPath().toString().equals("marca")));
        assertTrue(errores.stream().anyMatch(e -> e.getPropertyPath().toString().equals("precioDiario")));
    }

    @Test
    void placaDuplicadaEsRechazadaPorLaBaseDeDatos() {
        Vehiculo existente = vehiculos.findAll().getFirst();
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class,
                () -> vehiculos.saveAndFlush(new Vehiculo("Prueba", "Duplicado", "SUV", existente.getPlaca(),
                        new BigDecimal("100.00"), "Manual", "/images/vehiculos/suv.svg", true)));
    }
}
