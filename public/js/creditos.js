import { layout, node, message } from "./ui.js";
await layout();
const target = document.querySelector("#credits");
try {
  const response = await fetch("img/creditos.json");
  if (!response.ok) throw new Error("No se pudieron cargar los créditos.");
  for (const c of await response.json()) {
    const row = node("article", "credit-row");
    row.append(
      node("h2", "h6", c.titulo.replace(/^File:/, "")),
      node(
        "p",
        "small mb-1",
        `Autor: ${c.autor}. Licencia: ${c.licencia}. Archivo local: ${c.archivo}.`,
      ),
    );
    for (const [label, url] of [
      ["Fuente original", c.fuente],
      ["Licencia", c.licenciaUrl],
    ]) {
      if (!url || !/^https?:\/\//.test(url)) continue;
      const link = node("a", "small me-3", label);
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      row.append(link);
    }
    row.append(
      node(
        "p",
        "small-note mt-2 mb-0",
        "Fotografía obtenida de la fuente enlazada. Encuadre visual mediante CSS; archivo sin retoques. Se conserva la licencia indicada para cada fotografía.",
      ),
    );
    target.append(row);
  }
} catch (error) {
  message(target, error.message);
}
