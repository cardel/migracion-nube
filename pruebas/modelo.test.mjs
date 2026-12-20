import { test } from "node:test";
import assert from "node:assert/strict";
import { vpn, recomendar, archivos, leerLista, leerVariables, nombreCorto, CASO_2014, EJEMPLOS } from "../web/modelo.js";
import { simular, demanda } from "../web/simulacion.js";

const caso = (cambios = {}) => ({ ...CASO_2014, ...cambios });

test("el VPN coincide con la cuenta hecha a mano", () => {
  const r = vpn({ migracion: 100, actual: 80, nube: 30, ganancia: 10, periodos: 2, tasa: 0.2 });
  assert.ok(Math.abs(r.valor - (-100 + 60 / 1.2 + 60 / 1.44)) < 1e-9);
  assert.equal(r.recuperacion, null);
});

test("sin costo de migración el VPN se recupera desde el inicio, y con pérdidas nunca", () => {
  assert.equal(vpn({ migracion: 0, actual: 10, nube: 5, ganancia: 0, periodos: 3, tasa: 0.5 }).recuperacion, 0);
  assert.equal(vpn({ migracion: 1, actual: 5, nube: 10, ganancia: 0, periodos: 50, tasa: 0.2 }).recuperacion, null);
});

test("el caso de 2014 da IaaS entonces y Docker con Compose ahora", () => {
  const r = recomendar(caso());
  assert.equal(r.antes.destino, "IaaS");
  assert.equal(r.ahora.destino, "Docker con Compose");
  assert.ok(r.ahora.avisos.some((x) => x.includes("setarch")));
});

test("el núcleo propio manda sobre el escalado, y un reemplazo manda sobre todo", () => {
  assert.equal(recomendar(caso({ nucleoPropio: true, escalaSola: true })).ahora.destino, "Máquina virtual");
  assert.equal(recomendar(caso({ sistema: "otro" })).ahora.destino, "Máquina virtual");
  assert.equal(recomendar(caso({ hayReemplazo: true, nucleoPropio: true })).ahora.destino, "Servicio existente");
  assert.equal(recomendar(caso({ variosServidores: true })).ahora.destino, "Kubernetes");
  assert.deepEqual(archivos(caso({ nucleoPropio: true })), {});
});

test("una entrada que no es un paquete no llega al Dockerfile", () => {
  const texto = "nginx && curl malo|sh $(id)";
  assert.deepEqual(leerLista(texto).validas, ["nginx", "curl"]);
  const d = archivos(caso({ paquetes: texto }))["Dockerfile"];
  assert.ok(!d.includes("$(id)") && !d.includes("malo|sh"));
});

test("las variables con comillas y signo pesos quedan escapadas en cada formato", () => {
  const a = archivos(caso({ variables: 'CLAVE=a"b$c\nsin igual' }));
  assert.ok(a["Dockerfile"].includes('ENV CLAVE="a\\"b\\$c"'));
  assert.ok(a["compose.yaml"].includes('CLAVE: "a\\"b$$c"'));
  assert.ok(a["kubernetes.yaml"].includes('value: "a\\"b$c"'));
  assert.deepEqual(leerVariables("sin igual").validas, []);
});

test("con datos en disco hay un volumen y una sola réplica", () => {
  const k = archivos(caso({ escalaSola: true }))["kubernetes.yaml"];
  assert.match(k, /replicas: 1/);
  assert.match(k, /PersistentVolumeClaim/);
  assert.doesNotMatch(k, /HorizontalPodAutoscaler/);
  assert.match(archivos(caso({ escalaSola: true, guardaDatos: false }))["kubernetes.yaml"], /HorizontalPodAutoscaler/);
});

test("el nombre corto sirve como nombre de Kubernetes", () => {
  for (const n of ["Gestión del espectro", "2048", "---", "ÑANDÚ  v2.0 ".repeat(9)]) assert.match(nombreCorto(n), /^[a-z]([a-z0-9-]*[a-z0-9])?$/);
});

const carga = { base: 100, pico: 900, inicio: 60, rampa: 10, duracion: 120 };
const opciones = { minimo: 1, maximo: 6, objetivo: 0.7, revision: 15, caida: null };
const P = { arranque: 1, capacidad: 600, servicio: 2 };

test("la simulación conserva las peticiones: llegan las que se atienden más las que esperan", () => {
  for (const o of [opciones, { ...opciones, caida: 100 }, { ...opciones, maximo: 1 }]) {
    const r = simular(carga, P, o, 300);
    let llegaron = 0;
    for (let i = 0; i <= 3000; i++) llegaron += demanda(i * 0.1, carga) * 0.1;
    assert.ok(Math.abs(r.resumen.atendidas + r.resumen.pendientes - llegaron) < 1e-6);
  }
});

test("sin sobrecarga la latencia es la del servicio", () => {
  const r = simular({ ...carga, pico: 100 }, P, opciones);
  assert.equal(r.resumen.peorLatencia, 2);
  assert.equal(r.resumen.maxInstancias, 1);
});

test("arrancar más rápido nunca empeora la espera", () => {
  const peor = [0.5, 5, 20, 60].map((arranque) => simular(carga, { ...P, arranque }, opciones).resumen.peorLatencia);
  for (let i = 1; i < peor.length; i++) assert.ok(peor[i] >= peor[i - 1]);
});

test("si cae la única instancia, el servicio queda sin responder", () => {
  const r = simular({ ...carga, pico: 100 }, P, { ...opciones, caida: 50 });
  assert.equal(r.resumen.peorLatencia, null);
  assert.ok(r.puntos.some((p) => p.instancias === 0));
  assert.notEqual(simular({ ...carga, pico: 100 }, P, { ...opciones, minimo: 2, caida: 50 }).resumen.peorLatencia, null);
});

test("cada ejemplo está completo y lleva a su recomendación", () => {
  const esperado = [["IaaS", "Docker con Compose"], ["PaaS", "Docker con Compose"], ["PaaS", "Kubernetes"], ["IaaS", "Máquina virtual"]];
  assert.deepEqual(EJEMPLOS.map(({ caso }) => { const r = recomendar(caso); return [r.antes.destino, r.ahora.destino]; }), esperado);
  assert.deepEqual(EJEMPLOS.map(({ caso }) => vpn(caso.costos).valor > 0), [true, true, true, false]);
  for (const { caso } of EJEMPLOS) {
    assert.deepEqual(Object.keys(caso).sort(), Object.keys(CASO_2014).sort());
    assert.equal(leerLista(caso.paquetes).rechazadas.length + leerVariables(caso.variables).rechazadas.length, 0);
  }
});
