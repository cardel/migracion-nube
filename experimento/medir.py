#!/usr/bin/env python3
"""Mide la misma aplicación en una máquina virtual con KVM, Docker (cuota y núcleo fijo), containerd y Kubernetes.

Uso: medir.py [--bloques 10] [--salida resultados]
Antes se corre preparar.sh. Cada bloque recorre las cinco condiciones en orden aleatorio y solo una está activa a la vez.
Todas reciben una CPU y 1 GiB. Escribe una fila por medición en arranque.csv, carga.csv y escalado.csv.
"""
import argparse
import csv
import http.client
import json
import platform
import random
import subprocess
import time
from pathlib import Path

AQUI = Path(__file__).resolve().parent
IMAGEN = "migracion-espectro:demo"
ENTORNO = AQUI / "vm" / "entorno.env"
NODO = "migracion"


def sh(*orden, entrada=None):
    r = subprocess.run(orden, capture_output=True, text=True, input=entrada)
    if r.returncode:
        raise RuntimeError(f"{' '.join(orden)}: {r.stderr.strip()}")
    return r.stdout.strip()


def ip(nombre):
    return sh("docker", "inspect", nombre, "-f", "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}")


def kubectl(*orden):
    return sh("kubectl", "--context", NODO, *orden)


def responde(host, puerto):
    try:
        c = http.client.HTTPConnection(host, puerto, timeout=1)
        c.request("GET", "/")
        ok = c.getresponse().status == 200
        c.close()
        return ok
    except (OSError, http.client.HTTPException):
        return False


def esperar(host, puerto, inicio, limite=120):
    while time.perf_counter() - inicio < limite:
        if responde(host, puerto):
            return time.perf_counter() - inicio
        time.sleep(0.01)
    raise RuntimeError(f"{host}:{puerto} no respondió en {limite} s")


class Plataforma:
    dentro = False  # el cgroup se lee dentro del nodo de Kubernetes

    def leer(self, guion):
        guion = f"cd {self.cgroup()} && {guion}"
        return sh("docker", "exec", NODO, "sh", "-c", guion) if self.dentro else sh("sh", "-c", guion)

    def memoria(self):
        """Memoria del cgroup sin la caché de archivos inactiva, en MiB, como la reporta docker stats."""
        actual, inactiva = self.leer("cat memory.current; grep '^inactive_file ' memory.stat").splitlines()
        return (int(actual) - int(inactiva.split()[1])) / 2**20

    def cpu(self):
        """Segundos de CPU del anfitrión gastados desde el arranque."""
        return int(self.leer("grep '^usage_usec ' cpu.stat").split()[1]) / 1e6


class MaquinaVirtual(Plataforma):
    nombre = "vm"

    def arrancar(self):
        t = time.perf_counter()
        self.id = sh("docker", "run", "-d", "--name", "mig-vm", "--device", "/dev/kvm", "--device", "/dev/net/tun",
           "--cap-add", "NET_ADMIN", "--sysctl", "net.ipv4.ip_forward=1", "-v", f"{AQUI}/vm/datos:/vm:ro",
           "migracion-vm", "arrancar.sh")
        self.host, self.puerto = ip("mig-vm"), 8080
        return esperar(self.host, self.puerto, t)

    def cgroup(self):
        return f"/sys/fs/cgroup/system.slice/docker-{self.id}.scope"

    def memoria(self):
        """Memoria residente del proceso de QEMU: lo que la máquina virtual ocupa en el anfitrión."""
        filas = sh("docker", "top", "mig-vm", "-o", "pid,rss,comm").splitlines()[1:]
        return max(int(f.split()[1]) for f in filas) / 1024

    def parar(self):
        sh("docker", "rm", "-f", "mig-vm")  # espera a que termine de borrarse


class Docker(Plataforma):
    nombre = "docker"
    limite = ("--cpus", "1")  # cuota: una CPU de tiempo, repartida entre todos los núcleos

    def arrancar(self):
        t = time.perf_counter()
        self.id = sh("docker", "run", "-d", "--name", "mig-docker", *self.limite, "--memory", "1g",
                     "--env-file", str(ENTORNO), IMAGEN)
        self.host, self.puerto = ip("mig-docker"), 8080
        return esperar(self.host, self.puerto, t)

    def cgroup(self):
        return f"/sys/fs/cgroup/system.slice/docker-{self.id}.scope"

    def parar(self):
        sh("docker", "rm", "-f", "mig-docker")  # espera a que termine de borrarse


class DockerNucleoFijo(Docker):
    nombre = "docker-nucleo"
    limite = ("--cpuset-cpus", "5")  # un núcleo fijo, como la única CPU de la máquina virtual


class Containerd(Plataforma):
    nombre = "containerd"
    dentro = True

    def ctr(self, *orden):
        return sh("docker", "exec", NODO, "ctr", "-n", "k8s.io", *orden)

    def arrancar(self):
        self.host, self.puerto = ip(NODO), 8080
        t = time.perf_counter()
        self.ctr("run", "-d", "--net-host", "--cpus", "1", "--memory-limit", str(2**30), "--env-file", "/entorno.env",
                 f"docker.io/library/{IMAGEN}", "medida")
        return esperar(self.host, self.puerto, t)

    def cgroup(self):
        return "/sys/fs/cgroup/k8s.io/medida"

    def parar(self):
        self.ctr("task", "kill", "-s", "SIGKILL", "medida")
        for _ in range(100):
            if "medida" not in self.ctr("task", "ls") or "STOPPED" in self.ctr("task", "ls"):
                break
            time.sleep(0.1)
        self.ctr("task", "delete", "medida")
        self.ctr("container", "delete", "medida")


class Kubernetes(Plataforma):
    nombre = "kubernetes"
    dentro = True

    def arrancar(self, replicas=1):
        self.host, self.puerto = ip(NODO), 30080
        t = time.perf_counter()
        kubectl("scale", "deploy/espectro", f"--replicas={replicas}")
        return esperar(self.host, self.puerto, t)

    def cgroup(self):
        uid = kubectl("get", "pod", "-l", "app=espectro", "-o", "jsonpath={.items[0].metadata.uid}")
        return sh("docker", "exec", NODO, "sh", "-c", f"find /sys/fs/cgroup -type d -name '*{uid.replace('-', '_')}*' | head -1")

    def parar(self):
        kubectl("scale", "deploy/espectro", "--replicas=0")
        kubectl("wait", "--for=delete", "pod", "-l", "app=espectro", "--timeout=60s")


def carga(p, usuarios, segundos):
    return json.loads(sh("docker", "run", "--rm", "-i", "--network", "host", "-e", f"URL=http://{p.host}:{p.puerto}/",
                         "-e", f"VUS={usuarios}", "-e", f"DURACION={segundos}s", "grafana/k6", "run", "-q", "-",
                         entrada=(AQUI / "carga.js").read_text()))


class Tabla:
    def __init__(self, ruta, campos):
        self.archivo = open(ruta, "w", newline="")
        self.escritor = csv.DictWriter(self.archivo, campos)
        self.escritor.writeheader()

    def fila(self, **datos):
        self.escritor.writerow({k: round(v, 4) if isinstance(v, float) else v for k, v in datos.items()})
        self.archivo.flush()


def tamanos():
    """Espacio en disco, en MB, de lo que se distribuye en cada caso."""
    def ocupado(nombre):
        return (AQUI / "vm" / "datos" / nombre).stat().st_blocks * 512 / 1e6
    comprimida = int(sh("docker", "image", "inspect", IMAGEN, "-f", "{{.Size}}")) / 1e6
    return {"vm_sistema_mb": ocupado("plantilla.qcow2"), "vm_aplicacion_mb": ocupado("app.raw"), "imagen_mb": comprimida}


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--bloques", type=int, default=10)
    a.add_argument("--segundos", type=int, default=8)
    a.add_argument("--semilla", type=int, default=2014)
    a.add_argument("--salida", default=str(AQUI / "resultados"))
    op = a.parse_args()
    salida = Path(op.salida)
    salida.mkdir(parents=True, exist_ok=True)
    azar = random.Random(op.semilla)
    sh("docker", "cp", str(ENTORNO), f"{NODO}:/entorno.env")
    Kubernetes().parar()
    plataformas = [MaquinaVirtual(), Docker(), DockerNucleoFijo(), Containerd(), Kubernetes()]
    arranque = Tabla(salida / "arranque.csv", ["bloque", "orden", "plataforma", "segundos", "memoria_reposo_mib", "memoria_carga_mib"])
    medidas = ["peticiones", "por_segundo", "fallos", "mediana_ms", "media_ms", "p95_ms", "p99_ms"]
    cargas = Tabla(salida / "carga.csv", ["bloque", "plataforma", "usuarios", "cpu_s", *medidas])
    for b in range(1, op.bloques + 1):
        azar.shuffle(plataformas)
        for orden, p in enumerate(plataformas, 1):
            time.sleep(3)  # el cierre de la condición anterior no debe pesar en este arranque
            s = p.arrancar()
            reposo = p.memoria()
            carga(p, 1, 3)
            for u in (1, 8):
                antes = p.cpu()
                r = carga(p, u, op.segundos)
                cargas.fila(bloque=b, plataforma=p.nombre, usuarios=u, cpu_s=p.cpu() - antes, **r)
            arranque.fila(bloque=b, orden=orden, plataforma=p.nombre, segundos=s, memoria_reposo_mib=reposo, memoria_carga_mib=p.memoria())
            p.parar()
            print(b, p.nombre, round(s, 2), flush=True)
    escalado = Tabla(salida / "escalado.csv", ["bloque", "replicas", "usuarios", "segundos_listas", *medidas])
    k = Kubernetes()
    for b in range(1, op.bloques // 2 + 1):
        for n in azar.sample([1, 2, 4], 3):
            time.sleep(3)
            t = time.perf_counter()
            k.arrancar(n)
            kubectl("rollout", "status", "deploy/espectro", "--timeout=120s")
            listas = time.perf_counter() - t
            carga(k, 16, 3)
            escalado.fila(bloque=b, replicas=n, usuarios=16, segundos_listas=listas, **carga(k, 16, op.segundos))
            k.parar()
            print("escalado", b, n, flush=True)
    equipo = {
        "fecha": time.strftime("%Y-%m-%d"), "nucleo": platform.release(),
        "cpu": next(l.split(":")[1].strip() for l in open("/proc/cpuinfo") if l.startswith("model name")),
        "hilos": sh("nproc"), "docker": sh("docker", "version", "-f", "{{.Server.Version}}"),
        "containerd": sh("docker", "exec", NODO, "containerd", "--version").split()[2],
        "kubernetes": json.loads(kubectl("version", "-o", "json"))["serverVersion"]["gitVersion"],
        "qemu": sh("docker", "run", "--rm", "migracion-vm", "qemu-system-x86_64", "--version").split()[3],
        "bloques": op.bloques, "segundos_por_carga": op.segundos, "semilla": op.semilla, "tamanos": tamanos(),
    }
    (salida / "equipo.json").write_text(json.dumps(equipo, indent=2, ensure_ascii=False) + "\n")


if __name__ == "__main__":
    main()
