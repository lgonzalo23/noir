// Prueba de navegador contra servicios reales. No intercepta datos de negocio.
// PLAYWRIGHT_MODULE permite usar una instalación temporal sin dependencias de producción.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const base = process.env.FRONTEND_URL || "http://127.0.0.1:5500";
const apiBase = process.env.API_URL || "http://localhost:18080/api";
const output = path.resolve("backend/target");
const fixtures = { usuarios: [], reservas: [] };
const fixturePath = path.join(output, "frontend-fixtures.json");
function saveFixtures() {
  fs.writeFileSync(fixturePath, JSON.stringify(fixtures));
}
const password = crypto.randomUUID() + "-Noir123";
const correo = `navegador-${crypto.randomUUID()}@example.test`;
function fecha(dias) {
  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const date = new Date(hoy + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + dias);
  return date.toISOString().slice(0, 10);
}
async function main() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const go = (file) => page.goto(`${base}/${file}`);
  const response = (suffix, method = "GET") =>
    page.waitForResponse(
      (r) => r.url().endsWith(suffix) && r.request().method() === method,
    );
  async function login(pass = password, email = correo) {
    await page.locator("#correo").fill(email);
    await page.locator("#password").fill(pass);
    const result = response("/api/auth/login", "POST");
    await page
      .getByRole("button", { name: "Iniciar sesión", exact: true })
      .click();
    return result;
  }
  try {
    await go("index.html");
    await page.locator("#featured .vehicle-card").first().waitFor();
    await page.screenshot({
      path: path.join(output, "frontend-inicio.png"),
      fullPage: true,
    });
    await go("catalogo.html");
    await page.waitForFunction(
      () => document.querySelectorAll("#vehicles .vehicle-card").length === 9,
    );
    await page
      .locator("#vehicles img")
      .evaluateAll((images) =>
        images.forEach((img) => (img.loading = "eager")),
      );
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll("#vehicles img")].length === 9 &&
        [...document.querySelectorAll("#vehicles img")].every(
          (img) => img.complete && img.naturalWidth > 0,
        ),
    );
    await page.screenshot({
      path: path.join(output, "frontend-catalogo.png"),
      fullPage: true,
    });
    console.log(
      "OK inicio y catálogo: nueve vehículos reales, nueve fotografías cargadas",
    );
    const photoHeights = await page
      .locator("#vehicles .vehicle-photo")
      .evaluateAll((images) => [
        ...new Set(
          images.map((img) => Math.round(img.getBoundingClientRect().height)),
        ),
      ]);
    assert.equal(photoHeights.length, 1);
    await page.getByRole("button", { name: "Limpiar filtros" }).hover();
    await page
      .getByRole("tooltip")
      .getByText("Restablecer filtros", { exact: true })
      .waitFor();
    await page.mouse.move(0, 0);
    await page.locator("#marca").selectOption("Toyota");
    await page.locator("#categoria").selectOption("SUV");
    await page.getByRole("button", { name: "Filtrar", exact: true }).click();
    await page.waitForFunction(
      () => document.querySelectorAll("#vehicles .vehicle-card").length === 1,
    );
    assert.match(await page.locator("#vehicles").innerText(), /RAV4/);
    await page.locator("#precioMax").fill("200");
    await page.getByRole("button", { name: "Filtrar", exact: true }).click();
    await page
      .getByText(
        "No encontramos vehículos con esos filtros. Prueba otra selección.",
      )
      .waitFor();
    await page.getByRole("button", { name: "Limpiar filtros" }).click();
    await page.waitForFunction(
      () => document.querySelectorAll("#vehicles .vehicle-card").length === 9,
    );
    console.log("OK filtros combinados, ausencia de resultados y restablecer");
    // Solo se simula un fallo de transporte, nunca usuarios, vehículos o reservas.
    await page.route("**/api/vehiculos", (route) => route.abort());
    await go("catalogo.html");
    await page
      .getByText(
        "No pudimos conectar con Noir. Comprueba que el backend esté disponible.",
      )
      .waitFor();
    await page.unroute("**/api/vehiculos");
    await page.route("**/api/vehiculos", async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.continue();
    });
    await go("catalogo.html");
    await page.getByText("Consultando vehículos disponibles…").waitFor();
    await page.locator("#vehicles .vehicle-card").first().waitFor();
    await page.unroute("**/api/vehiculos");
    console.log("OK estados de carga y error de red");
    await go("registro.html");
    await page.getByPlaceholder("Ingresa tu nombre completo").waitFor();
    await page
      .getByText("Utiliza al menos 8 caracteres", { exact: true })
      .waitFor();
    assert.equal(
      await page
        .locator('#main-nav a[href="registro.html"]')
        .getAttribute("aria-current"),
      "page",
    );
    for (const [label, field] of [
      ["contraseña", "#password"],
      ["confirmación de contraseña", "#confirmacion"],
    ]) {
      await page
        .getByRole("button", { name: `Mostrar ${label}`, exact: true })
        .click();
      assert.equal(await page.locator(field).getAttribute("type"), "text");
      await page
        .getByRole("button", { name: `Ocultar ${label}`, exact: true })
        .click();
      assert.equal(await page.locator(field).getAttribute("type"), "password");
    }
    await page.locator("#nombre").fill("Cliente de navegador");
    await page.locator("#correo").fill(correo);
    await page.locator("#password").fill("á".repeat(40));
    await page.locator("#confirmacion").fill("á".repeat(40));
    await page
      .getByRole("button", { name: "Crear cuenta", exact: true })
      .click();
    await page.getByText(/La contraseña es demasiado larga/).waitFor();
    await page.locator("#password").fill(password);
    await page.locator("#confirmacion").fill("No coincide");
    await page
      .getByRole("button", { name: "Crear cuenta", exact: true })
      .click();
    await page.getByText("Las contraseñas no coinciden.").waitFor();
    await page.locator("#confirmacion").fill(password);
    const registro = response("/api/auth/registro", "POST");
    await page
      .getByRole("button", { name: "Crear cuenta", exact: true })
      .click();
    const registered = await registro;
    assert.equal(registered.status(), 201);
    await page.waitForURL(/login\.html/);
    await page
      .getByRole("button", { name: "Mostrar contraseña", exact: true })
      .waitFor();
    assert.equal(
      await page
        .locator('#main-nav a[href="login.html"]')
        .getAttribute("aria-current"),
      "page",
    );
    assert.equal(
      await page.getByText("Ingresa la contraseña de tu cuenta.").count(),
      0,
    );
    await page
      .getByText("Tu cuenta está lista. Inicia sesión para continuar.")
      .waitFor();
    assert.equal((await login("Incorrecta-123")).status(), 401);
    await page.getByText("Credenciales inválidas").waitFor();
    assert.equal((await login()).status(), 200);
    await page.waitForURL(/perfil\.html/);
    await page
      .locator("#profile-data")
      .getByText(correo, { exact: true })
      .waitFor();
    assert.equal(
      await page.evaluate(() => Boolean(sessionStorage.getItem("noir.token"))),
      true,
    );
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    const currentToken = await page.evaluate(() =>
      sessionStorage.getItem("noir.token"),
    );
    const profileResponse = await context.request.get(
      apiBase + "/auth/perfil",
      { headers: { Authorization: `Bearer ${currentToken}` } },
    );
    fixtures.usuarios.push((await profileResponse.json()).id);
    saveFixtures();
    assert.equal(await page.locator(".profile-avatar").innerText(), "CD");
    await page
      .locator("#profile-data .text-bg-success")
      .getByText("Activo", { exact: true })
      .waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "Cerrar sesión", exact: true })
        .count(),
      1,
    );
    await page.screenshot({
      path: path.join(output, "frontend-perfil.png"),
      fullPage: true,
    });
    await go("mis-reservas.html");
    await page.locator(".state-box .bi-calendar2").waitFor();
    console.log(
      "OK registro, validación, login incorrecto/correcto, sessionStorage y perfil",
    );
    await go("catalogo.html");
    await page.locator("#vehicles .vehicle-card").first().waitFor();
    await page
      .locator("#vehicles .vehicle-card")
      .first()
      .getByRole("link", { name: /Reservar/ })
      .click();
    await page.waitForURL(/reservar\.html/);
    await page.waitForFunction(
      () => document.querySelector("#vehiculoId").value !== "",
    );
    await page.locator("#fechaInicio").fill(fecha(30));
    await page.locator("#fechaFin").fill(fecha(33));
    const quote = response("/api/reservas/cotizar", "POST");
    await page
      .getByRole("button", { name: "Consultar disponibilidad" })
      .click();
    const quoted = await quote;
    assert.equal(quoted.status(), 200);
    const quoteData = await quoted.json();
    assert.equal(quoteData.dias, 3);
    await page
      .locator("#quote")
      .getByText("Disponible", { exact: true })
      .waitFor();
    assert.equal(
      await page.locator("#quote .text-bg-success").textContent(),
      "Disponible",
    );
    assert.equal(await page.locator("#quote-data dd.border-top").count(), 1);
    const booking = response("/api/reservas", "POST");
    await page
      .getByRole("button", { name: "Confirmar reserva", exact: true })
      .click();
    const booked = await booking;
    assert.equal(booked.status(), 201);
    await page.waitForURL(/mis-reservas\.html/);
    await page
      .locator(".reservation-card")
      .getByText("Confirmada", { exact: true })
      .waitFor();
    fixtures.reservas.push(
      Number(new URL(page.url()).searchParams.get("creada")),
    );
    saveFixtures();
    const guest = await context.newPage();
    await guest.goto(
      `${base}/reservar.html?vehiculoId=${quoteData.vehiculoId}`,
    );
    await guest.waitForFunction(
      () => document.querySelector("#vehiculoId").value !== "",
    );
    await guest.locator("#fechaInicio").fill(fecha(30));
    await guest.locator("#fechaFin").fill(fecha(33));
    await guest
      .getByRole("button", { name: "Consultar disponibilidad" })
      .click();
    await guest
      .locator("#booking-notice .alert-danger")
      .getByText(/No disponible/)
      .waitFor();
    await guest.close();
    const detail = response(`/api/reservas/${fixtures.reservas[0]}`);
    await page
      .getByRole("button", { name: "Ver detalle", exact: true })
      .click();
    assert.equal((await detail).status(), 200);
    await page.locator("#reservation-modal").waitFor({ state: "visible" });
    assert.equal(
      await page.locator("#detail-title").textContent(),
      `Detalle de reserva #${fixtures.reservas[0]}`,
    );
    await page
      .locator("#detail-data")
      .getByText(fecha(30).split("-").reverse().join("/"), { exact: true })
      .waitFor();
    assert.equal(
      await page.locator("#detail-data .text-bg-success").textContent(),
      "Confirmada",
    );
    assert.equal(await page.locator("#detail-data dd.border-top").count(), 1);
    await page.screenshot({ path: path.join(output, "frontend-detalle.png") });
    await page.getByRole("button", { name: "Cerrar detalle" }).click();
    await page.locator("#reservation-modal").waitFor({ state: "hidden" });
    await page
      .getByRole("button", { name: "Cancelar reserva", exact: true })
      .click();
    await page.locator("#cancel-modal").waitFor({ state: "visible" });
    assert.equal(
      await page
        .locator("#confirm-cancel")
        .evaluate((e) => e.classList.contains("btn-danger")),
      true,
    );
    await page.getByRole("button", { name: "Conservar reserva" }).click();
    await page.locator("#cancel-modal").waitFor({ state: "hidden" });
    await page
      .getByRole("button", { name: "Cancelar reserva", exact: true })
      .click();
    const cancel = response(
      `/api/reservas/${fixtures.reservas[0]}/cancelar`,
      "PATCH",
    );
    await page.getByRole("button", { name: "Sí, cancelar reserva" }).click();
    assert.equal((await cancel).status(), 200);
    await page
      .locator(".reservation-card")
      .getByText("Cancelada", { exact: true })
      .waitFor();
    assert.equal(
      await page.locator(".reservation-card .bg-danger-subtle").textContent(),
      "Cancelada",
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Cancelar reserva", exact: true })
        .count(),
      0,
    );
    console.log(
      "OK cotización, confirmación, historial, detalle, confirmación previa y cancelación",
    );
    // Revisar páginas con la cuenta autenticada y varios anchos, sin desplazamiento horizontal.
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const file of [
        "index.html",
        "catalogo.html",
        "perfil.html",
        "reservar.html",
        "mis-reservas.html",
        "registro.html",
        "login.html",
      ]) {
        await go(file);
        await page.waitForLoadState("networkidle");
        if (file === "mis-reservas.html" && width === 390)
          await page.screenshot({
            path: path.join(output, "frontend-reservas-movil.png"),
            fullPage: true,
          });
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
          `${file}: desbordamiento a ${width}px`,
        );
      }
      if (width === 390) {
        await go("catalogo.html");
        await page.locator("#vehicles .vehicle-card").first().waitFor();
        await page.screenshot({
          path: path.join(output, "frontend-movil.png"),
          fullPage: true,
        });
        await page.getByRole("button", { name: "Abrir navegación" }).click();
        await page
          .locator("#main-nav")
          .getByRole("link", { name: "Mi perfil", exact: true })
          .waitFor({ state: "visible" });
      }
    }
    console.log("OK diseño adaptable en 390, 768 y 1440 px y navegación móvil");
    await page.setViewportSize({ width: 1440, height: 1000 });
    await go("mis-reservas.html");
    await page
      .getByRole("button", { name: "Cerrar sesión", exact: true })
      .click();
    await page.waitForURL(/index\.html/);
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("noir.token")),
      null,
    );
    await go("perfil.html");
    await page.waitForURL(/login\.html/);
    console.log("OK cierre de sesión y protección de perfil");
    await go("reservar.html?vehiculoId=1");
    await page.waitForFunction(
      () => document.querySelector("#vehiculoId").value !== "",
    );
    await page.locator("#fechaInicio").fill(fecha(40));
    await page.locator("#fechaFin").fill(fecha(42));
    await page
      .getByRole("button", { name: "Consultar disponibilidad" })
      .click();
    await page
      .getByRole("button", { name: "Iniciar sesión para confirmar" })
      .click();
    await page.waitForURL(/login\.html/);
    await login();
    await page.waitForURL(/reservar\.html/);
    await page.waitForFunction(
      (expected) => document.querySelector("#fechaInicio").value === expected,
      fecha(40),
    );
    assert.equal(await page.locator("#fechaInicio").inputValue(), fecha(40));
    await page.evaluate(() =>
      sessionStorage.setItem("noir.expiration", String(Date.now() - 1000)),
    );
    await go("perfil.html");
    await page.waitForURL(/login\.html/);
    await page.evaluate(() => {
      sessionStorage.setItem("noir.token", "invalido");
      sessionStorage.setItem("noir.expiration", String(Date.now() + 60000));
    });
    await go("perfil.html");
    await page.waitForURL(/login\.html/);
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("noir.token")),
      null,
    );
    console.log(
      "OK cotización pública con retorno al login, expiración local y rechazo JWT del servidor",
    );
    if (process.env.ADMIN_CORREO && process.env.ADMIN_PASSWORD) {
      await login(process.env.ADMIN_PASSWORD, process.env.ADMIN_CORREO);
      await page.waitForURL(/administracion\.html/);
      await page
        .getByText(/El acceso de administrador está preparado/)
        .waitFor();
      console.log("OK navegación ADMIN a acceso preparado, sin panel");
    }
    await go("creditos.html");
    await page.waitForFunction(
      () => document.querySelectorAll(".credit-row").length === 10,
    );
    assert.deepEqual(errors, []);
    console.log(
      "OK diez créditos de fotografías y cero errores JavaScript no controlados",
    );
    // Comprobar rutas bajo un prefijo de proyecto, como GitHub Pages, con el servidor auxiliar opcional.
    if (process.env.PREFIX_URL) {
      await page.goto(process.env.PREFIX_URL + "/catalogo.html");
      await page.waitForFunction(
        () => document.querySelectorAll("#vehicles .vehicle-card").length === 9,
      );
      console.log("OK recursos y API desde subruta de proyecto");
    }
    assert.deepEqual(errors, []);
    console.log("FRONTEND E2E: APROBADO");
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
