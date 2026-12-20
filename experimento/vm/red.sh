#!/bin/bash
# Conecta la máquina virtual por una interfaz tap y reenvía el puerto 8080 del contenedor.
set -e
ip tuntap add dev tap0 mode tap
ip addr add 10.77.0.1/24 dev tap0
ip link set tap0 up
iptables -t nat -A PREROUTING -p tcp --dport 8080 -j DNAT --to-destination 10.77.0.2:8080
iptables -t nat -A POSTROUTING -j MASQUERADE
