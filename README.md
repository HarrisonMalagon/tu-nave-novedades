# Novedades de Tu Nave

Datos públicos que la app Tu Nave descarga sola: pico y placa, día sin carro y sin moto, teléfonos útiles, festivos, avisos, aliados, clubes, rodadas y fondos de ciudad. No hay datos de quienes la usan.

**No es un sitio oficial.** El pico y placa se toma de alcaldías y secretarías de movilidad o, si no han publicado, de prensa que las cita. Cada periodo lleva su fuente. Ante la duda, manda la página de tu ciudad.

## Dónde está cada cosa

| Carpeta | Qué lleva |
|---|---|
| `datos/pico-y-placa/` | Un archivo por ciudad, con sus periodos y fuentes |
| `datos/dia-sin-carro/` | Un archivo por ciudad, con sus fechas confirmadas |
| `datos/festivos/` | Un archivo por país, con la regla de cada festivo |
| `datos/telefonos/` | Emergencias, carretera y apoyo. Una carpeta por país: `nacional.json` y un archivo por ciudad |
| `datos/avisos/` | Noticias que se ven en la app |
| `datos/aliados/` | Talleres y tiendas con beneficios |
| `datos/clubes/` y `datos/rodadas/` | Clubes y sus salidas |
| `datos/fondos-de-ciudad/` | Dibujos para el fondo del garaje |
| `cuadrantes/` | Cuadrantes de policía y CAI de Bogotá. Los trae `herramientas/cuadrantes.mjs`: no lo edites |
| `catalogo/` | Archivos cifrados que solo abre la app. No los edites ni los renombres |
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
- `exentosPorMotor`: `electrico`, `hibrido` o `gas`, si la ciudad los deja circular. En `porConfirmarMotor` van los que no se pudieron comprobar: la app lo dice en vez de adivinar.
- `horarioPorVehiculo` si las motos tienen otro horario, y `nota` para lo que hay que saber.
- Sábados: `"sabados": { "desde": "2026-10-10", "horario": "9:00 a. m. a 1:00 p. m.", "turnos": ["90", "12", "34", "56", "78"] }`. Los turnos se repiten en orden.
- Si la rotación avanza cada semana: `"ciclo": ["45", "67", "89", "01", "23"]` en vez de `digitos`, con los de la primera semana.
- `especiales` son fechas con su propia regla, también si caen en festivo: `{ "desde": "2027-01-04", "hasta": "2027-01-06", "vehiculos": ["moto"], "digitos": "0123456789" }`.
- Si la ciudad no tiene medida, deja `vehiculos` vacío y pon los tipos en `exentos`, como en `barranquilla.json`.
- **Una ciudad nueva es un archivo nuevo**: copia `plantillas/pico-y-placa.json`. No hay que cambiar la app.
- Diez días antes de que se acaben las fechas, se abre un aviso en la pestaña **Issues**.

La app busca novedades cada seis horas, más o menos.

## Día sin carro y sin moto

En `datos/dia-sin-carro/` va un archivo por ciudad. Pon solo fechas que ya tengan norma o anuncio oficial en `dias`.

- `exentosPorMotor` dice si los eléctricos o híbridos pueden salir ese día. En Bogotá los híbridos no.
- `si` y `no` dicen quiénes pueden circular y quiénes tampoco. No son los mismos exentos del pico y placa.
- Si una fecha tiene otro horario: `{ "fecha": "2027-04-22", "horario": "6:00 a. m. a 2:00 p. m." }`.
- Diez días antes de cada fecha se abre un aviso para confirmarla, y otro cuando falte la siguiente.

## Festivos

`datos/festivos/co.json` no lleva fechas de cada año, sino reglas; la app calcula el mes que se abre.

- `"dia": "07-20"` es una fecha fija. `"pascua": -2` son los días desde el Domingo de Pascua.
- `"alLunes": true` lo pasa al lunes siguiente si no cae en lunes.
- `"mover": [0, 0, -1, -2, 4, 3, 0]` es para otras leyes: cuántos días se corre según el día en que caiga, de domingo a sábado. Con `null`, ese año no es festivo.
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
