import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DATOS } from "../web/datos.js";

const html = readFileSync(new URL("../web/index.html", import.meta.url), "utf8");
const js = readFileSync(new URL("../web/pagina.js", import.meta.url), "utf8");

test("la lectura de resultados usa las cifras medidas", () => {
  const es = (v, d = 0) => v.toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d });
  const a = DATOS.arranque, c = DATOS.carga;
  for (const t of [`responde en ${es(a.containerd.segundos.mediana, 1)} segundos`, `Kubernetes tarda ${es(a.kubernetes.segundos.mediana, 1)}`,
    `unos ${es(a.vm.memoria_carga_mib.mediana)} MiB`, `las ${es(c["vm|8"].por_segundo.mediana)} de la máquina`, `llega a ${es(c["docker-nucleo|8"].por_segundo.mediana)}`,
    `de ${es(DATOS.escalado[1].por_segundo.mediana)} a ${es(DATOS.escalado[2].por_segundo.mediana)}`, `a ${es(DATOS.escalado[4].por_segundo.mediana)} con cuatro`])
    assert.ok(html.includes(t), t);
});

test("cada identificador que usa el guion existe en la página", () => {
  for (const [, id] of js.matchAll(/\$\("([^"]+)"\)/g)) assert.ok(html.includes(`id="${id}"`), id);
});

test("no quedan marcas sin llenar ni rayas", () => assert.doesNotMatch(html, /@@|—|«|»/));
