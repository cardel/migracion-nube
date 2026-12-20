#!/bin/bash
# Prepara la plantilla: disco de Ubuntu más el sistema de archivos de la aplicación, que llega por la entrada estándar.
set -e
cd /vm
rm -rf /tmp/raiz app.raw plantilla.qcow2; mkdir /tmp/raiz
tar -xf - -C /tmp/raiz
truncate -s 2G app.raw
mkfs.ext4 -q -L aplicacion -d /tmp/raiz app.raw
cp base.img plantilla.qcow2; qemu-img resize -q plantilla.qcow2 6G
cat > /tmp/user-data <<'U'
#cloud-config
ssh_pwauth: false
write_files:
  - path: /etc/systemd/system/espectro.service
    content: |
      [Unit]
      Description=Gestion del espectro
      After=network.target srv-aplicacion.mount
      Requires=srv-aplicacion.mount
      [Service]
      RootDirectory=/srv/aplicacion
      MountAPIVFS=yes
      User=999
      Group=999


      WorkingDirectory=/srv/app
      EnvironmentFile=/etc/espectro.env
      ExecStart=/bin/sh /usr/local/bin/arranque-demo.sh
      Restart=always
      RestartSec=0
      [Install]
      WantedBy=multi-user.target
  - path: /etc/systemd/system/srv-aplicacion.mount
    content: |
      [Mount]
      What=/dev/disk/by-id/virtio-aplicacion
      Where=/srv/aplicacion
      Type=ext4
      [Install]
      WantedBy=multi-user.target
  - path: /etc/espectro.env
    content: |
VARIABLES
runcmd:
  - useradd --system --uid 999 --no-create-home --user-group espectro
  - systemctl daemon-reload
  - systemctl enable srv-aplicacion.mount espectro.service
  - touch /etc/cloud/cloud-init.disabled
  - poweroff
U
sed -e 's/^/      /' /vm/entorno.env > /tmp/env; sed -i -e '/^VARIABLES$/{r /tmp/env' -e 'd}' /tmp/user-data
cat > /tmp/network <<'N'
version: 2
ethernets:
  principal:
    match: {macaddress: "52:54:00:77:00:02"}
    addresses: [10.77.0.2/24]
    routes: [{to: default, via: 10.77.0.1}]
N
printf 'instance-id: migracion\nlocal-hostname: migracion\n' > /tmp/meta
cloud-localds -N /tmp/network /tmp/semilla.img /tmp/user-data /tmp/meta
red.sh
timeout 150 qemu-system-x86_64 -enable-kvm -cpu host -smp 2 -m 1024 -display none -serial file:/vm/preparacion.log -monitor none \
  -drive file=plantilla.qcow2,if=none,id=so -device virtio-blk-pci,drive=so,bootindex=1 -drive file=app.raw,format=raw,if=none,id=app -device virtio-blk-pci,drive=app,serial=aplicacion -drive file=/tmp/semilla.img,format=raw,if=virtio \
  -netdev tap,id=n0,ifname=tap0,script=no,downscript=no -device virtio-net-pci,netdev=n0,mac=52:54:00:77:00:02
