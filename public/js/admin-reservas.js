import {
  node,
  loading,
  displayDate,
  money,
  stateBadge,
  todayLima,
} from "./ui.js";
import {
  adminApi,
  notice,
  filters,
  table,
  actionButton,
  actions,
  askConfirmation,
  showDetail,
  matchSearch,
} from "./admin-ui.js";
export function reservationRows(
  reservations,
  { reload, withActions = true } = {},
) {
  return reservations.map((r) => {
    const cells = [
      `#${r.id}`,
      r.clienteNombre,
      `${r.marca} ${r.modelo}`,
      `${displayDate(r.fechaInicio)} → ${displayDate(r.fechaFin)}`,
      `${r.dias} días`,
      money(r.total),
      stateBadge(r.estado),
    ];
    if (withActions) {
      const buttons = [
        actionButton("Ver detalle", async () => {
          const d = await adminApi(`/reservas/${r.id}`);
          showDetail(`Detalle de reserva #${d.id}`, [
            ["Cliente", d.clienteNombre],
            ["Correo", d.clienteCorreo],
            ["Vehículo", `${d.marca} ${d.modelo}`],
            ["Inicio", displayDate(d.fechaInicio)],
            ["Fin", displayDate(d.fechaFin)],
            ["Duración", `${d.dias} días`],
            ["Tarifa aplicada", money(d.precioDiario)],
            ["Costo total", money(d.total)],
            ["Estado", stateBadge(d.estado)],
          ]);
        }),
      ];
      if (r.estado === "CONFIRMADA" && r.fechaInicio >= todayLima())
        buttons.push(
          actionButton(
            "Cancelar reserva",
            () =>
              askConfirmation(
                "Cancelar reserva",
                `¿Deseas cancelar la reserva #${r.id} de ${r.clienteNombre} para ${r.marca} ${r.modelo}? Se conservará el historial y se liberará disponibilidad.`,
                async () => {
                  await adminApi(`/reservas/${r.id}/cancelar`, {
                    method: "PATCH",
                  });
                  notice("Reserva cancelada correctamente.", "success");
                  await reload();
                },
                {
                  danger: true,
                  label: "Sí, cancelar reserva",
                  cancelLabel: "Conservar reserva",
                },
              ),
            true,
          ),
        );
      cells.push(actions(...buttons));
    }
    return { id: r.id, cells };
  });
}
export const reservationHeaders = [
  "ID",
  "Cliente",
  "Vehículo",
  "Fechas",
  "Duración",
  "Total",
  "Estado",
];
export async function reservationsPanel(target) {
  const controls = filters(target, {
      placeholder: "Cliente, correo, vehículo o ID",
      reserva: true,
    }),
    results = node("div");
  target.append(results);
  let reservations = [];
  function render() {
    const filtered = reservations.filter(
      (r) =>
        matchSearch(
          controls.search.value,
          r.clienteNombre,
          r.clienteCorreo,
          `${r.marca} ${r.modelo}`,
          r.id,
        ) &&
        (!controls.status.value || r.estado === controls.status.value),
    );
    table(
      results,
      [...reservationHeaders, "Acciones"],
      reservationRows(filtered, { reload }),
    );
  }
  async function reload() {
    loading(results, "Consultando reservas…");
    reservations = await adminApi("/reservas");
    render();
  }
  controls.form.addEventListener("input", render);
  await reload();
}
