# Motor de asignación de 2012, sin cambios, sobre el último Debian que trae Mozart 1.4.
# El contexto es la carpeta legacy/TGAplicacion de github.com/cardel/gestionEspectro.
FROM --platform=linux/386 debian/eol:squeeze
RUN apt-get -o Acquire::Check-Valid-Until=false update \
 && DEBIAN_FRONTEND=noninteractive apt-get install -y --force-yes --no-install-recommends mozart mozart-stdlib \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /oz
COPY . /oz
# Mozart escoge su ejecutable con uname -m: sin setarch ve un núcleo de 64 bits y no lo encuentra.
RUN for f in GenerarSalidaXML Entradas Distribuidores FuncionesAuxiliares Restricciones FuncionesDeCostos ProcedimientosMejorSolucion; do \
      setarch i686 ozc -c $f.oz || exit 1; done \
 && setarch i686 ozc -x AplicacionAsignacionDelEspectro.oz -o aplicacion.exe
ENTRYPOINT ["setarch", "i686"]
CMD ["sh", "-c", "./aplicacion.exe --motor=2 --f=Entradas/entrada1.xml --pnb=33 --psm=34 --pnc=33 --es=10 --tm=5000 --o=/tmp/salida.xml --rc=1 --ns=100 --nmas=0 --nsep=0 --ntope=0 --nopc=1 && cat /tmp/salida.xml"]
