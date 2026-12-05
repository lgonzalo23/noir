// Asociación de fotografías reales por modelo; el catálogo y los precios vienen de la API.
const photos = {
  "Toyota Corolla": "toyota-corolla",
  "Hyundai Elantra": "hyundai-elantra",
  "Kia Cerato": "kia-cerato",
  "Hyundai Tucson": "hyundai-tucson",
  "Mazda CX-5": "mazda-cx-5",
  "Toyota RAV4": "toyota-rav4",
  "Toyota Hilux": "toyota-hilux",
  "Ford Ranger": "ford-ranger",
  "Nissan Frontier": "nissan-frontier",
};
export function photoFor(vehicle) {
  const slug = photos[`${vehicle.marca} ${vehicle.modelo}`];
  return slug ? `img/vehiculos/${slug}.jpg` : null;
}
