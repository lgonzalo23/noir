import { layout, node, loading, message } from "./ui.js";
import { clearSession } from "./session.js";
import { adminApi, table, notice } from "./admin-ui.js";
import { vehiclesPanel } from "./admin-vehiculos.js";
import { usersPanel } from "./admin-usuarios.js";
import {
  reservationsPanel,
  reservationRows,
  reservationHeaders,
} from "./admin-reservas.js";
const user = await layout({ requireAuth: true });
if (user?.rol !== "ADMIN") {
  if (user)
    document
      .querySelector("main")
      .replaceChildren(
        node(
          "div",
          "container py-5",
          "Acceso restringido. Se requiere una cuenta de administrador.",
        ),
      );
} else {
  // En el panel estas opciones se conservan únicamente en la barra lateral.
  document.querySelector('#session-nav a[href="perfil.html"]')?.remove();
  document.querySelector("#session-nav button")?.remove();
  document.querySelector("#admin-logout").addEventListener("click", () => {
    clearSession();
    location.assign("login.html");
  });
  const sections = {
    dashboard: "Dashboard",
    vehiculos: "Vehículos",
    usuarios: "Usuarios",
    reservas: "Reservas",
  };
  const requested =
      new URLSearchParams(location.search).get("seccion") || "dashboard",
    section = Object.hasOwn(sections, requested) ? requested : "dashboard";
  document.querySelector("#admin-title").textContent = sections[section];
  document.querySelectorAll("[data-section]").forEach((link) => {
    if (link.dataset.section === section) {
      link.classList.add("active");
      link.setAttribute("aria-current", "page");
    }
  });
  const target = document.querySelector("#admin-content");
  try {
    if (section === "vehiculos") await vehiclesPanel(target);
    else if (section === "usuarios") await usersPanel(target, user);
    else if (section === "reservas") await reservationsPanel(target);
    else {
      loading(target, "Consultando indicadores…");
      const data = await adminApi("/dashboard");
      target.replaceChildren();
      const cards = node(
        "div",
        "row row-cols-1 row-cols-sm-2 row-cols-xl-5 g-3 mb-4 admin-indicators",
      );
      for (const [label, value, icon] of [
        ["Vehículos", data.totalVehiculos, "car-front"],
        ["Vehículos activos", data.vehiculosActivos, "check2-circle"],
        ["Clientes", data.totalClientes, "people"],
        ["Reservas confirmadas", data.reservasConfirmadas, "calendar2-check"],
        ["Reservas canceladas", data.reservasCanceladas, "calendar2-x"],
      ]) {
        const confirmed = label === "Reservas confirmadas",
          cancelled = label === "Reservas canceladas";
        const tone = confirmed
          ? "text-success-emphasis"
          : cancelled
            ? "text-danger-emphasis"
            : "";
        const col = node("div", "col"),
          card = node(
            "article",
            `card border rounded-4 h-100 ${confirmed ? "bg-success-subtle" : cancelled ? "bg-danger-subtle" : ""}`,
          ),
          body = node("div", "card-body p-3"),
          i = node("i", `bi bi-${icon} ${tone || "text-secondary"} fs-5`);
        i.setAttribute("aria-hidden", "true");
        body.append(
          i,
          node("h2", "small text-secondary mt-2 mb-2", label),
          node("p", `fs-2 fw-semibold mb-0 ${tone}`, value),
        );
        card.append(body);
        col.append(card);
        cards.append(col);
      }
      target.append(cards, node("h2", "h5 mb-3", "Reservas recientes"));
      const recent = node("div");
      target.append(recent);
      table(
        recent,
        reservationHeaders,
        reservationRows(data.reservasRecientes, { withActions: false }),
      );
    }
  } catch (error) {
    notice(error.message);
    if (!target.children.length)
      message(
        target,
        "No se pudo cargar esta sección. Intenta recargar la página.",
      );
  }
}
