#!/usr/bin/env python3
"""Resume resultados/*.csv en web/datos.js: medianas con intervalo de confianza del 95 % por remuestreo."""
import csv
import json
import random
import statistics as est
from collections import defaultdict
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RESULTADOS = AQUI / "resultados"


def leer(nombre):
    with open(RESULTADOS / nombre, newline="") as f:
        return list(csv.DictReader(f))


def resumen(valores, repeticiones=5000):
    azar = random.Random(1)
    medianas = sorted(est.median(azar.choices(valores, k=len(valores))) for _ in range(repeticiones))
    return {"mediana": round(est.median(valores), 3), "desde": round(medianas[int(0.025 * repeticiones)], 3),
            "hasta": round(medianas[int(0.975 * repeticiones)], 3), "n": len(valores)}


def agrupar(filas, claves, campos):
    grupos = defaultdict(list)
    for f in filas:
        grupos["|".join(f[c] for c in claves)].append(f)
    return {k: {c: resumen([float(f[c]) for f in g]) for c in campos} for k, g in grupos.items()}


def main():
    datos = {
        "arranque": agrupar(leer("arranque.csv"), ["plataforma"], ["segundos", "memoria_reposo_mib", "memoria_carga_mib"]),
        "carga": agrupar(leer("carga.csv"), ["plataforma", "usuarios"], ["por_segundo", "mediana_ms", "p95_ms", "cpu_s"]),
        "escalado": agrupar(leer("escalado.csv"), ["replicas"], ["por_segundo", "p95_ms", "segundos_listas"]),
        "fallos": max(float(f["fallos"]) for a in ("carga.csv", "escalado.csv") for f in leer(a)),
        "equipo": json.loads((RESULTADOS / "equipo.json").read_text()),
    }
    texto = json.dumps(datos, indent=1, ensure_ascii=False)
    (AQUI.parent / "web" / "datos.js").write_text(f"// Lo escribe experimento/resumir.py a partir de experimento/resultados.\nexport const DATOS = {texto};\n")


if __name__ == "__main__":
    main()
