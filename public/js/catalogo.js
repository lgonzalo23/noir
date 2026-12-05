import { api } from "./api.js";
import {
  layout,
  vehicleCard,
  loading,
  empty,
  message,
  busy,
  node,
} from "./ui.js";
await layout();
const reset = document.querySelector('#filters [type="reset"]');
reset.setAttribute("title", "Restablecer filtros");
new bootstrap.Tooltip(reset, {
  title: "Restablecer filtros",
  trigger: "hover focus",
});
const grid = document.querySelector("#vehicles"),
  form = document.querySelector("#filters");
let version = 0;
const knownBrands = new Set();
async function load(params = "") {
  const current = ++version;
  loading(grid, "Consultando vehículos disponibles…");
  try {
    const vehicles = await api(`/vehiculos${params ? "?" + params : ""}`);
    if (current !== version) return [];
    for (const marca of [...new Set(vehicles.map((v) => v.marca))].sort()) {
      if (knownBrands.has(marca)) continue;
      knownBrands.add(marca);
      const option = node("option", "", marca);
      option.value = marca;
      form.elements.marca.append(option);
    }
    grid.replaceChildren();
    document.querySelector("#vehicle-count").textContent =
      `${vehicles.length} ${vehicles.length === 1 ? "vehículo" : "vehículos"}`;
    if (!vehicles.length)
      empty(
        grid,
        "No encontramos vehículos con esos filtros. Prueba otra selección.",
      );
    else vehicles.forEach((v) => grid.append(vehicleCard(v)));
    return vehicles;
  } catch (error) {
    if (current !== version) return [];
    message(grid, error.message);
    document.querySelector("#vehicle-count").textContent =
      "Catálogo no disponible";
    return [];
  }
}
await load();
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(form))
    if (value) params.set(key, value);
  busy(form.querySelector("[type=submit]"), true, "Buscando…");
  await load(params.toString());
  busy(form.querySelector("[type=submit]"), false);
});
form.addEventListener("reset", () => setTimeout(() => load(), 0));
