import { api } from "./api.js";
import {
  layout,
  node,
  image,
  summary,
  money,
  message,
  busy,
  todayLima,
} from "./ui.js";
let user = await layout();
const form = document.querySelector("#booking-form"),
  select = form.elements.vehiculoId,
  notice = document.querySelector("#booking-notice"),
  quoteBox = document.querySelector("#quote"),
  confirm = document.querySelector("#confirm-booking");
let quoted = null;
const params = new URLSearchParams(location.search);
form.elements.fechaInicio.min = todayLima();
form.elements.fechaFin.min = todayLima();
for (const name of ["fechaInicio", "fechaFin"])
  if (/^\d{4}-\d{2}-\d{2}$/.test(params.get(name) || ""))
    form.elements[name].value = params.get(name);
function invalidate() {
  quoted = null;
  quoteBox.hidden = true;
  confirm.hidden = true;
  message(notice, "");
}
function request() {
  return {
    vehiculoId: Number(select.value),
    fechaInicio: form.elements.fechaInicio.value,
    fechaFin: form.elements.fechaFin.value,
  };
}
form.addEventListener("input", invalidate);
try {
  const vehicles = await api("/vehiculos");
  for (const vehicle of vehicles) {
    const option = node("option", "", `${vehicle.marca} ${vehicle.modelo}`);
    option.value = vehicle.id;
    select.append(option);
  }
  if (vehicles.some((v) => String(v.id) === params.get("vehiculoId")))
    select.value = params.get("vehiculoId");
  function selected() {
    const v = vehicles.find((v) => String(v.id) === select.value),
      target = document.querySelector("#selected-vehicle");
    target.replaceChildren();
    if (v)
      target.append(
        image(v),
        node("h2", "h4 mt-4", `${v.marca} ${v.modelo}`),
        node("p", "text-secondary", `${v.categoria} · ${v.transmision}`),
        node("p", "fw-semibold", `${money(v.precioDiario)} por día`),
      );
  }
  selected();
  select.addEventListener("change", selected);
  if (!vehicles.length) {
    message(notice, "No hay vehículos disponibles para reservar.", "secondary");
    form.querySelector("[type=submit]").disabled = true;
  }
} catch (error) {
  message(notice, error.message);
  form.querySelector("[type=submit]").disabled = true;
}
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  invalidate();
  const body = request();
  if (body.fechaInicio < todayLima() || body.fechaFin <= body.fechaInicio) {
    message(
      notice,
      "Elige un inicio igual o posterior a hoy y una fecha final posterior.",
    );
    return;
  }
  const button = form.querySelector("[type=submit]");
  busy(button, true, "Consultando…");
  try {
    const quote = await api("/reservas/cotizar", { method: "POST", body });
    if (JSON.stringify(body) !== JSON.stringify(request())) return;
    quoted = body;
    summary(document.querySelector("#quote-data"), [
      ["Disponibilidad", node("span", "badge text-bg-success", "Disponible")],
      ["Días", quote.dias],
      ["Precio diario", money(quote.precioDiario)],
      ["Costo total", money(quote.total)],
    ]);
    quoteBox.hidden = false;
    confirm.hidden = false;
    confirm.textContent = user
      ? "Confirmar reserva"
      : "Iniciar sesión para confirmar";
    if (user?.rol === "ADMIN") {
      confirm.hidden = true;
      message(
        notice,
        "Las reservas se registran con una cuenta de cliente.",
        "warning",
      );
    }
  } catch (error) {
    message(
      notice,
      error.status === 409 ? `No disponible. ${error.message}` : error.message,
    );
  } finally {
    busy(button, false);
  }
});
confirm.addEventListener("click", async () => {
  if (!quoted || JSON.stringify(quoted) !== JSON.stringify(request())) {
    invalidate();
    return;
  }
  if (!user) {
    location.assign(
      `login.html?next=${encodeURIComponent("reservar.html?" + new URLSearchParams(quoted))}`,
    );
    return;
  }
  busy(confirm, true, "Registrando…");
  form.querySelector("[type=submit]").disabled = true;
  try {
    const reservation = await api("/reservas", {
      method: "POST",
      body: quoted,
      auth: true,
    });
    location.assign(
      `mis-reservas.html?creada=${encodeURIComponent(reservation.id)}`,
    );
  } catch (error) {
    message(notice, error.message);
    quoted = null;
    quoteBox.hidden = true;
    confirm.hidden = true;
  } finally {
    busy(confirm, false);
    form.querySelector("[type=submit]").disabled = false;
  }
});
window.addEventListener("noir:session-expired", () => {
  user = null;
  confirm.textContent = "Iniciar sesión para confirmar";
});
