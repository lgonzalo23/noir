import { api } from "./api.js";
import {
  layout,
  node,
  loading,
  empty,
  message,
  money,
  todayLima,
  summary,
  busy,
  image,
  displayDate,
  stateBadge,
} from "./ui.js";
const user = await layout({ requireAuth: true, cliente: true });
if (user?.rol === "CLIENTE") {
  const list = document.querySelector("#reservations"),
    notice = document.querySelector("#reservations-notice"),
    modal = new bootstrap.Modal(document.querySelector("#reservation-modal")),
    cancelModal = new bootstrap.Modal(document.querySelector("#cancel-modal"));
  let pendingId = null;
  if (new URLSearchParams(location.search).has("creada"))
    message(
      notice,
      "Tu reserva fue confirmada. Aquí encontrarás todos sus detalles.",
      "success",
    );
  async function load() {
    loading(list, "Consultando tus reservas…");
    try {
      const reservations = await api("/reservas/mis-reservas", { auth: true });
      list.replaceChildren();
      if (!reservations.length) {
        empty(
          list,
          "Todavía no tienes reservas. Encuentra tu próximo vehículo en el catálogo.",
        );
        const icon = node("i", "bi bi-calendar2 fs-1 d-block mb-3");
        icon.setAttribute("aria-hidden", "true");
        list.firstElementChild.prepend(icon);
        return;
      }
      for (const r of reservations) {
        const card = node("article", "reservation-card mb-3"),
          row = node(
            "div",
            "d-flex flex-wrap align-items-center justify-content-between gap-3",
          ),
          text = node("div");
        text.append(
          node("p", "eyebrow mb-2", `Reserva #${r.id}`),
          node("h2", "h5", `${r.marca} ${r.modelo}`),
          node(
            "p",
            "text-secondary mb-2",
            `${displayDate(r.fechaInicio)} → ${displayDate(r.fechaFin)} · ${r.dias} días`,
          ),
          stateBadge(r.estado),
        );
        const actions = node(
          "div",
          "d-flex flex-wrap align-items-center gap-2",
        );
        actions.append(node("span", "fw-semibold me-3", money(r.total)));
        const detail = node(
          "button",
          "btn btn-outline-dark btn-sm",
          "Ver detalle",
        );
        detail.type = "button";
        detail.addEventListener("click", async () => {
          busy(detail, true);
          try {
            const d = await api(`/reservas/${encodeURIComponent(r.id)}`, {
              auth: true,
            });
            document.querySelector("#detail-title").textContent =
              `Detalle de reserva #${d.id}`;
            summary(document.querySelector("#detail-data"), [
              ["Vehículo", `${d.marca} ${d.modelo}`],
              ["Inicio", displayDate(d.fechaInicio)],
              ["Fin", displayDate(d.fechaFin)],
              ["Días", d.dias],
              ["Tarifa aplicada", money(d.precioDiario)],
              ["Total", money(d.total)],
              ["Estado", stateBadge(d.estado)],
            ]);
            modal.show();
          } catch (error) {
            message(notice, error.message);
          } finally {
            busy(detail, false);
          }
        });
        actions.append(detail);
        if (r.estado === "CONFIRMADA" && r.fechaInicio >= todayLima()) {
          const cancel = node(
            "button",
            "btn btn-outline-danger btn-sm",
            "Cancelar reserva",
          );
          cancel.type = "button";
          cancel.addEventListener("click", () => {
            pendingId = r.id;
            document.querySelector("#cancel-description").textContent =
              `¿Deseas cancelar la reserva #${r.id} de ${r.marca} ${r.modelo}? Se liberará el vehículo para esas fechas.`;
            cancelModal.show();
          });
          actions.append(cancel);
        }
        const vehicle = node(
          "div",
          "d-flex align-items-center gap-3 reservation-vehicle",
        );
        vehicle.append(image(r, "reservation-photo rounded-3"), text);
        row.append(vehicle, actions);
        card.append(row);
        list.append(card);
      }
    } catch (error) {
      message(list, error.message);
    }
  }
  document
    .querySelector("#confirm-cancel")
    .addEventListener("click", async (event) => {
      if (pendingId === null) return;
      const button = event.currentTarget;
      busy(button, true, "Cancelando…");
      try {
        await api(`/reservas/${encodeURIComponent(pendingId)}/cancelar`, {
          method: "PATCH",
          auth: true,
        });
        cancelModal.hide();
        pendingId = null;
        message(notice, "La reserva fue cancelada correctamente.", "success");
        await load();
      } catch (error) {
        cancelModal.hide();
        message(notice, error.message);
      } finally {
        busy(button, false);
      }
    });
  await load();
}
