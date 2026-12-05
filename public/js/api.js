import { config } from "./config.js";
import { getToken, clearSession } from "./session.js";
export class ApiError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}
export async function api(path, { method = "GET", body, auth = false } = {}) {
  if (!config.apiBaseUrl)
    throw new ApiError(
      "La conexión con el servidor aún no está configurada. Revisa js/config.js.",
    );
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (!token) {
      expire();
      throw new ApiError("Tu sesión terminó. Vuelve a iniciar sesión.", 401);
    }
    headers.Authorization = `Bearer ${token}`;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs);
  try {
    const response = await fetch(config.apiBaseUrl.replace(/\/$/, "") + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
      credentials: "omit",
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status === 401 && auth) expire();
      const defaults = {
        400: "Revisa los datos ingresados.",
        401: "Correo o contraseña incorrectos.",
        403: "Tu cuenta no tiene permiso para esta operación.",
        404: "No encontramos el recurso solicitado.",
        409: "No se puede completar la operación. Revisa la disponibilidad.",
      };
      const details = Object.values(data?.errores || {}).filter(
        (v) => typeof v === "string",
      );
      throw new ApiError(
        details.length
          ? details.join(". ")
          : data?.mensaje ||
              defaults[response.status] ||
              "El servidor no pudo completar la solicitud.",
        response.status,
      );
    }
    if (data === null)
      throw new ApiError("El servidor devolvió una respuesta inesperada.");
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      error.name === "AbortError"
        ? "La conexión tardó demasiado. Inténtalo nuevamente."
        : "No pudimos conectar con Noir. Comprueba que el backend esté disponible.",
    );
  } finally {
    clearTimeout(timer);
  }
}
function expire() {
  clearSession();
  window.dispatchEvent(new Event("noir:session-expired"));
}
