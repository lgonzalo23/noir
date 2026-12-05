package com.noir.reservas;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

import com.noir.reservas.config.JwtProperties;
import com.noir.reservas.model.Rol;
import com.noir.reservas.model.Usuario;
import com.noir.reservas.repository.UsuarioRepository;
import com.noir.reservas.service.AdministradorInicial;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(AuthTest.RutasSoloParaPruebas.class)
class AuthTest {
    private static final String PASSWORD = "Prueba-segura-123";
    private final JsonMapper mapper = JsonMapper.builder().build();
    @Value("${local.server.port}") private int port;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private BCryptPasswordEncoder encoder;
    @Autowired private JwtProperties jwtProperties;
    @Autowired private Validator validator;

    // Estos endpoints existen solo en tests; no se implementa el módulo administrativo.
    @RestController
    static class RutasSoloParaPruebas {
        @GetMapping("/api/admin/prueba")
        Map<String, String> admin() { return Map.of("resultado", "admin"); }
        @GetMapping("/api/protegido/prueba")
        Map<String, String> protegido() { return Map.of("resultado", "autenticado"); }
    }

    @Test
    void registroAsignaClienteYGuardaBCryptSinExponerPassword() throws Exception {
        String correo = correo();
        var response = post("/api/auth/registro", Map.of("nombre", "Cliente", "correo", correo,
                "password", PASSWORD, "rol", "ADMIN", "activo", false));
        assertEquals(201, response.statusCode());
        JsonNode body = json(response);
        assertEquals("CLIENTE", body.get("rol").asString());
        assertTrue(body.get("activo").asBoolean());
        assertSinPassword(response);
        Usuario guardado = usuarios.findByCorreoIgnoreCase(correo).orElseThrow();
        assertNotEquals(PASSWORD, guardado.getPasswordHash());
        assertTrue(encoder.matches(PASSWORD, guardado.getPasswordHash()));
        assertFalse(mapper.writeValueAsString(guardado).contains(guardado.getPasswordHash()));
    }

    @Test
    void loginYPerfilConTokenSinCrearSesion() throws Exception {
        String correo = registrar();
        var response = login(correo.toUpperCase(), PASSWORD);
        assertEquals(200, response.statusCode());
        assertSinPassword(response);
        assertEquals("Bearer", json(response).get("tipo").asString());
        assertEquals(3600, json(response).get("expiresIn").asLong());
        assertTrue(response.headers().allValues("Set-Cookie").isEmpty());
        var perfil = get("/api/auth/perfil", token(response));
        assertEquals(200, perfil.statusCode());
        assertEquals(correo, json(perfil).get("correo").asString());
        assertSinPassword(perfil);
        assertTrue(perfil.headers().allValues("Set-Cookie").isEmpty());
    }

    @Test
    void correoDuplicadoIgnoraMayusculas() throws Exception {
        String correo = registrar();
        var response = post("/api/auth/registro", Map.of("nombre", "Otro", "correo", correo.toUpperCase(),
                "password", PASSWORD));
        assertEquals(409, response.statusCode());
        assertEquals(409, json(response).get("status").asInt());
        assertSinPassword(response);
    }

    @Test
    void validaNombreCorreoYPassword() throws Exception {
        for (var datos : java.util.List.of(
                Map.of("nombre", "", "correo", correo(), "password", PASSWORD),
                Map.of("nombre", "Cliente", "correo", "correo-invalido", "password", PASSWORD),
                Map.of("nombre", "Cliente", "correo", correo(), "password", "corta"),
                Map.of("nombre", "Cliente", "correo", correo(), "password", "á".repeat(40)))) {
            var response = post("/api/auth/registro", datos);
            assertEquals(400, response.statusCode());
            assertEquals(400, json(response).get("status").asInt());
            assertFalse(response.body().contains(datos.get("password")));
        }
        assertEquals(400, request("POST", "/api/auth/registro", "{", null, null).statusCode());
        assertEquals(400, post("/api/auth/login", Map.of("correo", "mal", "password", PASSWORD)).statusCode());
    }

    @Test
    void passwordIncorrectoYUsuarioInexistenteResponden401() throws Exception {
        String correo = registrar();
        var incorrecto = login(correo, "Otra-password-123");
        var inexistente = login(correo(), PASSWORD);
        assertEquals(401, incorrecto.statusCode());
        assertEquals(401, inexistente.statusCode());
        assertEquals(json(incorrecto).get("mensaje"), json(inexistente).get("mensaje"));
        assertSinPassword(incorrecto);
    }

    @Test
    void usuarioInactivoNoPuedeIniciarSesionNiReutilizarToken() throws Exception {
        String correo = registrar();
        String token = token(login(correo, PASSWORD));
        Usuario usuario = usuarios.findByCorreoIgnoreCase(correo).orElseThrow();
        usuario.setActivo(false);
        usuarios.saveAndFlush(usuario);
        assertEquals(401, login(correo, PASSWORD).statusCode());
        assertEquals(401, get("/api/auth/perfil", token).statusCode());
    }

    @Test
    void perfilExigeTokenYRechazaTokensInvalidos() throws Exception {
        assertEquals(401, get("/api/auth/perfil", null).statusCode());
        assertEquals(401, get("/api/auth/perfil", "no-es-jwt").statusCode());
        String token = token(login(registrar(), PASSWORD));
        String[] partes = token.split("\\.");
        partes[1] = java.util.Base64.getUrlEncoder().withoutPadding()
                .encodeToString("{\"sub\":\"1\"}".getBytes(java.nio.charset.StandardCharsets.UTF_8));
        assertEquals(401, get("/api/auth/perfil", String.join(".", partes)).statusCode());
    }

    @Test
    void tokenExpiradoEsRechazado() throws Exception {
        Usuario usuario = usuarios.findByCorreoIgnoreCase(registrar()).orElseThrow();
        String expirado = Jwts.builder().issuer("noir-reservas").subject(usuario.getId().toString())
                .expiration(Date.from(Instant.now().minusSeconds(60)))
                .signWith(Keys.hmacShaKeyFor(Decoders.BASE64.decode(jwtProperties.secret())), Jwts.SIG.HS256)
                .compact();
        assertEquals(401, get("/api/auth/perfil", expirado).statusCode());
    }

    @Test
    void soloAdminAccedeARutasAdministrativas() throws Exception {
        String clienteToken = token(login(registrar(), PASSWORD));
        String correoAdmin = correo();
        usuarios.saveAndFlush(new Usuario("Admin", correoAdmin, encoder.encode(PASSWORD), Rol.ADMIN));
        String adminToken = token(login(correoAdmin, PASSWORD));
        assertEquals(401, get("/api/admin/prueba", null).statusCode());
        assertEquals(403, get("/api/admin/prueba", clienteToken).statusCode());
        assertEquals(200, get("/api/admin/prueba", adminToken).statusCode());
        assertEquals(200, get("/api/protegido/prueba", clienteToken).statusCode());
    }

    @Test
    void corsPermiteOrigenConfiguradoYRechazaOtros() throws Exception {
        var permitido = request("OPTIONS", "/api/auth/perfil", null, null, "http://localhost:5500");
        assertEquals(200, permitido.statusCode());
        assertEquals("http://localhost:5500", permitido.headers().firstValue("Access-Control-Allow-Origin").orElse(""));
        assertEquals(403, request("OPTIONS", "/api/auth/perfil", null, null, "https://no-permitido.example").statusCode());
    }

    @Test
    void administradorInicialNoSeDuplicaNiSobrescribePassword() {
        String correoAdmin = correo();
        var inicializador = new AdministradorInicial(usuarios, encoder, validator, "Admin", correoAdmin, PASSWORD);
        var args = new DefaultApplicationArguments(new String[0]);
        inicializador.run(args);
        Usuario primero = usuarios.findByCorreoIgnoreCase(correoAdmin).orElseThrow();
        inicializador.run(args);
        Usuario segundo = usuarios.findByCorreoIgnoreCase(correoAdmin).orElseThrow();
        assertEquals(primero.getId(), segundo.getId());
        assertEquals(primero.getPasswordHash(), segundo.getPasswordHash());
        assertEquals(Rol.ADMIN, segundo.getRol());
        assertTrue(encoder.matches(PASSWORD, segundo.getPasswordHash()));
    }

    @Test
    void administradorInicialNoElevaClienteNiAceptaDatosInvalidos() throws Exception {
        String correo = registrar();
        var args = new DefaultApplicationArguments(new String[0]);
        assertThrows(IllegalStateException.class, () -> new AdministradorInicial(usuarios, encoder, validator,
                "Admin", correo, PASSWORD).run(args));
        assertEquals(Rol.CLIENTE, usuarios.findByCorreoIgnoreCase(correo).orElseThrow().getRol());
        assertThrows(IllegalStateException.class, () -> new AdministradorInicial(usuarios, encoder, validator,
                "Admin", "correo-mal", "corta").run(args));
    }

    private String correo() { return UUID.randomUUID() + "@example.test"; }

    private String registrar() throws Exception {
        String correo = correo();
        assertEquals(201, post("/api/auth/registro", Map.of("nombre", "Cliente", "correo", correo,
                "password", PASSWORD)).statusCode());
        return correo;
    }

    private HttpResponse<String> login(String correo, String password) throws Exception {
        return post("/api/auth/login", Map.of("correo", correo, "password", password));
    }

    private String token(HttpResponse<String> response) {
        assertEquals(200, response.statusCode());
        return json(response).get("token").asString();
    }

    private JsonNode json(HttpResponse<String> response) { return mapper.readTree(response.body()); }

    private void assertSinPassword(HttpResponse<String> response) {
        assertFalse(response.body().contains("password"));
        assertFalse(response.body().contains(PASSWORD));
        assertFalse(response.body().contains("$2a$"));
    }

    private HttpResponse<String> post(String path, Object body) throws Exception {
        return request("POST", path, mapper.writeValueAsString(body), null, null);
    }

    private HttpResponse<String> get(String path, String token) throws Exception {
        return request("GET", path, null, token, null);
    }

    private HttpResponse<String> request(String method, String path, String body, String token, String origin)
            throws Exception {
        try (HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build()) {
            var builder = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                    .timeout(Duration.ofSeconds(10));
            if (token != null) builder.header("Authorization", "Bearer " + token);
            if (origin != null) {
                builder.header("Origin", origin).header("Access-Control-Request-Method", "GET")
                        .header("Access-Control-Request-Headers", "Authorization");
            }
            if (body != null) builder.header("Content-Type", "application/json");
            return client.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
        }
    }
}
