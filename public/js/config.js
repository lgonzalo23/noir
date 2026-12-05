// Configurar aquí la URL pública real al desplegar, incluyendo /api.
// '/api' utiliza el mismo origen detrás de Docker/Azure con proxy inverso.
const BACKEND_URL = "";
const LOCAL_BACKEND_PORT = 18080;
// El servidor estático independiente usa 5500; Docker utiliza el mismo origen.
const local =
  ["localhost", "127.0.0.1"].includes(location.hostname) &&
  location.port === "5500";
export const config = Object.freeze({
  apiBaseUrl:
    BACKEND_URL ||
    (local
      ? `http://localhost:${LOCAL_BACKEND_PORT}/api`
      : location.hostname.endsWith(".github.io")
        ? ""
        : "/api"),
  requestTimeoutMs: 15000,
});
