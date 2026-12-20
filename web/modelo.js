// Modelo de la guía: costos de 2014, recomendación de destino y archivos de despliegue.
// No toca la página, así que las pruebas lo importan desde Node.

/** VPN = -Cm + suma de (G + A - Cc) / (1 + D)^i, con i de 1 a T. D va entre 0 y 1. */
export function vpn({ migracion, actual, nube, ganancia, periodos, tasa }) {
  const flujo = ganancia + actual - nube;
  const serie = [-migracion];
  for (let i = 1; i <= periodos; i++) serie.push(serie[i - 1] + flujo / (1 + tasa) ** i);
  const recuperacion = serie.findIndex((v) => v >= 0);
  return { serie, valor: serie[periodos], recuperacion: recuperacion < 0 ? null : recuperacion };
}

/** Base OCI y gestor de paquetes por sistema operativo de origen. */
export const SISTEMAS = {
  "debian-12": { nombre: "Debian 12", base: "debian:12-slim", gestor: "apt" },
  "ubuntu-24.04": { nombre: "Ubuntu 24.04", base: "ubuntu:24.04", gestor: "apt" },
  "fedora-43": { nombre: "Fedora 43", base: "fedora:43", gestor: "dnf" },
  "debian-6": { nombre: "Debian 6 (2011, sin soporte)", base: "debian/eol:squeeze", gestor: "apt-viejo", sinSoporte: true },
  "otro": { nombre: "Windows u otro sistema", base: null, gestor: null },
};

/**
 * Recomendación de 2014 (modelo de servicio) y actual (dónde correr), cada una con sus razones.
 * Las reglas están en el orden en que se aplican.
 */
export function recomendar(a) {
  const antes = { destino: "IaaS", razones: [] };
  if (a.hayReemplazo) {
    antes.destino = "SaaS";
    antes.razones.push("Existe un servicio que reemplaza la aplicación: se migran los datos y no el programa.");
  } else if (a.sePuedeRefactorizar && a.plataformaCompatible) {
    antes.destino = "PaaS";
    antes.razones.push("El código se puede adaptar y hay una plataforma que admite su lenguaje y su base de datos.");
  } else {
    antes.razones.push("La aplicación necesita su propio sistema, con sus bibliotecas y variables de entorno.");
  }

  const ahora = { destino: "", razones: [], avisos: [] };
  if (a.hayReemplazo) {
    ahora.destino = "Servicio existente";
    ahora.razones.push("Si un servicio ya cubre la función, no hay aplicación que empaquetar.");
  } else if (a.nucleoPropio || !SISTEMAS[a.sistema]?.base) {
    ahora.destino = "Máquina virtual";
    ahora.razones.push(a.nucleoPropio
      ? "Necesita módulos o ajustes del núcleo, y un contenedor comparte el núcleo del anfitrión."
      : "Su sistema operativo no corre sobre el núcleo de Linux que comparten estos contenedores.");
  } else if (a.variosServidores || a.escalaSola) {
    ahora.destino = "Kubernetes";
    if (a.variosServidores) ahora.razones.push("Debe seguir atendiendo si cae un servidor, y eso pide repartir réplicas entre varios.");
    if (a.escalaSola) ahora.razones.push("La carga cambia, y Kubernetes ajusta el número de réplicas.");
  } else {
    ahora.destino = "Docker con Compose";
    ahora.razones.push("Basta un servidor: un archivo describe la aplicación y los servicios que usa.");
  }

  const contenedor = ahora.destino === "Docker con Compose" || ahora.destino === "Kubernetes";
  if (contenedor) {
    if (a.guardaDatos) ahora.avisos.push("Los datos van en un volumen. Lo que se escribe dentro del contenedor se pierde al reemplazarlo.");
    if (a.guardaDatos && ahora.destino === "Kubernetes") ahora.avisos.push("Con varias réplicas, los archivos locales no se comparten: conviene una base de datos o un almacenamiento de objetos.");
    if (a.direccionFija) ahora.avisos.push("Las direcciones fijas pasan a variables de entorno y los servicios se llaman por su nombre.");
    if (a.bits === 32) ahora.avisos.push("La imagen es de 32 bits sobre un núcleo de 64: si el programa pregunta por la arquitectura, se arranca con setarch i686.");
    if (SISTEMAS[a.sistema].sinSoporte) ahora.avisos.push("La base ya no recibe parches de seguridad: sirve para ejecutar el programa aislado, sin exponerlo a internet.");
  }
  return { antes, ahora, contenedor };
}

const PAQUETE = /^[a-z0-9][a-z0-9+._:-]*$/i;
const VARIABLE = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/;

/** Separa la entrada en piezas válidas y rechazadas, para no escribir en un archivo algo que no es un paquete. */
export function leerLista(texto, patron = PAQUETE) {
  const piezas = texto.split(patron === VARIABLE ? /\n/ : /[\s,]+/).map((s) => s.trim()).filter(Boolean);
  return { validas: piezas.filter((p) => patron.test(p)), rechazadas: piezas.filter((p) => !patron.test(p)) };
}
export const leerVariables = (texto) => leerLista(texto, VARIABLE);

export function nombreCorto(nombre) {
  const s = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return (/^[a-z]/.test(s) ? s : `app-${s}`).slice(0, 40).replace(/-+$/, "");
}

const INSTALAR = {
  apt: (p) => `RUN apt-get update \\\n && apt-get install -y --no-install-recommends ${p} \\\n && rm -rf /var/lib/apt/lists/*`,
  dnf: (p) => `RUN dnf install -y --setopt=install_weak_deps=False ${p} \\\n && dnf clean all`,
  "apt-viejo": (p) => `RUN apt-get -o Acquire::Check-Valid-Until=false update \\\n && DEBIAN_FRONTEND=noninteractive apt-get install -y --force-yes --no-install-recommends ${p} \\\n && rm -rf /var/lib/apt/lists/*`,
};

const comillas = (s) => JSON.stringify(s);
/** Docker expande $ dentro de ENV, y Compose lo hace en cualquier valor. */
const paraDocker = (s) => comillas(s).replace(/\$/g, "\\$");
const paraCompose = (s) => comillas(s).replace(/\$/g, "$$$$");

/** Archivos de despliegue a partir de las mismas respuestas. Devuelve {} si el destino no es un contenedor. */
export function archivos(a) {
  const { contenedor } = recomendar(a);
  if (!contenedor) return {};
  const s = SISTEMAS[a.sistema];
  const n = nombreCorto(a.nombre || "aplicacion");
  const paquetes = leerLista(a.paquetes).validas;
  const variables = leerVariables(a.variables).validas.map((v) => v.match(VARIABLE).slice(1));
  const orden = a.orden.trim() || "./iniciar.sh";
  const argumentos = [...(a.bits === 32 ? ["setarch", "i686"] : []), "sh", "-c", orden];
  const puerto = Number(a.puerto);
  const datos = a.guardaDatos ? "/datos" : null;

  const dockerfile = [
    `FROM ${a.bits === 32 ? "--platform=linux/386 " : ""}${s.base}`,
    paquetes.length ? INSTALAR[s.gestor](paquetes.join(" ")) : null,
    ...variables.map(([k, v]) => `ENV ${k}=${paraDocker(v)}`),
    `RUN useradd --system --uid 10001 ${s.gestor === "apt-viejo" ? "--home /app " : "--no-create-home "}aplicacion`,
    datos ? `RUN mkdir -p ${datos} && chown 10001 ${datos}` : null,
    "WORKDIR /app",
    "COPY --chown=10001 . /app",
    "USER 10001",
    `EXPOSE ${puerto}`,
    `CMD ${JSON.stringify(argumentos)}`,
  ].filter(Boolean).join("\n") + "\n";

  const compose = [
    "services:",
    `  ${n}:`,
    "    build: .",
    ...(a.bits === 32 ? ["    platform: linux/386"] : []),
    `    image: ${n}:1.0`,
    "    ports:",
    `      - "127.0.0.1:${puerto}:${puerto}"`,
    ...(variables.length ? ["    environment:", ...variables.map(([k, v]) => `      ${k}: ${paraCompose(v)}`)] : []),
    ...(datos ? ["    volumes:", `      - datos:${datos}`] : []),
    `    mem_limit: ${a.memoria}m`,
    `    cpus: ${a.cpu}`,
    "    restart: unless-stopped",
    ...(datos ? ["volumes:", "  datos:"] : []),
  ].join("\n") + "\n";

  const recursos = `{cpu: "${a.cpu}", memory: ${a.memoria}Mi}`;
  const conVolumen = datos !== null;
  const kubernetes = [
    "apiVersion: apps/v1",
    "kind: Deployment",
    `metadata: {name: ${n}}`,
    "spec:",
    `  replicas: ${conVolumen ? 1 : 2}`,
    ...(conVolumen ? ["  strategy: {type: Recreate}"] : []),
    `  selector: {matchLabels: {app: ${n}}}`,
    "  template:",
    `    metadata: {labels: {app: ${n}}}`,
    "    spec:",
    `      securityContext: {runAsNonRoot: true, runAsUser: 10001, fsGroup: 10001}`,
    "      containers:",
    `        - name: ${n}`,
    `          image: ${n}:1.0`,
    `          ports: [{containerPort: ${puerto}}]`,
    ...(variables.length ? ["          env:", ...variables.map(([k, v]) => `            - {name: ${k}, value: ${comillas(v)}}`)] : []),
    `          resources: {requests: ${recursos}, limits: ${recursos}}`,
    `          readinessProbe: {tcpSocket: {port: ${puerto}}}`,
    "          securityContext: {allowPrivilegeEscalation: false, capabilities: {drop: [ALL]}}",
    ...(conVolumen ? [`          volumeMounts: [{name: datos, mountPath: ${datos}}]`, "      volumes:", `        - {name: datos, persistentVolumeClaim: {claimName: ${n}-datos}}`] : []),
    "---",
    "apiVersion: v1",
    "kind: Service",
    `metadata: {name: ${n}}`,
    "spec:",
    `  selector: {app: ${n}}`,
    `  ports: [{port: ${puerto}, targetPort: ${puerto}}]`,
    ...(conVolumen ? ["---", "apiVersion: v1", "kind: PersistentVolumeClaim", `metadata: {name: ${n}-datos}`, "spec:", "  accessModes: [ReadWriteOnce]", "  resources: {requests: {storage: 1Gi}}"] : []),
    ...(a.escalaSola && !conVolumen ? ["---", "apiVersion: autoscaling/v2", "kind: HorizontalPodAutoscaler", `metadata: {name: ${n}}`, "spec:",
      `  scaleTargetRef: {apiVersion: apps/v1, kind: Deployment, name: ${n}}`, "  minReplicas: 2", "  maxReplicas: 6",
      "  metrics:", "    - {type: Resource, resource: {name: cpu, target: {type: Utilization, averageUtilization: 70}}}"] : []),
  ].join("\n") + "\n";

  const containerd = [
    "# La imagen que construye Docker se exporta en formato OCI y containerd la ejecuta sin Docker.",
    `docker save ${n}:1.0 -o ${n}.tar`,
    `sudo ctr images import ${a.bits === 32 ? "--platform linux/386 " : ""}${n}.tar`,
    `sudo ctr run --rm --net-host --memory-limit ${a.memoria * 1048576} --cpus ${a.cpu} ${a.bits === 32 ? "--platform linux/386 " : ""}docker.io/library/${n}:1.0 ${n}`,
  ].join("\n") + "\n";

  return { "Dockerfile": dockerfile, "compose.yaml": compose, "kubernetes.yaml": kubernetes, "containerd.sh": containerd };
}

/** El caso que se migró en 2014, con los datos del informe. Los costos son inventados: aquella prueba no los calculó. */
export const CASO_2014 = {
  nombre: "Gestión del espectro", sistema: "debian-6", bits: 32,
  paquetes: "apache2 php5 php5-gd mysql-server tcl tk mozart mozart-stdlib",
  variables: "PATH=/usr/lib/mozart/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
  orden: "apache2ctl -D FOREGROUND", puerto: 8080, memoria: 512, cpu: 1,
  guardaDatos: true, direccionFija: false, nucleoPropio: false, variosServidores: false, escalaSola: false,
  hayReemplazo: false, sePuedeRefactorizar: false, plataformaCompatible: false,
  costos: { migracion: 300, actual: 120, nube: 45, ganancia: 10, periodos: 12, tasa: 0.2 },
};

const NO = { direccionFija: false, nucleoPropio: false, variosServidores: false, escalaSola: false, hayReemplazo: false, sePuedeRefactorizar: false, plataformaCompatible: false, guardaDatos: false };

/** Ejemplos de la guía, uno por tipo de recomendación. Salvo el caso de 2014, las respuestas son inventadas. */
export const EJEMPLOS = [
  { titulo: "Caso de 2014", nota: "La aplicación que se migró en el proyecto, con los datos del informe.", caso: CASO_2014 },
  {
    titulo: "Sitio en Joomla", nota: "Es el sitio que aparece en la captura del prototipo. La base de datos va en un servicio aparte.",
    caso: {
      ...NO, nombre: "Sitio en Joomla", sistema: "debian-12", bits: 64,
      paquetes: "php-cli php-mysql php-xml php-mbstring php-gd php-zip php-intl", variables: "TZ=America/Bogota",
      orden: "php -S 0.0.0.0:8080 -t /app", puerto: 8080, memoria: 256, cpu: 1,
      guardaDatos: true, direccionFija: true, sePuedeRefactorizar: true, plataformaCompatible: true,
      costos: { migracion: 150, actual: 60, nube: 20, ganancia: 0, periodos: 12, tasa: 0.1 },
    },
  },
  {
    titulo: "Servicio con picos", nota: "Una consulta de horarios que casi no se usa, salvo en la semana de matrículas.",
    caso: {
      ...NO, nombre: "Consulta de horarios", sistema: "ubuntu-24.04", bits: 64,
      paquetes: "python3", variables: "PYTHONUNBUFFERED=1",
      orden: "python3 -m http.server 8080", puerto: 8080, memoria: 128, cpu: 0.5,
      variosServidores: true, escalaSola: true, sePuedeRefactorizar: true, plataformaCompatible: true,
      costos: { migracion: 400, actual: 200, nube: 110, ganancia: 30, periodos: 12, tasa: 0.1 },
    },
  },
  {
    titulo: "Módulo del núcleo", nota: "Un programa que instala su propio controlador. Con estos costos no se recupera la inversión.",
    caso: {
      ...NO, nombre: "Adquisición de datos", sistema: "debian-12", bits: 64,
      paquetes: "build-essential dkms", variables: "", orden: "./adquirir", puerto: 8080, memoria: 1024, cpu: 2,
      guardaDatos: true, nucleoPropio: true,
      costos: { migracion: 500, actual: 80, nube: 70, ganancia: 0, periodos: 12, tasa: 0.1 },
    },
  },
];
