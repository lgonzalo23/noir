import { layout, summary, message, node, stateBadge } from "./ui.js";
const user = await layout({ requireAuth: true });
if (
  user &&
  document.body.dataset.page === "administracion" &&
  user.rol !== "ADMIN"
) {
  location.replace("perfil.html");
} else if (user) {
  summary(document.querySelector("#profile-data"), [
    ["Nombre completo", user.nombre],
    ["Correo", user.correo],
    ["Rol", user.rol === "CLIENTE" ? "Cliente" : "Administrador"],
    ["Estado", stateBadge(user.activo ? "ACTIVO" : "INACTIVO")],
  ]);
  document.querySelector("#profile-logout")?.remove();
  const initials = user.nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => [...word][0])
    .join("")
    .toLocaleUpperCase("es-PE");
  const avatar = node(
    "div",
    "profile-avatar bg-dark text-white rounded-circle mx-auto mb-4",
    initials,
  );
  avatar.setAttribute("aria-label", `Iniciales de ${user.nombre}`);
  document.querySelector("#profile-data").before(avatar);
  if (document.body.dataset.page === "administracion")
    message(
      document.querySelector("#admin-message"),
      "El acceso de administrador está preparado. El panel de gestión se incorporará en la siguiente etapa.",
      "secondary",
    );
}
