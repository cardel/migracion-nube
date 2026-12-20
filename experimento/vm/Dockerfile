FROM alpine:3.22
RUN apk add --no-cache qemu-system-x86_64 qemu-img cloud-utils-localds e2fsprogs iptables iproute2 curl bash tar
COPY red.sh arrancar.sh preparar.sh /usr/local/bin/
RUN chmod 755 /usr/local/bin/*.sh
