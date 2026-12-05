import { api } from "./api.js";
import { layout, vehicleCard, loading, message } from "./ui.js";
await layout();
const grid = document.querySelector("#featured");
loading(grid, "Cargando nuestra selección…");
try {
  const vehicles = await api("/vehiculos");
  grid.replaceChildren();
  const featured = ["Sedán", "SUV", "Pickup"]
    .map((c) => vehicles.find((v) => v.categoria === c))
    .filter(Boolean);
  featured.forEach((v) => grid.append(vehicleCard(v)));
  if (!featured.length)
    message(
      grid,
      "El catálogo no tiene vehículos disponibles por el momento.",
      "secondary",
    );
} catch (error) {
  message(grid, error.message);
}
