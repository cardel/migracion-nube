import http from 'k6/http';
import { check } from 'k6';
export const options = {
  vus: Number(__ENV.VUS), duration: __ENV.DURACION,
  summaryTrendStats: ['med', 'avg', 'p(95)', 'p(99)', 'max'],
};
export default function () {
  check(http.get(__ENV.URL), { 'responde 200': (r) => r.status === 200 });
}
export function handleSummary(d) {
  const m = d.metrics, t = m.http_req_duration.values;
  return { stdout: JSON.stringify({ peticiones: m.http_reqs.values.count, por_segundo: m.http_reqs.values.rate,
    fallos: m.http_req_failed.values.rate, mediana_ms: t.med, media_ms: t.avg, p95_ms: t['p(95)'], p99_ms: t['p(99)'] }) };
}
