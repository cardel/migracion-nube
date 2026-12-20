# Migración de aplicaciones a la nube, de 2014 a Kubernetes

Carlos Andrés Delgado Saavedra desarrolló una metodología para migrar aplicaciones a la nube como joven investigador en la Universidad del Valle (2013-2014), con la tutoría de John Alexander Sanabria. Este repositorio la reconstruye y repite su prueba con herramientas actuales.

**Página:** https://cardel.github.io/migracion-nube/

## Qué contiene

| Carpeta | Contenido |
|---|---|
| `web/` | La página: guía de migración, simulación de carga y resultados. Es estática y no envía datos. |
| `experimento/` | Guiones que ponen la misma aplicación en una máquina virtual, Docker, containerd y Kubernetes, y los datos medidos. |
| `mozart/` | Imagen que compila y ejecuta sin cambios el motor de 2012, escrito en Mozart 1.4. |
| `pruebas/` | Pruebas de los cálculos, de los archivos que genera la guía y de la simulación. |

El código del prototipo original, hecho en Drupal 7, no se conserva. La guía se rehízo a partir del informe final.

## Ver la página en local

```bash
python3 -m http.server --directory web 8000
```

## Repetir el experimento

Hace falta Linux con KVM, Docker, minikube y kubectl, y unos 5 GB de disco. Se ejecuta todo en el equipo, sin servicios de pago.

```bash
git clone https://github.com/cardel/gestionEspectro ../gestionEspectro
experimento/preparar.sh ../gestionEspectro
python3 experimento/medir.py --bloques 10
python3 experimento/resumir.py
minikube delete -p migracion
```

`medir.py` escribe `experimento/resultados/` y `resumir.py` pasa las medianas a `web/datos.js`, de donde las toman las gráficas y la simulación.

### Qué se controla

- Cada condición recibe una CPU y 1 GiB de memoria, y solo una está activa a la vez.
- El orden es aleatorio dentro de cada bloque, con semilla fija.
- Docker se mide de dos maneras, con cuota de CPU y con un núcleo fijo, porque el límite por cuota cambia el resultado con varios usuarios.

### Límites

- Es un solo equipo y una sola aplicación, con el generador de carga en el mismo computador.
- El clúster tiene un nodo. Su plano de control está encendido durante todas las mediciones.
- Los arranques parten de imágenes y discos ya descargados.
- En la máquina virtual, el límite de una CPU vale para el procesador virtual. El trabajo de QEMU queda fuera de ese límite y se ve en la columna `cpu_s`.
- Los números no se comparan con los 1,4 ms y 6,32 ms de 2014, que midieron otra versión de la aplicación en otra red.

## Motor de 2012

```bash
docker build -t motor-2012 -f mozart/Dockerfile ../gestionEspectro/legacy/TGAplicacion
docker run --rm --network none motor-2012
```

## Pruebas

```bash
node --test pruebas/*.mjs
```

## Créditos

Metodología y prototipo: Carlos Andrés Delgado Saavedra y John Alexander Sanabria, programa Jóvenes Investigadores de Colciencias, Universidad del Valle. Licencia MIT para el código de este repositorio. Las capturas provienen del informe final de 2014.
