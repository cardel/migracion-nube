// Gráficas SVG pequeñas, sin dependencias.

const NS = "http://www.w3.org/2000/svg";
export const num = (v, d = 0) => v.toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d });

function nodo(nombre, atributos = {}, texto) {
  const e = document.createElementNS(NS, nombre);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  return e;
}

/** El dibujo usa el ancho real, para que el texto conserve su tamaño en cualquier pantalla. */
const anchoDe = (destino) => Math.max(270, Math.round(destino.clientWidth) || 460);

function marcas(min, max, n = 4) {
  const bruto = (max - min) / n || 1;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 5, 10].map((m) => m * potencia).find((p) => p >= bruto);
  const r = [];
  for (let v = Math.ceil(min / paso) * paso; v <= max + paso * 1e-6; v += paso) r.push(Math.abs(v) < paso * 1e-9 ? 0 : v);
  return r;
}

/** series: [{ nombre, color, puntos: [[x, y|null]], trazo? }]. Un y nulo corta la línea. */
export function lineas(destino, { series, ejeX, formato = (v) => num(v), etiqueta, titulo, techo, escalon = false }) {
  const W = anchoDe(destino), H = 220, M = { i: 52, d: 12, s: 10, b: 30 };
  const xs = series.flatMap((s) => s.puntos.map((p) => p[0]));
  const ys = series.flatMap((s) => s.puntos.map((p) => p[1])).filter((y) => y !== null);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(0, ...ys);
  const y1 = Math.max(techo ?? 0, ...ys) || 1;
  const X = (x) => M.i + ((x - x0) / (x1 - x0 || 1)) * (W - M.i - M.d);
  const Y = (y) => H - M.b - ((y - y0) / (y1 - y0 || 1)) * (H - M.s - M.b);
  const svg = nodo("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": titulo });
  for (const v of marcas(y0, y1)) {
    svg.append(nodo("line", { class: v === 0 ? "eje" : "rejilla", x1: M.i, x2: W - M.d, y1: Y(v), y2: Y(v) }),
      nodo("text", { x: M.i - 7, y: Y(v) + 4, "text-anchor": "end" }, formato(v)));
  }
  for (const v of marcas(x0, x1, 5)) svg.append(nodo("text", { x: X(v), y: H - 12, "text-anchor": "middle" }, num(v)));
  svg.append(nodo("text", { x: W - M.d, y: H, "text-anchor": "end" }, ejeX));
  for (const s of series) {
    let d = "", abierto = false, previo = null;
    for (const [x, y] of s.puntos) {
      if (y === null) { abierto = false; continue; }
      if (abierto && escalon) d += `L${X(x).toFixed(1)} ${Y(previo).toFixed(1)}`;
      d += `${abierto ? "L" : "M"}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`;
      abierto = true;
      previo = y;
    }
    svg.append(nodo("path", { d, fill: "none", stroke: s.color, "stroke-width": 2, "stroke-linejoin": "round", ...(s.trazo ? { "stroke-dasharray": s.trazo } : {}) }));
  }
  const cursor = nodo("line", { class: "cursor", y1: M.s, y2: H - M.b, visibility: "hidden" });
  svg.append(cursor);
  const lectura = document.createElement("p");
  lectura.className = "lectura";
  const mover = (ev) => {
    const r = svg.getBoundingClientRect();
    const x = x0 + (((ev.clientX - r.left) / r.width) * W - M.i) / (W - M.i - M.d) * (x1 - x0);
    const base = series[0].puntos;
    const k = base.reduce((m, p, i) => (Math.abs(p[0] - x) < Math.abs(base[m][0] - x) ? i : m), 0);
    cursor.setAttribute("x1", X(base[k][0]));
    cursor.setAttribute("x2", X(base[k][0]));
    cursor.setAttribute("visibility", "visible");
    lectura.textContent = etiqueta(base[k][0], series.map((s) => [s.nombre, s.puntos[k][1]]));
  };
  svg.addEventListener("pointermove", mover);
  svg.addEventListener("pointerdown", mover);
  svg.addEventListener("pointerleave", () => { cursor.setAttribute("visibility", "hidden"); lectura.textContent = ""; });
  destino.replaceChildren(svg, lectura);
}

/** filas: [{ nombre, mediana, desde, hasta }]. Barras horizontales con su intervalo. */
export function barras(destino, { filas, unidad, decimales = 0, titulo }) {
  const W = anchoDe(destino), alto = 34, izq = 132, der = 84;
  const max = Math.max(...filas.map((f) => f.hasta));
  const X = (v) => izq + (v / max) * (W - izq - der);
  const svg = nodo("svg", { viewBox: `0 0 ${W} ${filas.length * alto + 4}`, role: "img", "aria-label": titulo });
  filas.forEach((f, i) => {
    const y = i * alto + 8, medio = y + 9;
    const g = nodo("g");
    g.append(nodo("title", {}, `${f.nombre}: ${num(f.mediana, decimales)} ${unidad}; intervalo del 95 % entre ${num(f.desde, decimales)} y ${num(f.hasta, decimales)}; ${f.n} mediciones`),
      nodo("text", { x: izq - 8, y: medio + 4, "text-anchor": "end" }, f.nombre),
      nodo("rect", { x: izq, y, width: Math.max(2, X(f.mediana) - izq), height: 18, rx: 3, fill: "var(--s1)" }),
      nodo("line", { x1: X(f.desde), x2: X(f.hasta), y1: medio, y2: medio, stroke: "var(--tinta)", "stroke-width": 2 }),
      nodo("text", { class: "valor", x: X(f.hasta) + 7, y: medio + 4 }, `${num(f.mediana, decimales)} ${unidad}`));
    svg.append(g);
  });
  svg.append(nodo("line", { class: "eje", x1: izq, x2: izq, y1: 2, y2: filas.length * alto }));
  destino.replaceChildren(svg);
}

export function leyenda(destino, series) {
  destino.replaceChildren(...series.map((s) => {
    const span = document.createElement("span");
    const i = document.createElement("i");
    i.style.background = s.trazo ? `repeating-linear-gradient(90deg, ${s.color} 0 5px, transparent 5px 8px)` : s.color;
    span.append(i, s.nombre);
    return span;
  }));
}
