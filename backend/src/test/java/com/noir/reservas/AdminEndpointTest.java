package com.noir.reservas;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import com.noir.reservas.model.*;
import com.noir.reservas.repository.*;
import com.noir.reservas.security.JwtService;
import com.noir.reservas.service.AdminUsuarioService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "spring.datasource.url=jdbc:h2:mem:admin_test;DB_CLOSE_DELAY=-1")
@ActiveProfiles("test")
class AdminEndpointTest {
    @Value("${local.server.port}") private int port;
    @Autowired private VehiculoRepository vehiculos;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private ReservaRepository reservas;
    @Autowired private JwtService jwt;
    @Autowired private BCryptPasswordEncoder encoder;
    @Autowired private AdminUsuarioService usuarioService;
    private final JsonMapper mapper = JsonMapper.builder().build();
    private Usuario admin;
    private Usuario cliente;
    private Vehiculo vehiculo;
    private String adminToken;
    private String clienteToken;
    private LocalDate hoy;

    @BeforeEach void preparar() {
        String hash = encoder.encode("Password-test-123");
        admin = usuarios.saveAndFlush(new Usuario("Administrador", "admin@example.test", hash, Rol.ADMIN));
        cliente = usuarios.saveAndFlush(new Usuario("Cliente", "cliente@example.test", hash, Rol.CLIENTE));
        adminToken = jwt.crearToken(admin.getId()); clienteToken = jwt.crearToken(cliente.getId());
        vehiculo = vehiculos.findAll().getFirst();
        hoy = LocalDate.now(ZoneId.of("America/Lima"));
    }
    @AfterEach void limpiar() {
        reservas.deleteAll(); usuarios.deleteAll();
        vehiculos.deleteAll(vehiculos.findAll().stream().filter(v -> !v.getPlaca().startsWith("DEMO-")).toList());
        // Restaurar vehículo de demostración si una prueba modificó sus datos.
        if (!vehiculos.findById(vehiculo.getId()).orElseThrow().isActivo()) {
            Vehiculo original = vehiculos.findById(vehiculo.getId()).orElseThrow(); original.setActivo(true); vehiculos.saveAndFlush(original);
        }
    }

    @Test void endpointsAdministrativosRechazanClienteYAnonimo() throws Exception {
        for (String path : List.of("/dashboard", "/vehiculos", "/usuarios", "/reservas")) {
            assertEquals(401, enviar("GET", path, null, null).statusCode());
            assertEquals(403, enviar("GET", path, null, clienteToken).statusCode());
            assertEquals(200, enviar("GET", path, null, adminToken).statusCode());
        }
        for (String token : new String[]{null, clienteToken}) {
            int status = token == null ? 401 : 403;
            assertEquals(status, enviar("POST", "/vehiculos", datos("TEST-SEG"), token).statusCode());
            assertEquals(status, enviar("PUT", "/vehiculos/1", datos("TEST-SEG"), token).statusCode());
            assertEquals(status, enviar("PATCH", "/vehiculos/1/estado", Map.of("activo", false), token).statusCode());
            assertEquals(status, enviar("PATCH", "/usuarios/1/estado", Map.of("activo", false), token).statusCode());
            assertEquals(status, enviar("PATCH", "/reservas/1/cancelar", null, token).statusCode());
        }
    }

    @Test void creaYEditaVehiculoSinCambiarEstadoNiIdentidad() throws Exception {
        var creada = enviar("POST", "/vehiculos", datos("test-nuevo"), adminToken);
        assertEquals(201, creada.statusCode()); long id = json(creada).get("id").asLong();
        assertEquals("TEST-NUEVO", json(creada).get("placa").asString());
        var cambios = new HashMap<>(datos("TEST-NUEVO")); cambios.put("modelo", "Editado"); cambios.put("precioDiario", "145.50");
        var editada = enviar("PUT", "/vehiculos/" + id, cambios, adminToken);
        assertEquals(200, editada.statusCode()); assertEquals("Editado", json(editada).get("modelo").asString());
        assertEquals(new BigDecimal("145.50"), vehiculos.findById(id).orElseThrow().getPrecioDiario());
        assertTrue(vehiculos.findById(id).orElseThrow().isActivo());
    }

    @Test void validaPlacaUnicaYPreciosPositivos() throws Exception {
        assertEquals(201, enviar("POST", "/vehiculos", datos("TEST-UNICO"), adminToken).statusCode());
        assertEquals(409, enviar("POST", "/vehiculos", datos("test-unico"), adminToken).statusCode());
        for (String precio : List.of("0", "-1", "1.001")) {
            var body = new HashMap<>(datos("TEST-PRECIO")); body.put("precioDiario", precio);
            assertEquals(400, enviar("POST", "/vehiculos", body, adminToken).statusCode());
        }
        var vacio = new HashMap<>(datos("TEST-VACIO")); vacio.put("marca", " ");
        assertEquals(400, enviar("POST", "/vehiculos", vacio, adminToken).statusCode());
        assertEquals(409, enviar("PUT", "/vehiculos/" + vehiculo.getId(), datos("TEST-UNICO"), adminToken).statusCode());
    }

    @Test void validaImagenLocalOHttps() throws Exception {
        for (String imagen : List.of("http://example.test/foto.jpg", "javascript:alert(1)", "img/../../.env", "https://", "https://user:password@example.test/a.jpg")) {
            var body = new HashMap<>(datos("TEST-IMG")); body.put("imagen", imagen);
            assertEquals(400, enviar("POST", "/vehiculos", body, adminToken).statusCode());
        }
        var body = new HashMap<>(datos("TEST-HTTPS")); body.put("imagen", "https://example.test/foto.jpg");
        assertEquals(201, enviar("POST", "/vehiculos", body, adminToken).statusCode());
    }

    @Test void desactivarVehiculoConservaHistorialYBloqueaReservasNuevas() throws Exception {
        Reserva existente = guardarReserva(hoy.plusDays(10));
        assertEquals(200, enviar("PATCH", "/vehiculos/" + vehiculo.getId() + "/estado", Map.of("activo", false), adminToken).statusCode());
        assertTrue(reservas.existsById(existente.getId()));
        assertTrue(json(enviar("GET", "/vehiculos", null, adminToken)).size() >= 9);
        var body = Map.of("vehiculoId", vehiculo.getId(), "fechaInicio", hoy.plusDays(20).toString(), "fechaFin", hoy.plusDays(22).toString());
        assertEquals(404, request("POST", "/api/reservas", body, clienteToken).statusCode());
        assertEquals(200, enviar("PATCH", "/vehiculos/" + vehiculo.getId() + "/estado", Map.of("activo", true), adminToken).statusCode());
        assertEquals(201, request("POST", "/api/reservas", body, clienteToken).statusCode());
    }

    @Test void listaYConsultaUsuariosSinPasswordNiHashes() throws Exception {
        var lista = enviar("GET", "/usuarios", null, adminToken);
        assertEquals(200, lista.statusCode()); assertEquals(2, json(lista).size());
        var detalle = enviar("GET", "/usuarios/" + cliente.getId(), null, adminToken);
        assertEquals("cliente@example.test", json(detalle).get("correo").asString());
        assertFalse(lista.body().contains("password")); assertFalse(detalle.body().contains(cliente.getPasswordHash()));
    }

    @Test void cambiaEstadoDeClienteYElTokenDejaDeFuncionar() throws Exception {
        String path = "/usuarios/" + cliente.getId() + "/estado";
        assertEquals(200, enviar("PATCH", path, Map.of("activo", false), adminToken).statusCode());
        assertEquals(401, request("GET", "/api/auth/perfil", null, clienteToken).statusCode());
        assertEquals(200, enviar("PATCH", path, Map.of("activo", true), adminToken).statusCode());
        assertEquals(200, request("GET", "/api/auth/perfil", null, clienteToken).statusCode());
    }

    @Test void noPermiteDesactivarLaCuentaPropia() throws Exception {
        assertEquals(409, enviar("PATCH", "/usuarios/" + admin.getId() + "/estado", Map.of("activo", false), adminToken).statusCode());
        assertTrue(usuarios.findById(admin.getId()).orElseThrow().isActivo());
    }

    @Test void protegeUltimoAdministradorActivoInclusoEnLaCapaDeServicio() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> usuarioService.estado(admin.getId(), false, Long.MAX_VALUE));
        assertEquals(409, error.getStatusCode().value());
        assertTrue(usuarios.findById(admin.getId()).orElseThrow().isActivo());
    }

    @Test void puedeDesactivarOtroAdministradorSiQuedaUnoActivo() throws Exception {
        Usuario otro = usuarios.saveAndFlush(new Usuario("Otro admin", "otro@example.test", encoder.encode("Password-test-123"), Rol.ADMIN));
        assertEquals(200, enviar("PATCH", "/usuarios/" + otro.getId() + "/estado", Map.of("activo", false), adminToken).statusCode());
        assertEquals(1, usuarios.countByRolAndActivoTrue(Rol.ADMIN));
    }

    @Test void consultaYCancelaReservaAjenaConLasReglasExistentes() throws Exception {
        Reserva reserva = guardarReserva(hoy.plusDays(2));
        var detalle = enviar("GET", "/reservas/" + reserva.getId(), null, adminToken);
        assertEquals(200, detalle.statusCode()); assertEquals("Cliente", json(detalle).get("clienteNombre").asString());
        assertEquals(1, json(enviar("GET", "/reservas", null, adminToken)).size());
        String path = "/reservas/" + reserva.getId() + "/cancelar";
        assertEquals(200, enviar("PATCH", path, null, adminToken).statusCode());
        assertEquals(EstadoReserva.CANCELADA, reservas.findById(reserva.getId()).orElseThrow().getEstado());
        assertEquals(409, enviar("PATCH", path, null, adminToken).statusCode());
        var cotizar = Map.of("vehiculoId", vehiculo.getId(), "fechaInicio", hoy.plusDays(2).toString(), "fechaFin", hoy.plusDays(5).toString());
        assertEquals(200, request("POST", "/api/reservas/cotizar", cotizar, null).statusCode());
    }

    @Test void noCancelaReservasCuyoInicioYaPaso() throws Exception {
        Reserva reserva = guardarReserva(hoy.minusDays(1));
        assertEquals(409, enviar("PATCH", "/reservas/" + reserva.getId() + "/cancelar", null, adminToken).statusCode());
        assertEquals(EstadoReserva.CONFIRMADA, reservas.findById(reserva.getId()).orElseThrow().getEstado());
    }

    @Test void dashboardDevuelveConteosRealesYCincoReservasRecientes() throws Exception {
        for (int i = 0; i < 7; i++) {
            Reserva reserva = guardarReserva(hoy.plusDays(10 + i * 4));
            if (i < 2) { reserva.cancelar(); reservas.saveAndFlush(reserva); }
        }
        var datos = json(enviar("GET", "/dashboard", null, adminToken));
        assertEquals(vehiculos.count(), datos.get("totalVehiculos").asLong());
        assertEquals(vehiculos.countByActivoTrue(), datos.get("vehiculosActivos").asLong());
        assertEquals(1, datos.get("totalClientes").asLong());
        assertEquals(5, datos.get("reservasConfirmadas").asLong()); assertEquals(2, datos.get("reservasCanceladas").asLong());
        assertEquals(5, datos.get("reservasRecientes").size());
        var recientes = datos.get("reservasRecientes");
        assertTrue(recientes.get(0).get("id").asLong() > recientes.get(4).get("id").asLong());
    }

    @Test void recursosInexistentesYEstadoNuloDevuelvenErroresApropiados() throws Exception {
        assertEquals(404, enviar("GET", "/usuarios/" + Long.MAX_VALUE, null, adminToken).statusCode());
        assertEquals(404, enviar("GET", "/reservas/" + Long.MAX_VALUE, null, adminToken).statusCode());
        assertEquals(404, enviar("PUT", "/vehiculos/" + Long.MAX_VALUE, datos("TEST-404"), adminToken).statusCode());
        assertEquals(400, enviar("PATCH", "/usuarios/" + cliente.getId() + "/estado", Map.of(), adminToken).statusCode());
    }

    private Map<String, Object> datos(String placa) {
        return Map.of("marca", "Prueba", "modelo", "Admin", "categoria", "SUV", "placa", placa,
                "precioDiario", "120.50", "transmision", "Automática", "imagen", "img/vehiculos/toyota-rav4.jpg");
    }
    private Reserva guardarReserva(LocalDate inicio) {
        return reservas.saveAndFlush(new Reserva(cliente, vehiculo, inicio, inicio.plusDays(3),
                vehiculo.getPrecioDiario(), vehiculo.getPrecioDiario().multiply(BigDecimal.valueOf(3))));
    }
    private JsonNode json(HttpResponse<String> response) { assertTrue(response.statusCode() == 200 || response.statusCode() == 201); return mapper.readTree(response.body()); }
    private HttpResponse<String> enviar(String method, String path, Object body, String token) throws Exception {
        return request(method, "/api/admin" + path, body, token);
    }
    private HttpResponse<String> request(String method, String path, Object body, String token) throws Exception {
        try (HttpClient client = HttpClient.newHttpClient()) {
            var req = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).timeout(Duration.ofSeconds(10));
            if (token != null) req.header("Authorization", "Bearer " + token);
            if (body != null) req.header("Content-Type", "application/json");
            return client.send(req.method(method, body == null ? HttpRequest.BodyPublishers.noBody() :
                    HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body))).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
