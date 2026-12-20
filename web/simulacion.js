// Simulación de una cola atendida por instancias que tardan en arrancar.
// Es un modelo de flujo: en cada paso entran peticiones, salen las que la capacidad permite y el resto espera.

export const PASO = 0.1; // segundos

/** Carga en peticiones por segundo: una base y un pico con subida y bajada lineales. */
export function demanda(t, { base, pico, inicio, rampa, duracion }) {
  if (t < inicio) return base;
  if (t < inicio + rampa) return base + ((pico - base) * (t - inicio)) / rampa;
  if (t < inicio + rampa + duracion) return pico;
  if (t < inicio + 2 * rampa + duracion) return pico - ((pico - base) * (t - inicio - rampa - duracion)) / rampa;
  return base;
}

/**
 * plataforma: { arranque: segundos, capacidad: peticiones por segundo por instancia, servicio: ms de una petición sin cola }
 * opciones: { minimo, maximo, objetivo: uso deseado 0-1, revision: segundos entre decisiones, caida: segundo en que cae una instancia o null }
 * Regla de escalado, la misma para todas: instancias deseadas = techo(instancias * uso / objetivo), como el HPA de Kubernetes.
 */
export function simular(carga, plataforma, opciones, total = 300) {
  const { minimo, maximo, objetivo, revision, caida, espera = 60 } = opciones;
  let listas = minimo;
  let arrancando = []; // instante en que cada una queda lista
  let cola = 0, usoAcumulado = 0, pasosUso = 0, bajaDesde = null, cayo = false;
  let instanciaSegundos = 0, atendidas = 0, lentas = 0;
  const puntos = [];
  const pasos = Math.round(total / PASO);
  for (let i = 0; i <= pasos; i++) {
    const t = i * PASO;
    const antes = arrancando.length;
    arrancando = arrancando.filter((x) => x > t);
    listas += antes - arrancando.length;
    if (caida !== null && !cayo && t >= caida) {
      cayo = true;
      listas -= 1;
      arrancando.push(t + plataforma.arranque); // el reemplazo empieza de inmediato en todas
    }
    const llegan = demanda(t, carga) * PASO;
    const capacidad = listas * plataforma.capacidad * PASO;
    const salen = Math.min(cola + llegan, capacidad);
    cola += llegan - salen;
    const tasa = listas * plataforma.capacidad;
    const latencia = tasa > 0 ? plataforma.servicio + (1000 * cola) / tasa : null;
    usoAcumulado += capacidad > 0 ? Math.min(1, (cola + salen) / capacidad) : 1;
    pasosUso++;
    instanciaSegundos += (listas + arrancando.length) * PASO;
    atendidas += salen;
    if (latencia === null || latencia > 1000) lentas += llegan;
    if (i % 5 === 0) puntos.push({ t, demanda: demanda(t, carga), capacidad: tasa, latencia, instancias: listas, cola });

    if (i > 0 && i % Math.round(revision / PASO) === 0) {
      const hay = listas + arrancando.length;
      const uso = usoAcumulado / pasosUso;
      const deseadas = Math.max(minimo, Math.min(maximo, Math.ceil((hay * uso) / objetivo - 1e-9)));
      if (deseadas > hay) {
        for (let k = hay; k < deseadas; k++) arrancando.push(t + plataforma.arranque);
        bajaDesde = null;
      } else if (deseadas < hay) {
        // Para bajar espera un tiempo, y así una pausa corta no apaga lo que se acaba de encender.
        bajaDesde ??= t;
        if (t - bajaDesde >= espera) {
          const quitar = Math.min(hay - deseadas, listas - 1);
          listas -= Math.max(0, quitar);
          bajaDesde = null;
        }
      } else bajaDesde = null;
      usoAcumulado = 0;
      pasosUso = 0;
    }
  }
  const llegaron = puntos.length ? atendidas + cola : 0;
  const conLatencia = puntos.filter((p) => p.latencia !== null);
  return {
    puntos,
    resumen: {
      peorLatencia: conLatencia.length < puntos.length ? null : Math.max(...conLatencia.map((p) => p.latencia)),
      lentas: llegaron ? lentas / llegaron : 0,
      instanciaSegundos,
      maxInstancias: Math.max(...puntos.map((p) => p.instancias)),
      pendientes: cola,
      llegaron,
      atendidas,
    },
  };
}
