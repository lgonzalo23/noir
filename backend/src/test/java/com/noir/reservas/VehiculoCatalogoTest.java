package com.noir.reservas;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import com.noir.reservas.model.Vehiculo;
import com.noir.reservas.repository.VehiculoRepository;
import com.noir.reservas.service.DatosDemostracion;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class VehiculoCatalogoTest {

    @Value("${local.server.port}")
    private int port;

    @Autowired
    private VehiculoRepository repository;

    @Autowired
    private DatosDemostracion datosDemostracion;

    @Test
    void listaNueveVehiculosConTresPorCategoria() throws Exception {
        HttpResponse<String> response = get("/api/vehiculos");
        assertEquals(200, response.statusCode());
        JsonNode vehiculos = json(response);
        assertEquals(9, vehiculos.size());
        for (String categoria : new String[]{"Sedán", "SUV", "Pickup"}) {
            int cantidad = 0;
            for (JsonNode vehiculo : vehiculos) {
                if (categoria.equals(vehiculo.get("categoria").asString())) {
                    cantidad++;
                }
                assertTrue(vehiculo.get("activo").asBoolean());
                assertTrue(vehiculo.get("precioDiario").decimalValue().signum() > 0);
                assertFalse(vehiculo.get("placa").asString().isBlank());
                assertFalse(vehiculo.get("transmision").asString().isBlank());
            }
            assertEquals(3, cantidad);
        }
    }

    @Test
    void filtraMarcaSinDistinguirMayusculas() throws Exception {
        JsonNode vehiculos = json(get("/api/vehiculos?marca=toyota"));
        assertEquals(3, vehiculos.size());
        for (JsonNode vehiculo : vehiculos) {
            assertEquals("Toyota", vehiculo.get("marca").asString());
        }
    }

    @Test
    void combinaCategoriaMarcaYLimitesInclusivosDePrecio() throws Exception {
        JsonNode vehiculos = json(get("/api/vehiculos?marca=Toyota&categoria=suv&precioMin=280&precioMax=280"));
        assertEquals(1, vehiculos.size());
        assertEquals("RAV4", vehiculos.get(0).get("modelo").asString());
        assertEquals(0, new BigDecimal("280.00").compareTo(vehiculos.get(0).get("precioDiario").decimalValue()));
    }

    @Test
    void aceptaCategoriaConTildeYFiltraPrecioPorSeparado() throws Exception {
        assertEquals(3, json(get("/api/vehiculos?categoria=Sed%C3%A1n")).size());
        assertEquals(4, json(get("/api/vehiculos?precioMin=300")).size());
        assertEquals(3, json(get("/api/vehiculos?precioMax=200")).size());
    }

    @Test
    void devuelveListaVaciaSinCoincidencias() throws Exception {
        HttpResponse<String> response = get("/api/vehiculos?marca=Inexistente");
        assertEquals(200, response.statusCode());
        assertEquals(0, json(response).size());
    }

    @Test
    void devuelveDetallePorId() throws Exception {
        long id = json(get("/api/vehiculos?marca=Mazda")).get(0).get("id").asLong();
        HttpResponse<String> response = get("/api/vehiculos/" + id);
        assertEquals(200, response.statusCode());
        assertEquals("CX-5", json(response).get("modelo").asString());
    }

    @Test
    void devuelve404ParaIdInexistente() throws Exception {
        assertEquals(404, get("/api/vehiculos/9223372036854775807").statusCode());
    }

    @Test
    void rechazaFiltrosInvalidos() throws Exception {
        for (String filtro : new String[]{"precioMin=-1", "precioMax=-1", "precioMin=abc",
                "precioMin=300&precioMax=100", "precioMax=1.001", "precioMin=10000000000"}) {
            assertEquals(400, get("/api/vehiculos?" + filtro).statusCode(), filtro);
        }
    }

    @Test
    void excluyeVehiculosInactivosDeListaYDetalle() throws Exception {
        Vehiculo inactivo = repository.saveAndFlush(new Vehiculo("Prueba", "Inactivo", "SUV", "TEST-INACTIVO",
                new BigDecimal("150.00"), "Manual", "/images/vehiculos/suv.svg", false));
        try {
            assertEquals(0, json(get("/api/vehiculos?marca=Prueba")).size());
            assertEquals(404, get("/api/vehiculos/" + inactivo.getId()).statusCode());
        } finally {
            repository.deleteById(inactivo.getId());
        }
    }

    @Test
    void cargaDemoEsIdempotente() {
        datosDemostracion.run(new DefaultApplicationArguments(new String[0]));
        assertEquals(9, repository.count());
    }

    @Test
    void imagenesDelCatalogoSonRecursosExistentes() throws Exception {
        for (String imagen : new String[]{"sedan", "suv", "pickup"}) {
            HttpResponse<String> response = get("/images/vehiculos/" + imagen + ".svg");
            assertEquals(200, response.statusCode());
            assertTrue(response.headers().firstValue("Content-Type").orElse("").startsWith("image/svg+xml"));
        }
    }

    private JsonNode json(HttpResponse<String> response) {
        assertEquals(200, response.statusCode());
        return JsonMapper.builder().build().readTree(response.body());
    }

    private HttpResponse<String> get(String path) throws Exception {
        try (HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build()) {
            return client.send(HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .timeout(Duration.ofSeconds(5)).GET().build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
