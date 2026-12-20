#!/usr/bin/env bash
# Deja listas las cuatro plataformas con los mismos binarios: imagen Docker, plantilla de máquina virtual y clúster de Kubernetes con containerd.
set -euo pipefail
cd "$(dirname "$0")"
IMAGEN=migracion-espectro:demo
REPO=${1:?uso: preparar.sh <clon de github.com/cardel/gestionEspectro>}
docker build --target demo -t "$IMAGEN" "$REPO"
docker build -t migracion-vm vm
mkdir -p vm/datos
if [ ! -f vm/datos/base.img ]; then
  base=https://cloud-images.ubuntu.com/minimal/releases/noble/release
  curl -fL "$base/ubuntu-24.04-minimal-cloudimg-amd64.img" -o vm/datos/base.img
  echo "$(curl -fsS "$base/SHA256SUMS" | grep 'ubuntu-24.04-minimal-cloudimg-amd64.img$' | cut -d' ' -f1)  vm/datos/base.img" | sha256sum -c -
fi
cp vm/entorno.env vm/datos/
c=$(docker create "$IMAGEN")
docker export "$c" | docker run -i --rm --device /dev/kvm --device /dev/net/tun --cap-add NET_ADMIN \
  --sysctl net.ipv4.ip_forward=1 -v "$PWD/vm/datos:/vm" migracion-vm preparar.sh
docker rm "$c" >/dev/null
minikube start -p migracion --driver=docker --container-runtime=containerd --cpus=6 --memory=8g
minikube -p migracion image load "$IMAGEN"
kubectl --context migracion create configmap entorno --from-env-file=<(grep -v '^PATH=' vm/entorno.env) --dry-run=client -o yaml | kubectl --context migracion apply -f -
