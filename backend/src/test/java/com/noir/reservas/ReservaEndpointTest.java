package com.noir.reservas;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import com.noir.reservas.model.*;
import com.noir.reservas.repository.*;
import com.noir.reservas.security.JwtService;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(ReservaEndpointTest.RelojPrueba.class)
class ReservaEndpointTest {
    // En UTC ya es 2 de enero, pero en Lima sigue siendo el 1 de enero.
    private static final LocalDate HOY = LocalDate.of(2027, 1, 1);
    private final JsonMapper mapper = JsonMapper.builder().build();
    @Value("${local.server.port}") private int port;
    @Autowired private VehiculoRepository vehiculos;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private ReservaRepository reservas;
    @Autowired private BCryptPasswordEncoder encoder;
    @Autowired private JwtService jwt;
    @Autowired private EntityManager entityManager;
    @Autowired private PlatformTransactionManager transactionManager;
    private Vehiculo vehiculo;
    private Usuario cliente;
    private Usuario otro;
    private String token;
    private String otroToken;

    @TestConfiguration(proxyBeanMethods = false)
    static class RelojPrueba {
        @Bean @Primary
        Clock relojFijo() { return Clock.fixed(Instant.parse("2027-01-02T02:00:00Z"), ZoneOffset.UTC); }
    }

    @BeforeEach
    void preparar() {
        vehiculo = vehiculos.saveAndFlush(new Vehiculo("Prueba", "Reservas", "Sedán", placa(),
                new BigDecimal("123.45"), "Manual", "/images/vehiculos/sedan.svg", true));
        String hash = encoder.encode("Password-pruebas-123");
        cliente = usuarios.saveAndFlush(new Usuario("Cliente", UUID.randomUUID() + "@example.test", hash, Rol.CLIENTE));
        otro = usuarios.saveAndFlush(new Usuario("Otro", UUID.randomUUID() + "@example.test", hash, Rol.CLIENTE));
        token = jwt.crearToken(cliente.getId());
        otroToken = jwt.crearToken(otro.getId());
    }

    @AfterEach
    void limpiar() {
        reservas.deleteAll();
        vehiculos.deleteAll(vehiculos.findAll().stream().filter(v -> v.getPlaca().startsWith("TEST-R-")).toList());
        usuarios.deleteAll();
    }

    @Test
    void cotizacionPublicaCalculaDiasYTotalSinRegistrar() throws Exception {
        var response = enviar("POST", "/api/reservas/cotizar", solicitud(0, 3), null);
        assertEquals(200, response.statusCode());
        assertEquals(3, json(response).get("dias").asLong());
        assertEquals(0, new BigDecimal("370.35").compareTo(json(response).get("total").decimalValue()));
        assertEquals(0, reservas.count());
        // Esta fecha sería pasada en UTC: su aceptación comprueba America/Lima.
        assertEquals("2027-01-01", json(response).get("fechaInicio").asString());
    }

    @Test
    void registraConfirmadaConIdentidadYTarifaDelServidor() throws Exception {
        var body = new HashMap<>(solicitud(1, 4));
        body.put("usuarioId", otro.getId());
        body.put("precioDiario", "0.01");
        body.put("total", "0.03");
        body.put("estado", "CANCELADA");
        var response = enviar("POST", "/api/reservas", body, token);
        assertEquals(201, response.statusCode());
        JsonNode reserva = json(response);
        assertEquals("CONFIRMADA", reserva.get("estado").asString());
        assertEquals(0, new BigDecimal("370.35").compareTo(reserva.get("total").decimalValue()));
        Reserva guardada = reservas.findById(reserva.get("id").asLong()).orElseThrow();
        assertEquals(cliente.getId(), guardada.getUsuario().getId());
        assertEquals(new BigDecimal("123.45"), guardada.getPrecioDiario());
        assertFalse(response.body().contains("password"));
    }

    @Test
    void rechazaFechasPasadasIgualesEInvertidas() throws Exception {
        for (int[] fechas : new int[][]{{-1, 1}, {1, 1}, {3, 1}}) {
            assertEquals(400, enviar("POST", "/api/reservas/cotizar", solicitud(fechas[0], fechas[1]), null).statusCode());
            assertEquals(400, enviar("POST", "/api/reservas", solicitud(fechas[0], fechas[1]), token).statusCode());
        }
        assertEquals(400, enviar("POST", "/api/reservas/cotizar", Map.of(), null).statusCode());
        assertEquals(400, enviar("POST", "/api/reservas", Map.of("vehiculoId", -1), token).statusCode());
        var invalido = new HashMap<>(solicitud(1, 2));
        invalido.put("fechaInicio", "no-es-fecha");
        assertEquals(400, enviar("POST", "/api/reservas/cotizar", invalido, null).statusCode());
        assertEquals(0, reservas.count());
    }

    @Test
    void rechazaVehiculoInexistenteOInactivo() throws Exception {
        Vehiculo inactivo = vehiculos.saveAndFlush(new Vehiculo("Prueba", "Inactivo", "SUV", placa(),
                new BigDecimal("100.00"), "Manual", "/images/vehiculos/suv.svg", false));
        for (long id : new long[]{Long.MAX_VALUE, inactivo.getId()}) {
            var body = new HashMap<>(solicitud(1, 3));
            body.put("vehiculoId", id);
            assertEquals(404, enviar("POST", "/api/reservas/cotizar", body, null).statusCode());
            assertEquals(404, enviar("POST", "/api/reservas", body, token).statusCode());
        }
    }

    @Test
    void rechazaTodosLosTiposDeSolapamiento() throws Exception {
        crear(10, 13);
        for (int[] fechas : new int[][]{{10, 13}, {11, 12}, {9, 14}, {9, 11}, {12, 14}}) {
            var body = solicitud(fechas[0], fechas[1]);
            assertEquals(409, enviar("POST", "/api/reservas/cotizar", body, null).statusCode());
            assertEquals(409, enviar("POST", "/api/reservas", body, otroToken).statusCode());
        }
        assertEquals(1, reservas.count());
    }

    @Test
    void permiteReservasConsecutivasYReservasEnOtroVehiculo() throws Exception {
        crear(10, 13);
        crear(8, 10);
        crear(13, 15);
        Vehiculo distinto = vehiculos.saveAndFlush(new Vehiculo("Otro", "Libre", "SUV", placa(),
                new BigDecimal("200.00"), "Manual", "/images/vehiculos/suv.svg", true));
        var body = new HashMap<>(solicitud(10, 13));
        body.put("vehiculoId", distinto.getId());
        assertEquals(201, enviar("POST", "/api/reservas", body, token).statusCode());
        assertEquals(4, reservas.count());
    }

    @Test
    void cancelaYRecuperaDisponibilidadSinBorrarHistorial() throws Exception {
        long id = crear(0, 3);
        var cancelada = enviar("PATCH", "/api/reservas/" + id + "/cancelar", null, token);
        assertEquals(200, cancelada.statusCode());
        assertEquals("CANCELADA", json(cancelada).get("estado").asString());
        assertEquals(409, enviar("PATCH", "/api/reservas/" + id + "/cancelar", null, token).statusCode());
        assertEquals(200, enviar("POST", "/api/reservas/cotizar", solicitud(0, 3), null).statusCode());
        crear(0, 3);
        assertEquals(2, reservas.count());
        assertEquals(EstadoReserva.CANCELADA, reservas.findById(id).orElseThrow().getEstado());
    }

    @Test
    void noPermiteCancelarUnaReservaYaIniciadaEnDiasPasados() throws Exception {
        Reserva pasada = reservas.saveAndFlush(new Reserva(cliente, vehiculo, HOY.minusDays(1), HOY.plusDays(2),
                vehiculo.getPrecioDiario(), new BigDecimal("370.35")));
        assertEquals(409, enviar("PATCH", "/api/reservas/" + pasada.getId() + "/cancelar", null, token).statusCode());
        assertEquals(EstadoReserva.CONFIRMADA, reservas.findById(pasada.getId()).orElseThrow().getEstado());
    }

    @Test
    void consultaSoloReservasPropiasYDevuelve404ParaAjenas() throws Exception {
        long id = crear(2, 5);
        assertEquals(200, enviar("GET", "/api/reservas/" + id, null, token).statusCode());
        var lista = enviar("GET", "/api/reservas/mis-reservas", null, token);
        assertEquals(200, lista.statusCode());
        assertEquals(1, json(lista).size());
        assertEquals(id, json(lista).get(0).get("id").asLong());
        assertEquals(0, json(enviar("GET", "/api/reservas/mis-reservas", null, otroToken)).size());
        assertEquals(404, enviar("GET", "/api/reservas/" + id, null, otroToken).statusCode());
        assertEquals(404, enviar("PATCH", "/api/reservas/" + id + "/cancelar", null, otroToken).statusCode());
        assertEquals(404, enviar("GET", "/api/reservas/" + Long.MAX_VALUE, null, token).statusCode());
        assertEquals(404, enviar("PATCH", "/api/reservas/" + Long.MAX_VALUE + "/cancelar", null, token).statusCode());
    }

    @Test
    void operacionesPropiasExigenAutenticacionYRolCliente() throws Exception {
        Usuario admin = usuarios.saveAndFlush(new Usuario("Admin", UUID.randomUUID() + "@example.test",
                encoder.encode("Password-pruebas-123"), Rol.ADMIN));
        String adminToken = jwt.crearToken(admin.getId());
        for (String auth : new String[]{null, adminToken}) {
            int esperado = auth == null ? 401 : 403;
            assertEquals(esperado, enviar("POST", "/api/reservas", solicitud(1, 3), auth).statusCode());
            assertEquals(esperado, enviar("GET", "/api/reservas/mis-reservas", null, auth).statusCode());
            assertEquals(esperado, enviar("GET", "/api/reservas/1", null, auth).statusCode());
            assertEquals(esperado, enviar("PATCH", "/api/reservas/1/cancelar", null, auth).statusCode());
        }
        assertEquals(200, enviar("POST", "/api/reservas/cotizar", solicitud(1, 3), adminToken).statusCode());
    }

    @Test
    void conservaPrecioAplicadoAunqueCambieElCatalogo() throws Exception {
        long id = crear(1, 4);
        new TransactionTemplate(transactionManager).executeWithoutResult(status -> entityManager.createQuery(
                "update Vehiculo v set v.precioDiario = :precio where v.id = :id")
                .setParameter("precio", new BigDecimal("200.00")).setParameter("id", vehiculo.getId()).executeUpdate());
        var guardada = json(enviar("GET", "/api/reservas/" + id, null, token));
        assertEquals(0, new BigDecimal("123.45").compareTo(guardada.get("precioDiario").decimalValue()));
        assertEquals(0, new BigDecimal("370.35").compareTo(guardada.get("total").decimalValue()));
        var cotizacion = json(enviar("POST", "/api/reservas/cotizar", solicitud(4, 7), null));
        assertEquals(0, new BigDecimal("600.00").compareTo(cotizacion.get("total").decimalValue()));
    }

    @Test
    void dosSolicitudesConcurrentesSoloConfirmanUnaReserva() throws Exception {
        CountDownLatch listas = new CountDownLatch(2);
        CountDownLatch salida = new CountDownLatch(1);
        try (ExecutorService executor = Executors.newFixedThreadPool(2)) {
            Callable<Integer> solicitud = () -> {
                listas.countDown();
                assertTrue(salida.await(5, TimeUnit.SECONDS));
                return enviar("POST", "/api/reservas", solicitud(10, 13), token).statusCode();
            };
            Future<Integer> primera = executor.submit(solicitud);
            Future<Integer> segunda = executor.submit(solicitud);
            assertTrue(listas.await(5, TimeUnit.SECONDS));
            salida.countDown();
            var resultados = new ArrayList<>(List.of(primera.get(15, TimeUnit.SECONDS), segunda.get(15, TimeUnit.SECONDS)));
            Collections.sort(resultados);
            assertEquals(List.of(201, 409), resultados);
        }
        assertEquals(1, reservas.count());
        assertEquals(EstadoReserva.CONFIRMADA, reservas.findAll().getFirst().getEstado());
    }

    private String placa() { return "TEST-R-" + UUID.randomUUID().toString().substring(0, 8); }

    private Map<String, Object> solicitud(int inicio, int fin) {
        return Map.of("vehiculoId", vehiculo.getId(), "fechaInicio", HOY.plusDays(inicio).toString(),
                "fechaFin", HOY.plusDays(fin).toString());
    }

    private long crear(int inicio, int fin) throws Exception {
        var response = enviar("POST", "/api/reservas", solicitud(inicio, fin), token);
        assertEquals(201, response.statusCode(), response.body());
        return json(response).get("id").asLong();
    }

    private JsonNode json(HttpResponse<String> response) { return mapper.readTree(response.body()); }

    private HttpResponse<String> enviar(String method, String path, Object body, String auth) throws Exception {
        try (HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build()) {
            var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .timeout(Duration.ofSeconds(12));
            if (auth != null) builder.header("Authorization", "Bearer " + auth);
            if (body != null) builder.header("Content-Type", "application/json");
            return client.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body))).build(),
                    HttpResponse.BodyHandlers.ofString());
        }
    }
}
