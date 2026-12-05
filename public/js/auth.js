import { api } from "./api.js";
import { saveSession, safeNext } from "./session.js";
import { layout, message, busy } from "./ui.js";
await layout();
// Botones accesibles: no envían el formulario ni cambian la contraseña.
for (const input of document.querySelectorAll('input[type="password"]')) {
  const group = document.createElement("div");
  group.className = "input-group";
  input.before(group);
  group.append(input);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-outline-secondary";
  button.setAttribute("aria-controls", input.id);
  button.setAttribute("aria-pressed", "false");
  const label =
    input.id === "confirmacion" ? "confirmación de contraseña" : "contraseña";
  button.setAttribute("aria-label", `Mostrar ${label}`);
  const icon = document.createElement("i");
  icon.className = "bi bi-eye";
  icon.setAttribute("aria-hidden", "true");
  button.append(icon);
  group.append(button);
  button.addEventListener("click", () => {
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    button.setAttribute("aria-pressed", String(visible));
    button.setAttribute(
      "aria-label",
      `${visible ? "Ocultar" : "Mostrar"} ${label}`,
    );
    icon.className = visible ? "bi bi-eye-slash" : "bi bi-eye";
  });
}
const form = document.querySelector("#auth-form"),
  register = document.body.dataset.page === "registro",
  next = safeNext(),
  params = new URLSearchParams(location.search);
if (!register && params.has("registrado"))
  message(
    document.querySelector("#form-notice"),
    "Tu cuenta está lista. Inicia sesión para continuar.",
    "success",
  );
if (!register && params.has("expired"))
  message(
    document.querySelector("#form-notice"),
    "Inicia sesión para continuar con tu cuenta.",
    "warning",
  );
document.querySelector("#auth-switch").href =
  `${register ? "login" : "registro"}.html?next=${encodeURIComponent(next)}`;
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  message(document.querySelector("#form-notice"), "");
  if (!form.reportValidity()) return;
  const password = form.elements.password.value;
  if (new TextEncoder().encode(password).length > 72) {
    message(
      document.querySelector("#form-notice"),
      "La contraseña es demasiado larga. Usa menos caracteres, especialmente si incluyes tildes o símbolos.",
    );
    return;
  }
  if (register && password !== form.elements.confirmacion.value) {
    message(
      document.querySelector("#form-notice"),
      "Las contraseñas no coinciden.",
    );
    return;
  }
  const body = { correo: form.elements.correo.value.trim(), password };
  if (register) body.nombre = form.elements.nombre.value.trim();
  const button = form.querySelector("[type=submit]");
  busy(button, true);
  try {
    const data = await api(register ? "/auth/registro" : "/auth/login", {
      method: "POST",
      body,
    });
    form.reset();
    if (register)
      location.assign(
        `login.html?registrado=1&next=${encodeURIComponent(next)}`,
      );
    else {
      saveSession(data);
      location.assign(
        data.usuario.rol === "ADMIN" ? "administracion.html" : next,
      );
    }
  } catch (error) {
    message(document.querySelector("#form-notice"), error.message);
  } finally {
    busy(button, false);
  }
});
