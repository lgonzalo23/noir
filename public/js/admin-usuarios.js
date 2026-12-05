import { node, loading } from "./ui.js";
import {
  adminApi,
  notice,
  filters,
  table,
  actionButton,
  actions,
  askConfirmation,
  accountBadge,
  showDetail,
  matchSearch,
} from "./admin-ui.js";
export async function usersPanel(target, currentUser) {
  const controls = filters(target, {
      placeholder: "Nombre o correo",
      roles: true,
    }),
    results = node("div");
  target.append(results);
  let users = [];
  function render() {
    const filtered = users.filter(
      (u) =>
        matchSearch(controls.search.value, u.nombre, u.correo) &&
        (!controls.status.value ||
          String(u.activo) === controls.status.value) &&
        (!controls.role.value || u.rol === controls.role.value),
    );
    table(
      results,
      ["Nombre completo", "Correo", "Rol", "Estado", "Acciones"],
      filtered.map((u) => {
        const detail = actionButton("Ver datos", async () => {
          const data = await adminApi(`/usuarios/${u.id}`);
          showDetail("Datos del usuario", [
            ["Nombre completo", data.nombre],
            ["Correo", data.correo],
            ["Rol", data.rol === "ADMIN" ? "Administrador" : "Cliente"],
            ["Estado", accountBadge(data.activo)],
          ]);
        });
        const state = actionButton(
          u.activo ? "Desactivar" : "Activar",
          () =>
            askConfirmation(
              u.activo ? "Desactivar cuenta" : "Activar cuenta",
              `${u.activo ? "Desactivar" : "Activar"} la cuenta de ${u.nombre} (${u.correo}).`,
              async () => {
                await adminApi(`/usuarios/${u.id}/estado`, {
                  method: "PATCH",
                  body: { activo: !u.activo },
                });
                notice("Estado de la cuenta actualizado.", "success");
                await reload();
              },
              { danger: u.activo },
            ),
          u.activo,
        );
        if (u.id === currentUser.id) {
          state.disabled = true;
          state.title = "No puedes desactivar tu propia cuenta";
          state.setAttribute("aria-describedby", `own-account-${u.id}`);
        }
        const buttons = actions(detail, state);
        if (u.id === currentUser.id) {
          const explanation = node(
            "span",
            "small text-secondary w-100",
            "Tu cuenta no puede desactivarse.",
          );
          explanation.id = `own-account-${u.id}`;
          buttons.append(explanation);
        }
        return {
          id: u.id,
          cells: [
            u.nombre,
            u.correo,
            u.rol === "ADMIN" ? "Administrador" : "Cliente",
            accountBadge(u.activo),
            buttons,
          ],
        };
      }),
    );
  }
  async function reload() {
    loading(results, "Consultando usuarios…");
    users = await adminApi("/usuarios");
    render();
  }
  controls.form.addEventListener("input", render);
  await reload();
}
