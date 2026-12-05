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
  if (imageChoices.some((photo) => photo.value === vehicle.imagen))
    return vehicle.imagen;
  try {
    const url = new URL(vehicle.imagen);
    if (url.protocol === "https:" && !url.username && !url.password)
      return url.href;
  } catch {
    /* Las imágenes antiguas se asocian por modelo. */
  }
  const slug = photos[`${vehicle.marca} ${vehicle.modelo}`];
  return slug ? `img/vehiculos/${slug}.jpg` : null;
}
export const imageChoices = Object.entries(photos).map(([label, slug]) => ({
  label,
  value: `img/vehiculos/${slug}.jpg`,
}));
