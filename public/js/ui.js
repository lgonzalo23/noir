import { api } from "./api.js";
import { getToken, clearSession } from "./session.js";
import { photoFor } from "./images.js";
export const money = (v) =>
  new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" }).format(
    Number(v),
  );
export function node(tag, className = "", text) {
  const e = document.createElement(tag);
  e.className = className;
  if (text !== undefined) e.textContent = String(text);
  return e;
}
export function message(target, text, type = "danger") {
  target.replaceChildren();
  if (text) {
    const e = node("div", `alert alert-${type}`, text);
    e.setAttribute("role", type === "danger" ? "alert" : "status");
    target.append(e);
  }
}
export function loading(target, text = "Cargando…") {
  target.replaceChildren();
  const e = node("div", "state-box", text);
  e.setAttribute("role", "status");
  target.append(e);
}
export function empty(target, text) {
  target.replaceChildren(node("div", "state-box text-secondary", text));
}
// Formato de presentación: separar componentes evita conversiones de zona horaria.
export function displayDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}
export function stateBadge(state) {
  return node(
    "span",
    `badge ${state === "CONFIRMADA" || state === "ACTIVO" ? "text-bg-success" : "bg-danger-subtle text-danger-emphasis"}`,
    state === "CONFIRMADA"
      ? "Confirmada"
      : state === "ACTIVO"
        ? "Activo"
        : state === "CANCELADA"
          ? "Cancelada"
          : "Inactivo",
  );
}
export function busy(button, active, label = "Procesando…") {
  if (active) {
    button.dataset.original = button.textContent;
    button.textContent = label;
  } else button.textContent = button.dataset.original || button.textContent;
  button.disabled = active;
}
export function todayLima() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const p = (t) => parts.find((v) => v.type === t).value;
  return `${p("year")}-${p("month")}-${p("day")}`;
}
export function image(v, className = "vehicle-photo") {
  const src = photoFor(v);
  if (!src) return node("div", "photo-unavailable", "Fotografía no disponible");
  const e = node("img", className);
  e.src = src;
  e.alt = `${v.marca} ${v.modelo}`;
  e.loading = "lazy";
  e.width = 1000;
  e.height = 625;
  e.addEventListener(
    "error",
    () =>
      e.replaceWith(
        node("div", "photo-unavailable", "Fotografía no disponible"),
      ),
    { once: true },
  );
  return e;
}
export function vehicleCard(v) {
  const col = node("div", "col-md-6 col-xl-4"),
    card = node("article", "vehicle-card"),
    body = node("div", "p-4");
  card.append(image(v));
  body.append(
    node("span", "category-tag", v.categoria),
    node("h3", "mt-3 mb-2", `${v.marca} ${v.modelo}`),
    node("p", "vehicle-meta mb-4", v.transmision),
  );
  const bottom = node(
      "div",
      "d-flex align-items-center justify-content-between gap-2 border-top pt-3",
    ),
    price = node("div");
  price.append(
    node("span", "price", money(v.precioDiario)),
    node("span", "small text-secondary", " / día"),
  );
  const link = node("a", "btn btn-dark btn-sm", "Reservar");
  link.href = `reservar.html?vehiculoId=${encodeURIComponent(v.id)}`;
  link.setAttribute("aria-label", `Reservar ${v.marca} ${v.modelo}`);
  bottom.append(price, link);
  body.append(bottom);
  card.append(body);
  col.append(card);
  return col;
}
export function summary(target, entries) {
  const dl = node("dl", "summary-list mb-0");
  for (const [label, value] of entries) {
    const total = label === "Costo total" || label === "Total";
    const classes = total ? "border-top pt-3 mt-2 fs-5 fw-semibold" : "";
    const dt = node("dt", classes, label),
      dd = node("dd", classes);
    if (value instanceof Node) dd.append(value);
    else dd.textContent = String(value);
    dl.append(dt, dd);
  }
  target.replaceChildren(dl);
}
export function loginRedirect() {
  const next = location.pathname.split("/").pop() + location.search;
  location.replace(`login.html?expired=1&next=${encodeURIComponent(next)}`);
}
export async function layout({ requireAuth = false, cliente = false } = {}) {
  // innerHTML solo se usa para esta plantilla estática; nunca para datos de la API.
  document.querySelector("#site-header").innerHTML =
    `<nav class="navbar navbar-expand-lg bg-white border-bottom"><div class="container"><a class="brand" href="index.html" aria-label="Noir, inicio">NOIR</a><button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#main-nav" aria-controls="main-nav" aria-expanded="false" aria-label="Abrir navegación"><span class="navbar-toggler-icon"></span></button><div class="collapse navbar-collapse" id="main-nav"><ul class="navbar-nav ms-auto align-items-lg-center gap-lg-3"><li class="nav-item"><a class="nav-link" href="index.html">Inicio</a></li><li class="nav-item"><a class="nav-link" href="catalogo.html">Vehículos</a></li><li class="nav-item" id="session-nav"></li></ul></div></div></nav>`;
  document.querySelector("#site-footer").innerHTML =
    `<footer class="noir-footer"><div class="container"><div class="d-flex flex-wrap justify-content-between gap-4 mb-4"><div><a href="index.html" class="brand text-white">NOIR</a><p class="small mt-2 mb-0">Elige tu vehículo. Haz tuyo el camino.</p></div><div class="d-flex gap-4 small"><a href="catalogo.html">Catálogo</a><a href="creditos.html">Créditos de fotografías</a></div></div><div class="border-top border-secondary pt-3 d-flex flex-wrap justify-content-between gap-2"><span class="small">Noir · Alquiler de vehículos</span><span class="small text-white-50">Proyecto académico · Herramientas de Desarrollo</span></div></div></footer>`;
  window.addEventListener("noir:session-expired", () => {
    if (requireAuth) loginRedirect();
    else {
      renderSession(null);
      message(
        document.querySelector("#global-notice"),
        "Tu sesión terminó. Inicia sesión para continuar.",
        "warning",
      );
    }
  });
  let user = null;
  if (getToken()) {
    try {
      user = await api("/auth/perfil", { auth: true });
    } catch (error) {
      if (error.status !== 401) {
        message(document.querySelector("#global-notice"), error.message);
        if (requireAuth) return null;
      }
    }
  }
  renderSession(user);
  if (requireAuth && !user) {
    loginRedirect();
    return null;
  }
  if (cliente && user?.rol !== "CLIENTE") {
    document
      .querySelector("main")
      .replaceChildren(
        node(
          "div",
          "container py-5",
          "Esta sección está disponible para cuentas de cliente. Tu cuenta tiene rol administrador.",
        ),
      );
    return null;
  }
  return user;
}
function renderSession(user) {
  const nav = document.querySelector("#session-nav");
  nav.replaceChildren();
  nav.className = "nav-item d-flex flex-wrap align-items-center gap-2";
  if (!user) {
    const login = node("a", "nav-link", "Iniciar sesión"),
      registro = node("a", "btn btn-dark btn-sm", "Crear cuenta");
    login.href = "login.html";
    registro.href = "registro.html";
    nav.append(login, registro);
    highlightNavigation();
    return;
  }
  const personal = node(
    "a",
    "nav-link",
    user.rol === "ADMIN" ? "Administración" : "Mis reservas",
  );
  personal.href =
    user.rol === "ADMIN" ? "administracion.html" : "mis-reservas.html";
  const perfil = node("a", "nav-link", "Mi perfil");
  perfil.href = "perfil.html";
  const logout = node("button", "btn btn-outline-dark btn-sm", "Cerrar sesión");
  logout.type = "button";
  logout.addEventListener("click", () => {
    clearSession();
    location.assign("index.html");
  });
  nav.append(personal, perfil, logout);
  highlightNavigation();
}
function highlightNavigation() {
  const active = location.pathname.split("/").pop() || "index.html";
  const selected = active === "reservar.html" ? "catalogo.html" : active;
  document.querySelectorAll("#main-nav a").forEach((a) => {
    const match = a.getAttribute("href") === selected;
    a.classList.toggle("active", match);
    a.classList.toggle("text-decoration-underline", match);
    if (match) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}
