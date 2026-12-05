import { node, image, money, busy, message, loading } from "./ui.js";
import { imageChoices, photoFor } from "./images.js";
import {
  adminApi,
  notice,
  filters,
  table,
  actionButton,
  actions,
  askConfirmation,
  accountBadge,
  matchSearch,
} from "./admin-ui.js";
export async function vehiclesPanel(target) {
  const create = actionButton("Registrar vehículo", () => openForm());
  create.className = "btn btn-dark";
  const plus = node("i", "bi bi-plus-lg me-2");
  plus.setAttribute("aria-hidden", "true");
  create.prepend(plus);
  document.querySelector("#admin-heading-actions").prepend(create);
  const controls = filters(target, {
    placeholder: "Marca, modelo o placa",
    categories: true,
  });
  const results = node("div");
  target.append(results);
  let vehicles = [],
    editing = null;
  const form = document.querySelector("#admin-vehicle-form"),
    modal = bootstrap.Modal.getOrCreateInstance(
      document.querySelector("#admin-edit-modal"),
    );
  const imageSelect = document.querySelector("#av-imagen"),
    url = document.querySelector("#av-url");
  imageSelect.replaceChildren();
  for (const photo of imageChoices) {
    const option = node("option", "", photo.label);
    option.value = photo.value;
    imageSelect.append(option);
  }
  const external = node("option", "", "Usar URL HTTPS");
  external.value = "external";
  imageSelect.append(external);
  function imageMode() {
    const custom = imageSelect.value === "external";
    document.querySelector("#av-url-group").hidden = !custom;
    url.required = custom;
    url.disabled = !custom;
    preview();
  }
  imageSelect.addEventListener("change", imageMode);
  url.addEventListener("input", preview);
  function preview() {
    let src = imageSelect.value;
    if (src === "external") {
      try {
        const parsed = new URL(url.value.trim());
        src =
          parsed.protocol === "https:" && !parsed.username && !parsed.password
            ? parsed.href
            : null;
      } catch {
        src = null;
      }
    }
    const target = document.querySelector("#av-preview");
    const img = image({ imagen: src }, "admin-preview-photo rounded-3");
    img.alt = src
      ? "Vista previa de la fotografía del vehículo"
      : "Selecciona una fotografía válida para ver la vista previa";
    target.replaceChildren(img);
  }
  function openForm(vehicle = null) {
    editing = vehicle?.id ?? null;
    form.reset();
    message(document.querySelector("#admin-form-notice"), "");
    document.querySelector("#admin-edit-title").textContent = vehicle
      ? "Editar vehículo"
      : "Registrar vehículo";
    form.querySelector('[type="submit"]').textContent = vehicle
      ? "Guardar cambios"
      : "Guardar vehículo";
    if (vehicle) {
      for (const key of [
        "marca",
        "modelo",
        "placa",
        "categoria",
        "precioDiario",
        "transmision",
      ])
        form.elements[key].value = vehicle[key];
      const src = photoFor(vehicle);
      if (imageChoices.some((p) => p.value === src)) imageSelect.value = src;
      else {
        imageSelect.value = "external";
        url.value = src || "";
      }
    }
    imageMode();
    modal.show();
  }
  function render() {
    const filtered = vehicles.filter(
      (v) =>
        matchSearch(controls.search.value, v.marca, v.modelo, v.placa) &&
        (!controls.status.value ||
          String(v.activo) === controls.status.value) &&
        (!controls.category.value || v.categoria === controls.category.value),
    );
    table(
      results,
      [
        "Fotografía",
        "Vehículo",
        "Placa",
        "Categoría",
        "Transmisión",
        "Precio diario",
        "Estado",
        "Acciones",
      ],
      filtered.map((v) => ({
        id: v.id,
        cells: [
          image(v, "admin-photo rounded-3"),
          `${v.marca} ${v.modelo}`,
          v.placa,
          v.categoria,
          v.transmision,
          money(v.precioDiario),
          accountBadge(v.activo),
          actions(
            actionButton("Editar", () => openForm(v)),
            actionButton(
              v.activo ? "Desactivar" : "Activar",
              () =>
                askConfirmation(
                  v.activo ? "Desactivar vehículo" : "Activar vehículo",
                  `${v.activo ? "Desactivar" : "Activar"} ${v.marca} ${v.modelo}, placa ${v.placa}. Las reservas existentes se conservarán.`,
                  async () => {
                    await adminApi(`/vehiculos/${v.id}/estado`, {
                      method: "PATCH",
                      body: { activo: !v.activo },
                    });
                    notice("Estado del vehículo actualizado.", "success");
                    await reload();
                  },
                  { danger: v.activo },
                ),
              v.activo,
            ),
          ),
        ],
      })),
    );
  }
  async function reload() {
    loading(results, "Consultando vehículos…");
    vehicles = await adminApi("/vehiculos");
    render();
  }
  controls.form.addEventListener("input", render);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const body = Object.fromEntries(new FormData(form));
    body.precioDiario = Number(body.precioDiario);
    body.imagen =
      imageSelect.value === "external" ? url.value.trim() : imageSelect.value;
    if (imageSelect.value === "external") {
      try {
        const parsed = new URL(body.imagen);
        if (parsed.protocol !== "https:" || parsed.username || parsed.password)
          throw new Error();
      } catch {
        message(
          document.querySelector("#admin-form-notice"),
          "Ingresa una URL HTTPS válida, sin usuario ni contraseña.",
        );
        return;
      }
    }
    const button = form.querySelector("[type=submit]");
    busy(button, true);
    try {
      await adminApi(editing ? `/vehiculos/${editing}` : "/vehiculos", {
        method: editing ? "PUT" : "POST",
        body,
      });
      modal.hide();
      notice(
        editing
          ? "Vehículo actualizado correctamente."
          : "Vehículo registrado correctamente.",
        "success",
      );
      await reload();
    } catch (error) {
      message(document.querySelector("#admin-form-notice"), error.message);
    } finally {
      busy(button, false);
    }
  });
  await reload();
}
