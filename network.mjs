// Los dos juegos son locales. Vigilar también beacons y sockets, sin guardar URLs.
export function watchNetwork(page, errors) {
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/cdn-cgi/rum")) return;
    if (
      pathname.startsWith("/api/") ||
      ["xhr", "fetch", "eventsource", "ping"].includes(request.resourceType()) ||
      request.method() === "POST"
    ) {
      errors.push("Tráfico dinámico inesperado: " + request.resourceType());
    }
  });
  page.on("websocket", () => errors.push("WebSocket inesperado"));
}
