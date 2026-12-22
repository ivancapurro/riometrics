/**
 * The card's side of MCP Apps (revision 2026-01-26): JSON-RPC messages with the chat that frames
 * it. The chat sends the answer of `consultar_altura_actual`. Everything in it is placed as text
 * or as an attribute, never as HTML.
 */
(() => {
  const PROTOCOL_VERSION = "2026-01-26";
  const INITIALIZE_ID = 1;
  const METHOD_NOT_FOUND = -32601;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const LATEST_DOT_RADIUS = 3;
  const SAFE_AREA_SIDES = ["top", "right", "bottom", "left"];
  const DIRECTION_MARKS = { sube: "▲", baja: "▼", igual: "=" };
  const CHART_FONT = '600 13px "Barlow Condensed"';
  const NO_CARD_TEXT = "No se pudo armar la tarjeta. El dato está en la respuesta del chat.";
  const NO_DATA_TEXT = "No hay un dato para mostrar. El motivo está en la respuesta del chat.";
  const CANCELLED_TEXT = "La consulta se canceló.";
  /** For the messages that bring no notice of their own. The same words as the page. */
  const NOTICE_TEXT =
    "No es una alerta oficial. Ante una emergencia, seguí las indicaciones de Defensa Civil y de tu Municipio.";

  const page = document.documentElement;
  const card = document.getElementById("tarjeta");
  let handshake = "pending";
  let sizeReport = "idle";
  let reported = { width: 0, height: 0 };

  function send(message) {
    window.parent.postMessage({ jsonrpc: "2.0", ...message }, "*");
  }

  function receive(event) {
    if (event.source !== window.parent || event.data?.jsonrpc !== "2.0") {
      return;
    }
    const message = event.data;
    if (message.method === undefined) {
      finishHandshake(message);
    } else if (message.id === undefined) {
      receiveNotification(message);
    } else {
      answerRequest(message);
    }
  }

  function finishHandshake(message) {
    if (message.id !== INITIALIZE_ID || handshake === "done") {
      return;
    }
    handshake = "done";
    applyHostContext(message.result?.hostContext);
    send({ method: "ui/notifications/initialized" });
    scheduleSizeReport();
    const observer = new ResizeObserver(scheduleSizeReport);
    observer.observe(page);
    observer.observe(document.body);
  }

  function receiveNotification({ method, params }) {
    if (method === "ui/notifications/tool-result") {
      showAnswer(params);
    } else if (method === "ui/notifications/tool-cancelled") {
      show([paragraph("card-message", CANCELLED_TEXT)]);
    } else if (method === "ui/notifications/host-context-changed") {
      applyHostContext(params);
    }
  }

  function answerRequest({ id, method }) {
    if (method === "ping" || method === "ui/resource-teardown") {
      send({ id, result: {} });
      return;
    }
    send({ id, error: { code: METHOD_NOT_FOUND, message: "Method not found" } });
  }

  function applyHostContext(context) {
    if (context?.theme === "light" || context?.theme === "dark") {
      page.style.colorScheme = context.theme;
    }
    for (const side of SAFE_AREA_SIDES) {
      const inset = context?.safeAreaInsets?.[side];
      if (Number.isFinite(inset)) {
        document.body.style.setProperty(`padding-${side}`, `${inset}px`);
      }
    }
  }

  /** Once per frame: measuring inside the observer would make it fire again. */
  function scheduleSizeReport() {
    if (sizeReport === "scheduled") {
      return;
    }
    sizeReport = "scheduled";
    requestAnimationFrame(() => {
      sizeReport = "idle";
      reportSize();
    });
  }

  function reportSize() {
    const width = Math.ceil(window.innerWidth);
    const height = contentHeight();
    if (width === 0 || height === 0) {
      return; // The chat has the card hidden. The observer calls again when it shows.
    }
    if (width === reported.width && height === reported.height) {
      return;
    }
    reported = { width, height };
    send({ method: "ui/notifications/size-changed", params: reported });
  }

  /** The content's own height, also when the chat gives the page a fixed one. */
  function contentHeight() {
    const given = page.style.height;
    page.style.height = "max-content";
    const { height } = page.getBoundingClientRect();
    page.style.height = given;
    return Math.ceil(height);
  }

  function showAnswer(result) {
    const answer = result?.structuredContent;
    if (answer?.tarjeta) {
      show(cardParts(answer.tarjeta));
      void fitChartLabels(answer.tarjeta.grafico); // It never rejects, and nothing waits for it.
      return;
    }
    show([
      paragraph("card-message", answer?.error ?? (result?.isError ? NO_DATA_TEXT : NO_CARD_TEXT)),
      paragraph("card-notice", answer?.aviso ?? NOTICE_TEXT),
    ]);
  }

  /**
   * The drawing leaves room for labels in the card's own font. A chat can block that font, and
   * the system's is wider: a label that does not fit is narrowed instead of cut.
   */
  async function fitChartLabels(drawing) {
    await Promise.allSettled([document.fonts.load(CHART_FONT)]);
    for (const label of card.querySelectorAll('.chart-text[text-anchor="start"]')) {
      const room = drawing.ancho - Number(label.getAttribute("x"));
      if (label.getComputedTextLength() > room) {
        label.setAttribute("textLength", String(room));
        label.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    }
  }

  function show(parts) {
    card.replaceChildren(...parts.filter(Boolean));
    card.setAttribute("aria-busy", "false");
  }

  function cardParts(river) {
    return [
      box("header", "card-header", [
        textElement("h1", "card-city", river.ciudad),
        textElement("span", "card-brand", document.title),
        paragraph("card-place", river.lugar),
      ]),
      box("div", "card-body", [reading(river), river.grafico ? chart(river.grafico) : null]),
    ];
  }

  function reading(river) {
    const status = paragraph("card-status", river.estado?.texto);
    status?.setAttribute("data-level", river.estado?.nivel);
    return box("div", "card-reading", [
      paragraph("card-stale", river.aviso_dato_viejo),
      paragraph("card-height", river.altura),
      status,
      ...(river.movimientos ?? []).map(movement),
      paragraph("card-source", river.lectura),
      paragraph("card-levels", river.niveles),
      paragraph("card-note", river.sin_grafico),
      // Above the chart: a chat may cut the end of a tall card.
      paragraph("card-notice", river.aviso),
    ]);
  }

  function movement({ sentido, texto }) {
    const mark = textElement("span", "card-mark", DIRECTION_MARKS[sentido]);
    mark?.setAttribute("aria-hidden", "true");
    return box("p", "card-movement", [mark, document.createTextNode(` ${texto}`)]);
  }

  function chart(drawing) {
    return box("figure", "card-chart", [
      paragraph("card-chart-title", drawing.titulo),
      chartDrawing(drawing),
      paragraph("card-note", drawing.nota),
      paragraph("card-note", drawing.fuente),
    ]);
  }

  function chartDrawing(drawing) {
    const { ancho, alto, izquierda, derecha, base } = drawing;
    const across = { x1: izquierda, x2: derecha };
    const picture = shape("svg", "card-drawing", { viewBox: `0 0 ${ancho} ${alto}` });
    picture.setAttribute("role", "img");
    picture.setAttribute("aria-label", `${drawing.titulo}. ${drawing.resumen}`);
    picture.append(
      ...drawing.niveles.map(({ nivel, y, zona_y: top }) =>
        shape("rect", "chart-zone", {
          "data-level": nivel,
          x: izquierda,
          y: top,
          width: derecha - izquierda,
          height: y - top,
        }),
      ),
      ...drawing.grilla.map((y) => shape("line", "chart-grid", { ...across, y1: y, y2: y })),
      ...drawing.lineas.map((points) =>
        shape("polygon", "chart-area", { points: closedAt(base, points) }),
      ),
      ...drawing.niveles.map(({ nivel, y }) =>
        shape("line", "chart-level", { ...across, "data-level": nivel, y1: y, y2: y }),
      ),
      ...drawing.lineas.map((points) => shape("polyline", "chart-line", { points })),
      shape("line", "chart-base", { ...across, y1: base, y2: base }),
      shape("circle", "chart-latest", {
        cx: drawing.ultimo.x,
        cy: drawing.ultimo.y,
        r: LATEST_DOT_RADIUS,
      }),
      ...drawing.textos.map(chartText),
    );
    return picture;
  }

  function chartText({ rol, ancla, x, y, texto }) {
    const label = shape("text", "chart-text", { "data-role": rol, "text-anchor": ancla, x, y });
    label.textContent = texto;
    return label;
  }

  /** The line's own points, plus the two corners on the baseline that turn it into an area. */
  function closedAt(base, points) {
    const pairs = points.split(" ");
    const [firstX] = pairs[0].split(",");
    const [lastX] = pairs[pairs.length - 1].split(",");
    return `${firstX},${base} ${points} ${lastX},${base}`;
  }

  function paragraph(className, text) {
    return textElement("p", className, text);
  }

  function textElement(tag, className, text) {
    if (typeof text !== "string") {
      return null;
    }
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text;
    return element;
  }

  function box(tag, className, parts) {
    const element = document.createElement(tag);
    element.className = className;
    element.append(...parts.filter(Boolean));
    return element;
  }

  function shape(tag, className, attributes) {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    element.setAttribute("class", className);
    for (const [name, value] of Object.entries(attributes)) {
      element.setAttribute(name, String(value));
    }
    return element;
  }

  window.addEventListener("message", receive);
  send({
    id: INITIALIZE_ID,
    method: "ui/initialize",
    params: {
      protocolVersion: PROTOCOL_VERSION,
      appInfo: { name: "riometrics", version: "1.0.0" },
      appCapabilities: { availableDisplayModes: ["inline"] },
    },
  });
})();
