import { vpn, recomendar, archivos, leerLista, leerVariables, SISTEMAS, EJEMPLOS } from "./modelo.js";
import { simular } from "./simulacion.js";
import { lineas, barras, leyenda, num } from "./graficas.js";
import { DATOS } from "./datos.js";

const $ = (id) => document.getElementById(id);
const lista = (ul, textos) => ul.replaceChildren(...textos.map((t) => Object.assign(document.createElement("li"), { textContent: t })));

/* Guía */
const guia = $("formulario");
const campo = (n) => guia.elements.namedItem(n);
for (const [id, s] of Object.entries(SISTEMAS)) campo("sistema").append(new Option(s.nombre, id));

const SI_NO = ["guardaDatos", "direccionFija", "nucleoPropio", "variosServidores", "escalaSola", "hayReemplazo", "sePuedeRefactorizar", "plataformaCompatible"];
const TEXTO = ["nombre", "sistema", "paquetes", "variables", "orden"];
const NUMERO = ["bits", "puerto", "memoria", "cpu"];
const COSTOS = ["migracion", "actual", "nube", "ganancia", "periodos", "tasa"];

function llenar(caso) {
  for (const n of SI_NO) campo(n).checked = caso[n];
  for (const n of [...TEXTO, ...NUMERO]) campo(n).value = caso[n];
  for (const n of COSTOS) campo(n).value = caso.costos[n];
}

function numero(n) {
  const c = campo(n);
  const v = Number(c.value);
  const min = c.min ? Number(c.min) : -Infinity, max = c.max ? Number(c.max) : Infinity; // un select no tiene min ni max
  return c.value.trim() === "" || Number.isNaN(v) ? (Number.isFinite(min) ? min : 0) : Math.min(max, Math.max(min, v));
}

function respuestas() {
  const a = {};
  for (const n of SI_NO) a[n] = campo(n).checked;
  for (const n of TEXTO) a[n] = campo(n).value;
  for (const n of NUMERO) a[n] = numero(n);
  a.puerto = Math.round(a.puerto);
  a.memoria = Math.round(a.memoria);
  a.costos = Object.fromEntries(COSTOS.map((n) => [n, numero(n)]));
  a.costos.periodos = Math.round(a.costos.periodos);
  return a;
}

let elegido = "Dockerfile";
function pintarArchivos(a) {
  const todos = archivos(a);
  const nombres = Object.keys(todos);
  $("archivos").hidden = nombres.length === 0;
  $("sin-archivos").hidden = nombres.length > 0;
  if (!nombres.length) return;
  $("pestanas").replaceChildren(...nombres.map((n) => {
    const b = Object.assign(document.createElement("button"), { type: "button", textContent: n });
    b.setAttribute("aria-selected", n === elegido);
    b.setAttribute("role", "tab");
    b.addEventListener("click", () => { elegido = n; pintarArchivos(respuestas()); [...$("pestanas").children].find((x) => x.textContent === n).focus(); });
    return b;
  }));
  $("codigo").textContent = todos[elegido];
  const malos = [...leerLista(a.paquetes).rechazadas, ...leerVariables(a.variables).rechazadas];
  $("rechazados").textContent = malos.length ? `No se incluyó, por no tener forma de paquete o de variable: ${malos.join(", ")}` : "";
}

function pintarGuia() {
  const a = respuestas();
  const { antes, ahora } = recomendar(a);
  $("destino-antes").textContent = antes.destino;
  $("razon-antes").textContent = antes.razones.join(" ");
  $("destino-ahora").textContent = ahora.destino;
  $("razon-ahora").textContent = ahora.razones.join(" ");
  lista($("avisos"), ahora.avisos);
  const c = a.costos;
  const r = vpn(c);
  $("vpn").textContent = num(r.valor, 1);
  $("vpn-lectura").textContent = r.valor < 0
    ? "El valor es negativo: con estos costos la metodología recomienda no migrar."
    : r.recuperacion === 0 ? "No hay inversión por recuperar."
    : `El valor es positivo y la inversión se recupera en el período ${r.recuperacion}.`;
  lineas($("grafica-vpn"), {
    titulo: "Valor presente neto acumulado por período", ejeX: "períodos",
    series: [{ nombre: "VPN", color: "var(--s1)", puntos: r.serie.map((v, i) => [i, v]) }],
    etiqueta: (x, [[, v]]) => `Período ${x}: ${num(v, 1)}`,
  });
  pintarArchivos(a);
}
guia.addEventListener("input", pintarGuia);
guia.addEventListener("submit", (e) => e.preventDefault());
const botones = EJEMPLOS.map(({ titulo }, i) => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: titulo });
  b.addEventListener("click", () => { cargar(i); pintarGuia(); });
  return b;
});
$("ejemplos").append(...botones);
function cargar(i) {
  llenar(EJEMPLOS[i].caso);
  $("nota-ejemplo").textContent = EJEMPLOS[i].nota;
  botones.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
}
$("copiar").addEventListener("click", async () => {
  const b = $("copiar");
  try { await navigator.clipboard.writeText($("codigo").textContent); b.textContent = "Copiado"; }
  catch { b.textContent = "Seleccione el texto y cópielo"; }
  setTimeout(() => { b.textContent = "Copiar"; }, 1800);
});

/* Simulación, con los valores medidos */
const medida = (p) => ({
  arranque: DATOS.arranque[p].segundos.mediana,
  capacidad: DATOS.carga[`${p}|8`].por_segundo.mediana,
  servicio: DATOS.carga[`${p}|1`].mediana_ms.mediana,
});
const PLATAFORMAS = [
  { nombre: "Máquina virtual", color: "var(--s1)", ...medida("vm") },
  { nombre: "Docker, núcleo fijo", color: "var(--s2)", ...medida("docker-nucleo") },
  { nombre: "Kubernetes, por cuota", color: "var(--s3)", ...medida("kubernetes") },
];
const sim = $("controles");
const control = (n) => sim.elements.namedItem(n);

function pintarSimulacion() {
  const v = (n) => Number(control(n).value);
  for (const salida of sim.querySelectorAll("output")) salida.textContent = num(v(salida.htmlFor.value), salida.dataset.d ?? 0);
  const carga = { base: v("base"), pico: v("pico"), inicio: 60, rampa: v("rampa"), duracion: 90 };
  const opciones = { minimo: v("minimo"), maximo: Math.max(v("minimo"), v("maximo")), objetivo: 0.7, revision: 15, caida: control("caida").checked ? 100 : null };
  const extra = v("extra");
  const total = 300;
  const r = PLATAFORMAS.map((p) => ({ ...p, ...simular(carga, { ...p, arranque: p.arranque + extra }, opciones, total) }));
  const de = (clave) => r.map((p) => ({ nombre: p.nombre, color: p.color, puntos: p.puntos.map((q) => [q.t, q[clave]]) }));
  const texto = (u, d = 0) => (x, vs) => `${num(x, 1)} s · ` + vs.map(([n, y]) => `${n}: ${y === null ? "sin servicio" : `${num(y, d)}${u}`}`).join(" · ");
  const llegada = { nombre: "Peticiones que llegan", color: "var(--tinta)", trazo: "5 3", puntos: r[0].puntos.map((q) => [q.t, q.demanda]) };
  leyenda($("leyenda-sim"), [...PLATAFORMAS, llegada]);
  lineas($("sim-capacidad"), { titulo: "Capacidad y carga por segundo", ejeX: "segundos", series: [...de("capacidad"), llegada], etiqueta: texto("/s"), escalon: true });
  lineas($("sim-latencia"), { titulo: "Tiempo de respuesta", ejeX: "segundos", series: de("latencia").map((s) => ({ ...s, puntos: s.puntos.map(([x, y]) => [x, y === null ? null : y / 1000]) })), formato: (y) => num(y, y % 1 ? 2 : 0), etiqueta: texto(" s", 2) });
  lineas($("sim-instancias"), { titulo: "Instancias listas", ejeX: "segundos", series: de("instancias"), etiqueta: texto(""), techo: 2, escalon: true });
  $("tabla-sim").replaceChildren(...r.map((p) => {
    const tr = document.createElement("tr");
    const peor = p.resumen.peorLatencia;
    const celdas = [p.nombre, `${num(p.arranque + extra, 1)} s`, `${num(p.capacidad)}/s`, peor === null ? "sin servicio" : peor < 1000 ? `${num(peor)} ms` : `${num(peor / 1000, 1)} s`,
      `${num(p.resumen.lentas * 100, 1)} %`, num(p.resumen.maxInstancias), num(p.resumen.instanciaSegundos / 60, 1)];
    celdas.forEach((t, i) => { const td = document.createElement(i ? "td" : "th"); td.textContent = t; if (i) td.className = "n"; else td.scope = "row"; tr.append(td); });
    return tr;
  }));
}
sim.addEventListener("input", pintarSimulacion);
sim.addEventListener("submit", (e) => e.preventDefault());

/* Experimento */
const NOMBRES = { vm: "Máquina virtual", docker: "Docker, cuota", "docker-nucleo": "Docker, núcleo fijo", containerd: "containerd, cuota", kubernetes: "Kubernetes, cuota" };
const filas = (f) => Object.entries(NOMBRES).map(([id, nombre]) => ({ nombre, ...f(id) }));
function pintarExperimento() {
  barras($("exp-arranque"), { titulo: "Segundos hasta la primera respuesta", unidad: "s", decimales: 2, filas: filas((p) => DATOS.arranque[p].segundos) });
  barras($("exp-memoria"), { titulo: "Memoria ocupada en el anfitrión", unidad: "MiB", filas: filas((p) => DATOS.arranque[p].memoria_carga_mib) });
  barras($("exp-uno"), { titulo: "Tiempo de respuesta con un usuario", unidad: "ms", decimales: 2, filas: filas((p) => DATOS.carga[`${p}|1`].mediana_ms) });
  barras($("exp-ocho"), { titulo: "Peticiones por segundo con ocho usuarios", unidad: "/s", filas: filas((p) => DATOS.carga[`${p}|8`].por_segundo) });
  barras($("exp-p95"), { titulo: "Percentil 95 con ocho usuarios", unidad: "ms", decimales: 1, filas: filas((p) => DATOS.carga[`${p}|8`].p95_ms) });
  barras($("exp-escala"), { titulo: "Peticiones por segundo según las réplicas de Kubernetes", unidad: "/s", filas: ["1", "2", "4"].map((n) => ({ nombre: n === "1" ? "1 réplica" : `${n} réplicas`, ...DATOS.escalado[n].por_segundo })) });
}
const e = DATOS.equipo;
$("equipo").textContent = `${e.cpu}, núcleo ${e.nucleo}, QEMU ${e.qemu}, Docker ${e.docker}, containerd ${e.containerd.replace("v", "")}, Kubernetes ${e.kubernetes.replace("v", "")}. ${e.bloques} bloques, ${e.segundos_por_carga} segundos por carga, medido el ${new Date(`${e.fecha}T12:00`).toLocaleDateString("es-CO", { dateStyle: "long" })}.`;

cargar(0);
function pintarTodo() {
  pintarGuia();
  pintarSimulacion();
  pintarExperimento();
}
pintarTodo();
let ancho = innerWidth, pendiente;
addEventListener("resize", () => {
  if (innerWidth === ancho) return; // en el celular, la barra del navegador cambia solo el alto
  ancho = innerWidth;
  clearTimeout(pendiente);
  pendiente = setTimeout(pintarTodo, 150);
});

/* Pestañas: la barra muestra una sección a la vez. Sin JavaScript se ven todas seguidas. */
const enlaces = [...document.querySelectorAll("nav a")];
const secciones = enlaces.map((a) => $(a.hash.slice(1)));
secciones.forEach((s, i) => {
  const siguiente = enlaces[i + 1];
  if (!siguiente) return;
  const p = Object.assign(document.createElement("p"), { className: "siguiente" });
  p.append(Object.assign(document.createElement("a"), { href: siguiente.hash, textContent: `Siguiente: ${siguiente.textContent} →` }));
  s.append(p);
});
function mostrar() {
  const destino = document.getElementById(location.hash.slice(1));
  const i = Math.max(0, secciones.findIndex((s) => s === destino || s.contains(destino)));
  secciones.forEach((s, j) => { s.hidden = i !== j; });
  enlaces.forEach((a, j) => (i === j ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  enlaces[i].scrollIntoView({ block: "nearest", inline: "center" });
  pintarTodo(); // las gráficas toman el ancho de su caja, que es cero mientras está oculta
  const tope = document.querySelector("header").offsetHeight;
  if (scrollY > tope || (destino && destino !== secciones[i])) scrollTo({ top: destino && destino !== secciones[i] ? destino.getBoundingClientRect().top + scrollY - 60 : tope });
}
addEventListener("hashchange", mostrar);
document.body.classList.add("con-pestanas");
mostrar();
