# Novedades de Tu Nave

Datos públicos que la app Tu Nave descarga sola: pico y placa, teléfonos útiles, festivos, avisos, aliados, clubes, rodadas y fondos de ciudad. No hay datos de quienes la usan.

**No es un sitio oficial.** El pico y placa se toma de alcaldías y secretarías de movilidad o, si no han publicado, de prensa que las cita. Cada periodo lleva su fuente. Ante la duda, manda la página de tu ciudad.

## Dónde está cada cosa

| Carpeta | Qué lleva |
|---|---|
| `datos/pico-y-placa/` | Un archivo por ciudad, con sus periodos y fuentes |
| `datos/festivos/` | Un archivo por país, con la regla de cada festivo |
| `datos/telefonos/` | Emergencias, carretera y apoyo. Una carpeta por país: `nacional.json` y un archivo por ciudad |
| `datos/avisos/` | Noticias que se ven en la app |
| `datos/aliados/` | Talleres y tiendas con beneficios |
| `datos/clubes/` y `datos/rodadas/` | Clubes y sus salidas |
| `datos/fondos-de-ciudad/` | Dibujos para el fondo del garaje |
| `cuadrantes/` | Cuadrantes de policía y CAI de Bogotá. Los trae `herramientas/cuadrantes.mjs`: no lo edites |
| `plantillas/` | Ejemplos para copiar. No llegan a la app |
| `herramientas/` | Lo que revisa y une los archivos |
| `tunave.json` | Lo que descarga la app. **Se arma solo: no lo edites** |

## Actualizar el pico y placa

1. Abre `datos/pico-y-placa/tu-ciudad.json` y toca el lápiz.
2. Agrega un periodo a la lista, sin borrar el que está en uso. Puede ser futuro: la app cambia sola ese día.
3. Pon la fuente y el día en que la revisaste.
4. Guarda. En un minuto se revisa y se arma `tunave.json`. Si algo quedó mal escrito, GitHub avisa con el nombre del archivo y nada cambia en la app.

```json
{
  "confirmado": true,
  "desde": "2027-01-04",
  "hasta": "2027-06-30",
  "digitos": { "lunes": "78", "martes": "90", "miercoles": "12", "jueves": "34", "viernes": "56" },
  "suspendido": [{ "desde": "2027-03-22", "hasta": "2027-03-26" }],
  "revisado": "2027-01-02",
  "fuentes": [{ "nombre": "Decreto 000 de 2027", "enlace": "https://www.cali.gov.co" }]
}
```

Las fechas y los dígitos de este ejemplo son inventados.

- `"confirmado": false` deja el periodo anotado sin enviarlo a la app. Úsalo mientras solo esté anunciado.
- Si la ciudad se rige por día par o impar: `"digitos": { "impar": "67890", "par": "12345" }`. Son los dígitos que **no** circulan.
- Un periodo puede llevar su propio `horario`, `vehiculos` o `exentos` si cambian.
- Diez días antes de que se acaben las fechas, se abre un aviso en la pestaña **Issues**.

La app busca novedades cada seis horas, más o menos.

## Festivos

`datos/festivos/co.json` no lleva fechas de cada año, sino reglas; la app calcula el mes que se abre.

- `"dia": "07-20"` es una fecha fija. `"pascua": -2` son los días desde el Domingo de Pascua.
- `"alLunes": true` lo pasa al lunes siguiente si no cae en lunes.
- `"desde": 2026` o `"hasta": 2030` si una ley lo crea o lo quita.

Otro país es otro archivo con su código, como `ec.json`. También cuentan para el pico y placa, así que cada cambio necesita la ley como fuente.

## Actualizar un teléfono

Los de todo el país van en `datos/telefonos/co/nacional.json`; los de una ciudad, en `cali.json`, `bogota.json` y así. Cada línea lleva su `fuente`: solo se publican números que aparezcan en la página de la entidad. Al cambiar algo, actualiza `revisado`. Cada seis meses se abre un aviso para repasarlos.

Otro país es otra carpeta, con su código de dos letras: `datos/telefonos/ec/`.

## Agregar otra cosa

Copia una plantilla en su carpeta de `datos/` y ponle un nombre corto, en minúsculas y con guiones, como `taller-el-piston.json`. Las ciudades van igual: `cali`, `bogota`.

## Actualizar los cuadrantes

Desde un computador en Colombia, porque la página oficial no le responde a GitHub:

```
node herramientas/cuadrantes.mjs
node herramientas/armar.mjs
```

Cada tres meses se abre un aviso para hacerlo.

## Fuentes con licencia

`cuadrantes/bogota.json` sale de los [datos abiertos de Bogotá](https://datosabiertos.bogota.gov.co/dataset/cuadrantes-de-policia-bogota-d-c), de la Secretaría de Seguridad y la Policía Nacional, con licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.es). Los bordes están simplificados; ese archivo se comparte con la misma licencia.

¿Viste un error? Abre un *issue* con el enlace a la fuente.
