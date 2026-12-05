import { api } from "./api.js";
import { node, message, busy, summary, stateBadge } from "./ui.js";
export const adminApi = (path, options = {}) =>
  api("/admin" + path, { ...options, auth: true });
export const notice = (text, type = "danger") =>
  message(document.querySelector("#admin-notice"), text, type);
export const accountBadge = (active) =>
  stateBadge(active ? "ACTIVO" : "INACTIVO");
export function actionButton(label, action, danger = false) {
  const button = node(
    "button",
    `btn btn-sm ${danger ? "btn-outline-danger" : "btn-outline-dark"}`,
    label,
  );
  button.type = "button";
  button.addEventListener("click", async () => {
    try {
      await action();
    } catch (error) {
      notice(error.message);
    }
  });
  return button;
}
export function actions(...buttons) {
  const div = node("div", "d-flex flex-wrap gap-2");
  div.append(...buttons);
  return div;
}
export function table(target, headers, rows) {
  const wrapper = node(
    "div",
    "table-responsive admin-table-container border rounded-3 bg-white",
  );
  const table = node(
    "table",
    "table table-hover admin-table align-middle mb-0",
  );
  const caption = node(
    "caption",
    "visually-hidden",
    document.querySelector("#admin-title").textContent,
  );
  table.append(caption);
  const head = node("thead", "table-light"),
    hr = node("tr");
  headers.forEach((h) => {
    const th = node("th", "px-3 py-3", h);
    if (h === "Total" || h === "Precio diario") th.classList.add("text-end");
    th.scope = "col";
    hr.append(th);
  });
  head.append(hr);
  table.append(head);
  const body = node("tbody");
  for (const row of rows) {
    const tr = node("tr");
    if (row.id !== undefined) tr.dataset.id = row.id;
    for (const [index, cell] of row.cells.entries()) {
      const td = node("td", "px-3 py-2");
      if (headers[index] === "Total" || headers[index] === "Precio diario")
        td.classList.add("text-end", "text-nowrap", "admin-money");
      if (cell instanceof Node) td.append(cell);
      else td.textContent = String(cell ?? "");
      tr.append(td);
    }
    body.append(tr);
  }
  if (!rows.length) {
    const tr = node("tr"),
      td = node(
        "td",
        "text-center text-secondary p-5",
        "No hay resultados para esta selección.",
      );
    td.colSpan = headers.length;
    tr.append(td);
    body.append(tr);
  }
  table.append(body);
  wrapper.append(table);
  target.replaceChildren(wrapper);
}
export function filters(
  target,
  { placeholder, categories = false, roles = false, reserva = false } = {},
) {
  const form = node("form", "form-panel p-3 mb-4");
  form.setAttribute("aria-label", "Filtros administrativos");
  const row = node("div", "row g-3 align-items-end");
  function field(
    label,
    control,
    size = reserva ? "col-sm-4 col-xl-3" : "col-sm-6 col-xl-3",
  ) {
    const col = node("div", size),
      l = node("label", "form-label", label);
    l.htmlFor = control.id;
    col.append(l, control);
    row.append(col);
    return control;
  }
  const search = node("input", "form-control");
  search.id = "admin-search";
  search.type = "search";
  search.placeholder = placeholder || "Buscar";
  field("Buscar", search, reserva ? "col-sm-8 col-xl-9" : "col-sm-12 col-xl-6");
  function select(id, label, options) {
    const e = node("select", "form-select");
    e.id = id;
    for (const [value, text] of options) {
      const o = node("option", "", text);
      o.value = value;
      e.append(o);
    }
    return field(label, e);
  }
  const status = select(
    "admin-status",
    "Estado",
    reserva
      ? [
          ["", "Todos"],
          ["CONFIRMADA", "Confirmada"],
          ["CANCELADA", "Cancelada"],
        ]
      : [
          ["", "Todos"],
          ["true", "Activo"],
          ["false", "Inactivo"],
        ],
  );
  const category = categories
    ? select("admin-category", "Categoría", [
        ["", "Todas"],
        ["Sedán", "Sedán"],
        ["SUV", "SUV"],
        ["Pickup", "Pickup"],
      ])
    : null;
  const role = roles
    ? select("admin-role", "Rol", [
        ["", "Todos"],
        ["CLIENTE", "Cliente"],
        ["ADMIN", "Administrador"],
      ])
    : null;
  form.append(row);
  form.addEventListener("submit", (event) => event.preventDefault());
  target.append(form);
  return { form, search, status, category, role };
}
export function showDetail(title, entries) {
  document.querySelector("#admin-detail-title").textContent = title;
  summary(document.querySelector("#admin-detail-data"), entries);
  const dl = document.querySelector("#admin-detail-data .summary-list");
  for (const dt of [...dl.querySelectorAll("dt.border-top")]) {
    const dd = dt.nextElementSibling;
    const row = node("div", "admin-total-row border-top pt-3 mt-2");
    dl.insertBefore(row, dt);
    for (const item of [dt, dd])
      item.classList.remove("border-top", "pt-3", "mt-2");
    row.append(dt, dd);
  }
  bootstrap.Modal.getOrCreateInstance(
    document.querySelector("#admin-detail-modal"),
  ).show();
}
let pending = null;
export function askConfirmation(
  title,
  text,
  action,
  { danger = false, label = "Confirmar", cancelLabel = "Volver" } = {},
) {
  pending = action;
  document.querySelector("#admin-confirm-title").textContent = title;
  document.querySelector("#admin-confirm-text").textContent = text;
  document.querySelector("#admin-confirm-back").textContent = cancelLabel;
  const button = document.querySelector("#admin-confirm-action");
  button.className = `btn ${danger ? "btn-danger" : "btn-dark"}`;
  button.textContent = label;
  bootstrap.Modal.getOrCreateInstance(
    document.querySelector("#admin-confirm-modal"),
  ).show();
}
document
  .querySelector("#admin-confirm-action")
  .addEventListener("click", async (event) => {
    if (!pending) return;
    const button = event.currentTarget;
    busy(button, true);
    try {
      await pending();
      pending = null;
      bootstrap.Modal.getOrCreateInstance(
        document.querySelector("#admin-confirm-modal"),
      ).hide();
    } catch (error) {
      bootstrap.Modal.getOrCreateInstance(
        document.querySelector("#admin-confirm-modal"),
      ).hide();
      notice(error.message);
    } finally {
      busy(button, false);
    }
  });
export function matchSearch(search, ...values) {
  const term = search.trim().toLocaleLowerCase("es-PE");
  return values.some((v) =>
    String(v).toLocaleLowerCase("es-PE").includes(term),
  );
}
