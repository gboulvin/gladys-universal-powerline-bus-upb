# Universal Powerline Bus (UPB)

Controle su bus UPB por línea eléctrica desde Gladys: reguladores, interruptores y escenas (enlaces), mediante una interfaz PIM.

## Requisitos

- Un **PIM** UPB accesible por la red (TCP). Un PIM serie o USB no es accesible desde el contenedor de la integración: colóquelo detrás de un puente serie-red (ser2net, servidor serie...).
- Los id UPB de sus dispositivos y enlaces, configurados con UPStart.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Universal Powerline Bus (UPB)** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor.

## Configuración

- **Dirección del PIM** y **puerto del PIM** (2101 en la mayoría de los PIM de red).
- **Id de la red UPB**: el de sus dispositivos (1-255).
- **Dispositivos**: uno por línea (o separados por `;`), con el formato `tipo:id:nombre`:
  - `dimmer:12:Salón`: un regulador (encendido/apagado y brillo);
  - `switch:13:Enchufe jardín`: un interruptor o relé;
  - `link:5:Noche`: un enlace, es decir, una escena UPB.

Guarde y use **Probar la conexión al PIM**. Los dispositivos aparecen en la pestaña de descubrimiento de Gladys: añádalos. Conserve los id: identifican los dispositivos en Gladys, así que renombrar es seguro, pero cambiar el id o el id de red crea dispositivos nuevos.

## Uso

- Los reguladores e interruptores se controlan desde Gladys y se actualizan cada minuto. Un cambio hecho en el interruptor de pared lo notifica el dispositivo si está configurado para ello en UPStart.
- Un enlace aparece como un interruptor: encender activa la escena y apagar la desactiva.

## Escenas y paneles

- **Disparadores**: _Enlace UPB activado_ y _Enlace UPB desactivado_, emitidos cuando se oye un enlace en el bus (interruptor de pared, mando...). Filtro por id de enlace; variables: link, network, name.
- **Acciones**: _Activar un enlace UPB_, _Desactivar un enlace UPB_, _Ajustar un nivel UPB_ (regulador o interruptor, nivel 0-100 %, tiempo de fundido opcional).
- **Widget** _Bus UPB_: conexión al PIM, niveles de los reguladores y un botón por enlace.

## Límites

El formato de los paquetes sigue el modo mensaje de los PIM UPB y no se ha validado en todos los modelos: comunique cualquier problema. Solo se gestiona el canal 1 de los dispositivos.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-universal-powerline-bus-upb/issues).
