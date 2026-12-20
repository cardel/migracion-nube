#!/bin/bash
# Arranca la máquina virtual desde la plantilla ya preparada. Cada arranque usa un disco temporal.
set -e
red.sh
rm -f /tmp/disco.qcow2 /tmp/app.qcow2
qemu-img create -q -f qcow2 -F qcow2 -b /vm/plantilla.qcow2 /tmp/disco.qcow2
qemu-img create -q -f qcow2 -F raw -b /vm/app.raw /tmp/app.qcow2
exec qemu-system-x86_64 -enable-kvm -cpu host -smp 1 -m 1024 -display none -serial file:/tmp/consola.log -monitor none \
  -drive file=/tmp/disco.qcow2,if=none,id=so -device virtio-blk-pci,drive=so,bootindex=1 -drive file=/tmp/app.qcow2,if=none,id=app -device virtio-blk-pci,drive=app,serial=aplicacion \
  -netdev tap,id=n0,ifname=tap0,script=no,downscript=no -device virtio-net-pci,netdev=n0,mac=52:54:00:77:00:02
