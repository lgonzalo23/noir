const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const base = process.env.FRONTEND_URL || "http://127.0.0.1:5500";
const api = process.env.API_URL || "http://localhost:18080/api";
const output = path.resolve("backend/target");
const fixtures = { usuarios: [], vehiculos: [], reservas: [] };
const save = () =>
  fs.writeFileSync(
    path.join(output, "admin-fixtures.json"),
    JSON.stringify(fixtures),
  );
const plate = "E2E-" + crypto.randomBytes(4).toString("hex").toUpperCase();
const clientEmail = "admin-e2e-" + crypto.randomUUID() + "@example.test";
const password = crypto.randomUUID() + "-Seguro123";
function future(days) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const date = new Date(today + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
async function main() {
  if (!process.env.ADMIN_CORREO || !process.env.ADMIN_PASSWORD)
    throw new Error(
      "Cargar ADMIN_CORREO y ADMIN_PASSWORD desde el entorno local.",
    );
  const browser = await chromium.launch({ headless: true }),
    context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
    }),
    page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const go = (section) =>
    page.goto(
      base + "/administracion.html" + (section ? "?seccion=" + section : ""),
    );
  const waitResponse = (suffix, method) =>
    page.waitForResponse(
      (r) => r.url().endsWith(suffix) && r.request().method() === method,
    );
  const adminRow = () =>
    page.locator("#admin-content tbody tr").filter({ hasText: plate });
  async function stateVehicle(label) {
    await adminRow().getByRole("button", { name: label, exact: true }).click();
    await page.locator("#admin-confirm-modal").waitFor({ state: "visible" });
    const response = waitResponse(
      `/admin/vehiculos/${fixtures.vehiculos[0]}/estado`,
      "PATCH",
    );
    await page.locator("#admin-confirm-action").click();
    assert.equal((await response).status(), 200);
    await page.locator("#admin-confirm-modal").waitFor({ state: "hidden" });
    await adminRow()
      .getByRole("button", {
        name: label === "Desactivar" ? "Activar" : "Desactivar",
        exact: true,
      })
      .waitFor();
  }
  try {
    await page.goto(base + "/login.html");
    await page.locator("#correo").fill(process.env.ADMIN_CORREO);
    await page.locator("#password").fill(process.env.ADMIN_PASSWORD);
    await page
      .getByRole("button", { name: "Iniciar sesión", exact: true })
      .click();
    await page.waitForURL(/administracion\.html/);
    await page
      .getByRole("heading", { name: "Dashboard", exact: true })
      .waitFor();
    const token = await page.evaluate(() =>
      sessionStorage.getItem("noir.token"),
    );
    const auth = { Authorization: "Bearer " + token };
    let dashboard = await context.request.get(api + "/admin/dashboard", {
      headers: auth,
    });
    assert.equal(dashboard.status(), 200);
    const initial = await dashboard.json();
    assert(initial.totalVehiculos >= 9);
    await page.waitForFunction(
      () => document.querySelectorAll(".admin-indicators .card").length === 5,
    );
    assert.equal(
      await page.locator('#session-nav a[href="perfil.html"]').count(),
      0,
    );
    assert.equal(await page.locator("#session-nav button").count(), 0);
    const tops = await page
      .locator(".admin-indicators .card")
      .evaluateAll((cards) => [
        ...new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top))),
      ]);
    assert.equal(
      tops.length,
      1,
      "Los cinco indicadores deben estar en una sola fila a 1440px",
    );
    assert.equal(
      await page.locator(".admin-indicators .bg-success-subtle").count(),
      1,
    );
    assert.equal(
      await page.locator(".admin-indicators .bg-danger-subtle").count(),
      1,
    );
    await page.screenshot({
      path: path.join(output, "admin-dashboard.png"),
      fullPage: true,
    });
    console.log("OK login ADMIN y dashboard real");
    await go("vehiculos");
    await page
      .getByRole("button", { name: "Registrar vehículo", exact: true })
      .click();
    await page.locator("#admin-edit-modal").waitFor({ state: "visible" });
    for (const placeholder of [
      "Ej. Toyota",
      "Ej. Corolla",
      "Ej. ABC-123",
      "Ej. 200.00",
    ])
      await page.getByPlaceholder(placeholder, { exact: true }).waitFor();
    await page
      .locator("#admin-edit-modal")
      .getByRole("button", { name: "Cancelar", exact: true })
      .waitFor();
    await page.locator("#av-marca").fill("Noir E2E");
    await page.locator("#av-modelo").fill("Validación");
    await page.locator("#av-placa").fill(plate);
    await page.locator("#av-categoria").selectOption("SUV");
    await page.locator("#av-precio").fill("150.50");
    await page.locator("#av-transmision").selectOption("Automática");
    await page
      .locator("#av-imagen")
      .selectOption("img/vehiculos/toyota-rav4.jpg");
    await page.waitForFunction(() => {
      const img = document.querySelector("#av-preview img");
      return (
        img?.getAttribute("src") === "img/vehiculos/toyota-rav4.jpg" &&
        img.complete &&
        img.naturalWidth > 0
      );
    });
    await page.screenshot({
      path: path.join(output, "admin-registro-vehiculo.png"),
    });
    const created = waitResponse("/admin/vehiculos", "POST").then(
      async (r) => ({ status: r.status(), data: await r.json() }),
    );
    await page.getByRole("button", { name: "Guardar vehículo" }).click();
    const v = await created;
    assert.equal(v.status, 201);
    fixtures.vehiculos.push(v.data.id);
    save();
    await page.locator("#admin-edit-modal").waitFor({ state: "hidden" });
    await page.locator("#admin-search").fill(plate);
    await adminRow()
      .getByRole("button", { name: "Editar", exact: true })
      .click();
    await page.locator("#av-modelo").fill("Validación editada");
    await page.locator("#av-precio").fill("175.25");
    assert.equal(
      await page.locator("#av-preview img").getAttribute("src"),
      "img/vehiculos/toyota-rav4.jpg",
    );
    const edited = waitResponse(`/admin/vehiculos/${v.data.id}`, "PUT");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    assert.equal((await edited).status(), 200);
    await page.locator("#admin-edit-modal").waitFor({ state: "hidden" });
    await adminRow()
      .getByText("Noir E2E Validación editada", { exact: true })
      .waitFor();
    await stateVehicle("Desactivar");
    let publicCar = await context.request.get(api + "/vehiculos/" + v.data.id);
    assert.equal(publicCar.status(), 404);
    await stateVehicle("Activar");
    publicCar = await context.request.get(api + "/vehiculos/" + v.data.id);
    assert.equal(publicCar.status(), 200);
    console.log(
      "OK vehículo: registro, edición, filtros, desactivar y reactivar",
    );
    // Imagen HTTPS válida pero no disponible: debe mostrarse el recurso alternativo local.
    await adminRow()
      .getByRole("button", { name: "Editar", exact: true })
      .click();
    await page.locator("#av-imagen").selectOption("external");
    await page.locator("#av-url").fill("https://example.invalid/noir.jpg");
    const external = waitResponse(`/admin/vehiculos/${v.data.id}`, "PUT");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    assert.equal((await external).status(), 200);
    await page.locator("#admin-edit-modal").waitFor({ state: "hidden" });
    await adminRow().locator('img[alt="Fotografía no disponible"]').waitFor();
    await adminRow()
      .getByRole("button", { name: "Editar", exact: true })
      .click();
    const credits = JSON.parse(
      fs.readFileSync("public/img/creditos.json", "utf8"),
    );
    const customPhoto = credits.find(
      (c) => c.archivo === "portada-carretera.jpg",
    ).descarga;
    await page.locator("#av-imagen").selectOption("external");
    await page.locator("#av-url").fill(customPhoto);
    await page.waitForFunction((src) => {
      const img = document.querySelector("#av-preview img");
      return img?.src === src && img.complete && img.naturalWidth > 0;
    }, customPhoto);
    await page.screenshot({
      path: path.join(output, "admin-edicion-vista-previa.png"),
    });
    const customSaved = waitResponse(`/admin/vehiculos/${v.data.id}`, "PUT");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    assert.equal((await customSaved).status(), 200);
    await page.locator("#admin-edit-modal").waitFor({ state: "hidden" });
    await adminRow()
      .getByRole("button", { name: "Editar", exact: true })
      .click();
    await page
      .locator("#av-imagen")
      .selectOption("img/vehiculos/toyota-rav4.jpg");
    const restored = waitResponse(`/admin/vehiculos/${v.data.id}`, "PUT");
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    assert.equal((await restored).status(), 200);
    await page.locator("#admin-edit-modal").waitFor({ state: "hidden" });
    console.log(
      "OK selección de imagen y alternativa local ante URL sin fotografía",
    );
    const registered = await context.request.post(api + "/auth/registro", {
      data: { nombre: "Cliente admin E2E", correo: clientEmail, password },
    });
    assert.equal(registered.status(), 201);
    const cliente = await registered.json();
    fixtures.usuarios.push(cliente.id);
    save();
    const logged = await context.request.post(api + "/auth/login", {
      data: { correo: clientEmail, password },
    });
    assert.equal(logged.status(), 200);
    const clienteToken = (await logged.json()).token;
    await go("usuarios");
    await page.locator("#admin-search").fill(clientEmail);
    const userRow = () =>
      page.locator("#admin-content tbody tr").filter({ hasText: clientEmail });
    await userRow().getByRole("button", { name: "Ver datos" }).click();
    await page
      .locator("#admin-detail-data")
      .getByText(clientEmail, { exact: true })
      .waitFor();
    await page
      .locator("#admin-detail-data")
      .getByText("Cliente", { exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "Cerrar detalle administrativo" })
      .click();
    await page.locator("#admin-detail-modal").waitFor({ state: "hidden" });
    await userRow()
      .getByRole("button", { name: "Desactivar", exact: true })
      .click();
    const disabled = waitResponse(
      `/admin/usuarios/${cliente.id}/estado`,
      "PATCH",
    );
    await page.locator("#admin-confirm-action").click();
    assert.equal((await disabled).status(), 200);
    await page.locator("#admin-confirm-modal").waitFor({ state: "hidden" });
    await userRow()
      .getByRole("button", { name: "Activar", exact: true })
      .waitFor();
    assert.equal(
      (
        await context.request.get(api + "/auth/perfil", {
          headers: { Authorization: "Bearer " + clienteToken },
        })
      ).status(),
      401,
    );
    await userRow()
      .getByRole("button", { name: "Activar", exact: true })
      .click();
    const enabled = waitResponse(
      `/admin/usuarios/${cliente.id}/estado`,
      "PATCH",
    );
    await page.locator("#admin-confirm-action").click();
    assert.equal((await enabled).status(), 200);
    await page.locator("#admin-confirm-modal").waitFor({ state: "hidden" });
    await userRow()
      .getByRole("button", { name: "Desactivar", exact: true })
      .waitFor();
    await page.locator("#admin-role").selectOption("ADMIN");
    await page.locator("#admin-search").fill(process.env.ADMIN_CORREO);
    const self = page
      .locator("#admin-content tbody tr")
      .filter({ hasText: process.env.ADMIN_CORREO });
    assert.equal(
      await self
        .getByRole("button", { name: "Desactivar", exact: true })
        .isDisabled(),
      true,
    );
    await self
      .getByText("Tu cuenta no puede desactivarse.", { exact: true })
      .waitFor();
    assert.ok(
      await self
        .getByRole("button", { name: "Desactivar", exact: true })
        .getAttribute("aria-describedby"),
    );
    await self
      .getByRole("cell", { name: "Administrador", exact: true })
      .waitFor();
    assert.equal(
      (
        await context.request.patch(
          api +
            "/admin/usuarios/" +
            (
              await (
                await context.request.get(api + "/auth/perfil", {
                  headers: auth,
                })
              ).json()
            ).id +
            "/estado",
          { headers: auth, data: { activo: false } },
        )
      ).status(),
      409,
    );
    console.log(
      "OK usuarios: consulta, búsqueda, filtros, estados y protección de cuenta propia",
    );
    const bookingBody = {
      vehiculoId: v.data.id,
      fechaInicio: future(10),
      fechaFin: future(13),
    };
    const booked = await context.request.post(api + "/reservas", {
      headers: { Authorization: "Bearer " + clienteToken },
      data: bookingBody,
    });
    assert.equal(booked.status(), 201);
    const reservation = await booked.json();
    fixtures.reservas.push(reservation.id);
    save();
    await go("reservas");
    await page.locator("#admin-search").fill(clientEmail);
    await page.locator("#admin-status").selectOption("CONFIRMADA");
    const reservationRow = () =>
      page
        .locator("#admin-content tbody tr")
        .filter({ hasText: "#" + reservation.id });
    await reservationRow()
      .getByRole("button", { name: "Ver detalle", exact: true })
      .click();
    await page
      .locator("#admin-detail-title")
      .getByText(`Detalle de reserva #${reservation.id}`, { exact: true })
      .waitFor();
    assert.equal(
      await page.locator("#admin-detail-data .admin-total-row").count(),
      1,
    );
    assert.equal(
      await page
        .locator(
          "#admin-detail-data dt.border-top, #admin-detail-data dd.border-top",
        )
        .count(),
      0,
    );
    assert.equal(
      await page
        .locator("#admin-detail-data .admin-total-row dt")
        .evaluate((e) => getComputedStyle(e).color),
      "rgb(23, 25, 28)",
    );
    await page.screenshot({
      path: path.join(output, "admin-detalle-reserva.png"),
    });
    await page
      .getByRole("button", { name: "Cerrar detalle administrativo" })
      .click();
    await page.locator("#admin-detail-modal").waitFor({ state: "hidden" });
    await reservationRow()
      .getByRole("button", { name: "Cancelar reserva", exact: true })
      .click();
    const cancelled = waitResponse(
      `/admin/reservas/${reservation.id}/cancelar`,
      "PATCH",
    );
    await page
      .getByRole("button", { name: "Conservar reserva", exact: true })
      .waitFor();
    assert.match(
      await page.locator("#admin-confirm-text").innerText(),
      /Noir E2E Validación editada/,
    );
    await page.locator("#admin-confirm-action").click();
    assert.equal((await cancelled).status(), 200);
    await page.locator("#admin-confirm-modal").waitFor({ state: "hidden" });
    await page.locator("#admin-status").selectOption("CANCELADA");
    await reservationRow().getByText("Cancelada", { exact: true }).waitFor();
    assert.equal(
      (
        await context.request.post(api + "/reservas/cotizar", {
          data: bookingBody,
        })
      ).status(),
      200,
    );
    dashboard = await context.request.get(api + "/admin/dashboard", {
      headers: auth,
    });
    const after = await dashboard.json();
    assert.equal(after.totalVehiculos, initial.totalVehiculos + 1);
    assert.equal(after.totalClientes, initial.totalClientes + 1);
    assert.equal(after.reservasCanceladas, initial.reservasCanceladas + 1);
    assert(after.reservasRecientes.some((r) => r.id === reservation.id));
    console.log(
      "OK reservas: listado, detalle, cancelación, disponibilidad e indicadores actualizados",
    );
    assert.equal(
      (await context.request.get(api + "/admin/dashboard")).status(),
      401,
    );
    assert.equal(
      (
        await context.request.get(api + "/admin/dashboard", {
          headers: { Authorization: "Bearer " + clienteToken },
        })
      ).status(),
      403,
    );
    const clientPage = await context.newPage();
    await clientPage.goto(base + "/");
    await clientPage.evaluate((t) => {
      sessionStorage.setItem("noir.token", t);
      sessionStorage.setItem("noir.expiration", String(Date.now() + 60000));
    }, clienteToken);
    await clientPage.goto(base + "/administracion.html");
    await clientPage
      .getByText("Acceso restringido. Se requiere una cuenta de administrador.")
      .waitFor();
    await clientPage.close();
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const section of ["", "vehiculos", "usuarios", "reservas"]) {
        await go(section);
        await page.waitForLoadState("networkidle");
        const tables = await page
          .locator(".admin-table-container")
          .evaluateAll((wrappers) =>
            wrappers.map((e) => ({
              vertical: e.scrollHeight > e.clientHeight + 1,
              cropped:
                e.querySelector("table").getBoundingClientRect().height >
                e.clientHeight + 1,
              horizontal: e.scrollWidth > e.clientWidth + 1,
            })),
          );
        assert(
          tables.every((t) => !t.vertical && !t.cropped),
          `Tabla con recorte o desplazamiento vertical: ${section} a ${width}px`,
        );
        if (width === 1440)
          assert(
            tables.every((t) => !t.horizontal),
            `Desplazamiento horizontal innecesario: ${section}`,
          );
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
          `Desbordamiento en ${section} a ${width}px`,
        );
      }
      if (width === 390) {
        await page.screenshot({
          path: path.join(output, "admin-movil.png"),
          fullPage: true,
        });
        await page
          .getByRole("button", { name: "Abrir menú administrativo" })
          .click();
        await page
          .locator("#admin-sidebar")
          .getByRole("link", { name: "Dashboard", exact: true })
          .waitFor({ state: "visible" });
        await page.getByRole("button", { name: "Cerrar menú" }).click();
      }
    }
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.evaluate(() =>
      sessionStorage.setItem("noir.expiration", String(Date.now() - 1000)),
    );
    await go("vehiculos");
    await page.waitForURL(/login\.html/);
    assert.deepEqual(errors, []);
    console.log(
      "OK seguridad, sesión expirada y responsive 390/768/1440 sin errores JavaScript",
    );
    console.log("ADMIN E2E: APROBADO");
  } finally {
    await browser.close();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
