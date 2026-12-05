export function saveSession(auth) {
  sessionStorage.setItem("noir.token", auth.token);
  sessionStorage.setItem(
    "noir.expiration",
    String(Date.now() + auth.expiresIn * 1000),
  );
}
export function clearSession() {
  sessionStorage.removeItem("noir.token");
  sessionStorage.removeItem("noir.expiration");
}
export function getToken() {
  if (Number(sessionStorage.getItem("noir.expiration")) <= Date.now()) {
    clearSession();
    return null;
  }
  return sessionStorage.getItem("noir.token");
}
export function safeNext(fallback = "perfil.html") {
  const value = new URLSearchParams(location.search).get("next") || fallback;
  return /^(perfil|reservar|mis-reservas|catalogo)\.html(?:\?[^#]*)?$/.test(
    value,
  )
    ? value
    : fallback;
}
