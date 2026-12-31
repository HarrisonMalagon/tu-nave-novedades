// Une los archivos de datos/ en tunave.json, que es lo que descarga la app. No necesita instalar nada.
//   node herramientas/armar.mjs             revisa y arma tunave.json
//   node herramientas/armar.mjs --revisar   solo revisa
//   node herramientas/armar.mjs --vence     dice qué hay que actualizar pronto
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIAS = ['lunes', 'martes', 'miercoles', 'jueves', 'viernes'];
const VEHICULOS = ['moto', 'carro', 'camioneta', 'camion', 'bus', 'electrica', 'otro'];
const MOTORES = ['electrico', 'hibrido', 'gas'];
const AVISAR_ANTES = 10;
const GRUPOS = { emergencia: 'emergency', carretera: 'road', apoyo: 'support' };
/** Los teléfonos se vuelven a revisar cada seis meses. */
const REPASAR = 180;
const REPASAR_CUADRANTES = 90;

/** Cómo se llama cada dato aquí y en tunave.json. El nombre del archivo es el id. */
export const CARPETAS = {
  avisos: { en: 'news', campos: { titulo: 'title', texto: 'body', fecha: 'date', hasta: 'until', tipo: 'kind', importante: 'important', enlace: 'link', ciudades: 'cities', vehiculos: 'types' }, piden: ['titulo', 'fecha'] },
  aliados: { en: 'allies', campos: { nombre: 'name', texto: 'body', beneficio: 'benefit', ciudades: 'cities', telefono: 'phone', enlace: 'link' }, piden: ['nombre'] },
  clubes: { en: 'clubs', campos: { nombre: 'name', ciudad: 'city', texto: 'body', logo: 'logo', enlace: 'link' }, piden: ['nombre'] },
  rodadas: { en: 'rides', campos: { titulo: 'title', texto: 'body', clubes: 'clubs', ciudad: 'city', fecha: 'date', hora: 'time', lugar: 'place', regreso: 'until', ruta: 'route', punto: 'point', km: 'km', enlace: 'link', cancelada: 'cancelled' }, piden: ['titulo', 'ciudad', 'fecha', 'hora', 'lugar'] },
  'fondos-de-ciudad': { en: 'skylines', campos: { nombre: 'name', lugar: 'place', lejos: 'far', cerca: 'near', luces: 'lights' }, piden: ['nombre', 'lejos', 'cerca'] },
};

const esFecha = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) && new Date(`${x}T00:00:00Z`).toISOString().slice(0, 10) === x;
const esEnlace = (x) => typeof x === 'string' && x.length < 500 && /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}([/?#]\S*)?$/i.test(x);
const esId = (x) => /^[a-z0-9-]{1,60}$/.test(x);
const hoyEnColombia = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
const masDias = (dia, n) => new Date(Date.parse(dia) + n * 86_400_000).toISOString().slice(0, 10);

const esHorario = (x) => typeof x === 'string' && x.length <= 80 && /^\d{1,2}:\d{2} [ap]\. m\. a \d{1,2}:\d{2} [ap]\. m\./.test(x);
const diaDeSemana = (dia) => new Date(`${dia}T00:00:00Z`).getUTCDay();
/** Los sábados y las rotaciones por semana viajan ya calculados, día por día: la app no tiene que conocer cada manera de rotar. */
function calculados(p) {
  const dias = [];
  const semana = (dia) => Math.floor((Date.parse(dia) - Date.parse(masDias(p.desde, 1 - diaDeSemana(p.desde)))) / (7 * 86_400_000));
  const turno = (dia, n) => p.ciclo[(semana(dia) + n) % p.ciclo.length];
  for (let dia = p.desde; dia <= p.hasta; dia = masDias(dia, 1)) {
    const n = diaDeSemana(dia);
    if (p.ciclo && n > 0 && n < 6) dias.push({ from: dia, to: dia, digits: turno(dia, n - 1) });
    if (p.sabados && n === 6 && dia >= p.sabados.desde) {
      const digits = p.sabados.comoElLunes ? turno(dia, 0) : p.sabados.turnos[Math.round((Date.parse(dia) - Date.parse(p.sabados.desde)) / (7 * 86_400_000)) % p.sabados.turnos.length];
      dias.push({ from: dia, to: dia, digits, ...(p.sabados.horario && { hours: p.sabados.horario }) });
    }
  }
  return dias;
}

function ciudadDePico(id, c, mal) {
  if (!c.nombre) mal('falta «nombre»');
  if (!esEnlace(c.sitio)) mal('«sitio» debe ser la página oficial, con https://');
  const periodos = Array.isArray(c.periodos) ? c.periodos : [];
  if (!periodos.length) mal('falta «periodos»');
  const listos = [];
  periodos.forEach((x, i) => {
    // Un periodo puede cambiar el horario o los vehículos de la ciudad.
    const p = { vehiculos: c.vehiculos, exentos: c.exentos ?? [], horario: c.horario, primerNumero: c.primerNumero ?? [], exentosPorMotor: c.exentosPorMotor ?? [], porConfirmarMotor: c.porConfirmarMotor ?? [], horarioPorVehiculo: c.horarioPorVehiculo ?? {}, nota: c.nota ?? '', ...x };
    if (p.ciclo) p.digitos = { lunes: '', martes: '', miercoles: '', jueves: '', viernes: '' };
    const no = (texto) => mal(`periodo ${i + 1} (${x.desde ?? 'sin fecha'}): ${texto}`);
    if (typeof x.confirmado !== 'boolean') return no('«confirmado» debe ser true o false');
    if (!x.confirmado) return; // Solo anunciado: queda anotado aquí y no llega a la app.
    if (!esFecha(p.desde) || !esFecha(p.hasta) || p.desde > p.hasta) no('«desde» y «hasta» van como 2027-01-31, en orden');
    if (!esFecha(p.revisado)) no('falta «revisado», el día en que se miró la fuente');
    const porDia = DIAS.every((d) => typeof p.digitos?.[d] === 'string');
    const porFecha = typeof p.digitos?.impar === 'string' && typeof p.digitos?.par === 'string';
    if (!porDia && !porFecha) no(`«digitos» lleva ${DIAS.join(', ')}; o impar y par`);
    else if (!Object.values(p.digitos).every((d) => /^\d{0,10}$/.test(d))) no('los dígitos van juntos, como "12"');
    if (!esHorario(p.horario) || !Object.entries(p.horarioPorVehiculo).every(([v, h]) => VEHICULOS.includes(v) && esHorario(h))) no('«horario» va como "6:00 a. m. a 7:00 p. m."');
    for (const k of ['vehiculos', 'exentos', 'primerNumero']) if (!Array.isArray(p[k]) || !p[k].every((v) => VEHICULOS.includes(v))) no(`«${k}» solo admite: ${VEHICULOS.join(', ')}`);
    if (!p.vehiculos?.length && !p.exentos.length) no('falta «vehiculos»');
    for (const k of ['exentosPorMotor', 'porConfirmarMotor']) if (!Array.isArray(p[k]) || !p[k].every((v) => MOTORES.includes(v))) no(`«${k}» solo admite: ${MOTORES.join(', ')}`);
    const turnos = (x) => Array.isArray(x) && x.length > 0 && x.every((d) => /^\d{0,10}$/.test(d));
    if (p.ciclo && !turnos(p.ciclo)) no('«ciclo» lleva los dígitos de la primera semana, como ["45", "67", "89", "01", "23"]');
    const s = p.sabados;
    if (s && (!esFecha(s.desde) || diaDeSemana(s.desde) !== 6 || (s.horario && !esHorario(s.horario)) || (s.comoElLunes ? !p.ciclo : !turnos(s.turnos)))) no('«sabados» lleva «desde» (un sábado) y «turnos», o «comoElLunes» si hay «ciclo»');
    if (!(p.especiales ?? []).every((e) => esFecha(e.desde) && esFecha(e.hasta) && e.desde <= e.hasta && /^\d{1,10}$/.test(e.digitos) && (!e.horario || esHorario(e.horario)) && (e.vehiculos ?? []).every((v) => VEHICULOS.includes(v)))) no('«especiales» lleva «desde», «hasta» y «digitos» en cada una');
    const pausas = p.suspendido ?? [];
    if (!pausas.every((s) => esFecha(s.desde) && esFecha(s.hasta) && s.desde <= s.hasta)) no('«suspendido» lleva «desde» y «hasta» en cada pausa');
    if (!Array.isArray(p.fuentes) || !p.fuentes.length || !p.fuentes.every((f) => f.nombre && esEnlace(f.enlace))) no('«fuentes» necesita al menos una, con «nombre» y «enlace» https://');
    listos.push(p);
  });
  listos.sort((a, b) => (a.desde < b.desde ? -1 : 1));
  listos.forEach((p, i) => { if (i && p.desde <= listos[i - 1].hasta) mal(`el periodo que empieza el ${p.desde} se cruza con el anterior`); });
  if (mal.hay()) return [];
  return listos.map((p) => ({
    ...(p.exentosPorMotor.length && { exemptPower: p.exentosPorMotor }), ...(p.porConfirmarMotor.length && { unsurePower: p.porConfirmarMotor }), ...(p.nota && { note: p.nota }),
    ...(Object.keys(p.horarioPorVehiculo).length && { hoursBy: p.horarioPorVehiculo }),
    ...((p.especiales || p.ciclo || p.sabados) && { special: [...(p.especiales ?? []).map((e) => ({ from: e.desde, to: e.hasta, digits: e.digitos, always: true, ...(e.vehiculos && { types: e.vehiculos }), ...(e.horario && { hours: e.horario }) })), ...calculados(p)] }),
    id, name: c.nombre, types: p.vehiculos, exemptTypes: p.exentos, hours: p.horario, from: p.desde, until: p.hasta,
    paused: (p.suspendido ?? []).map((s) => ({ from: s.desde, to: s.hasta })),
    digits: DIAS.every((d) => typeof p.digitos?.[d] === 'string') ? { week: DIAS.map((d) => p.digitos[d]) } : { odd: p.digitos?.impar, even: p.digitos?.par },
    firstDigit: p.primerNumero, site: c.sitio, checked: p.revisado, sources: (p.fuentes ?? []).map((f) => ({ name: f.nombre, link: f.enlace })),
  }));
}

function telefonos(archivo, mal) {
  const { id, d } = archivo;
  if (!esFecha(d.revisado)) mal('falta «revisado», el día en que se miraron las fuentes');
  if (!Array.isArray(d.lineas) || !d.lineas.length) { mal('falta «lineas»'); return []; }
  return d.lineas.map((l, i) => {
    const no = (texto) => mal(`línea ${i + 1} (${l.nombre ?? 'sin nombre'}): ${texto}`);
    if (!l.nombre || !l.para) no('lleva «nombre» y «para»');
    // Sin asteriscos ni # al final: esos son códigos que cambian cosas en el teléfono.
    if (l.numero ? !/^(#\d{3,4}|\d{3,4}|\d[\d ]{6,16})$/.test(l.numero) : !esEnlace(l.enlace)) no('«numero» va como "123", "#767" o "601 364 9400"; una página lleva «enlace» https://');
    if (!esEnlace(l.fuente)) no('«fuente» es la página donde se publicó, con https://');
    if (id === 'nacional' && !GRUPOS[l.grupo]) no(`«grupo» es ${Object.keys(GRUPOS).join(', ')}`);
    return { name: l.nombre, body: l.para, number: l.numero ?? null, link: l.numero ? null : l.enlace, note: l.nota ?? '', group: id === 'nacional' ? GRUPOS[l.grupo] : 'city', city: id === 'nacional' ? null : id, source: l.fuente };
  });
}

/** Cada festivo es una regla y no una fecha: la app calcula el año que necesite. */
function festivos({ id, d, mal }) {
  if (!esFecha(d.revisado)) mal('falta «revisado», el día en que se miraron las fuentes');
  if (!Array.isArray(d.fuentes) || !d.fuentes.length || !d.fuentes.every((f) => f.nombre && esEnlace(f.enlace))) mal('«fuentes» necesita la ley, con «nombre» y «enlace» https://');
  if (!Array.isArray(d.festivos) || !d.festivos.length) mal('falta «festivos»');
  const days = (d.festivos ?? []).map((f, i) => {
    const no = (texto) => mal(`festivo ${i + 1} (${f.nombre ?? 'sin nombre'}): ${texto}`);
    if (!f.nombre) no('falta «nombre»');
    if (f.dia ? !esFecha(`2024-${f.dia}`) || f.dia === '02-29' : !Number.isInteger(f.pascua)) no('lleva «dia» como "07-20", o «pascua» con los días desde el Domingo de Pascua');
    for (const k of ['desde', 'hasta']) if (f[k] !== undefined && !Number.isInteger(f[k])) no(`«${k}» es un año, como 2026`);
    if (f.mover !== undefined && (f.alLunes || !Array.isArray(f.mover) || f.mover.length !== 7 || !f.mover.every((n) => n === null || (Number.isInteger(n) && Math.abs(n) < 7)))) no('«mover» lleva siete valores, de domingo a sábado: días que se corre o null si ese año no hay. No va con «alLunes»');
    return { name: f.nombre, day: f.dia ?? null, easter: f.dia ? null : f.pascua, toMonday: f.alLunes === true, ...(f.mover && { move: f.mover }), from: f.desde ?? null, to: f.hasta ?? null };
  });
  return { country: id, updated: d.revisado, sources: (d.fuentes ?? []).map((f) => ({ name: f.nombre, link: f.enlace })), days };
}

/** El día sin carro y sin moto: solo fechas que ya tienen decreto o norma. */
function diaSinCarro({ id, d, mal }) {
  const horario = (x) => typeof x === 'string' && /^\d{1,2}:\d{2} [ap]\. m\. a \d{1,2}:\d{2} [ap]\. m\.$/.test(x);
  if (!d.nombre) mal('falta «nombre»');
  if (!Array.isArray(d.vehiculos) || !d.vehiculos.length || !d.vehiculos.every((v) => VEHICULOS.includes(v))) mal(`«vehiculos» solo admite: ${VEHICULOS.join(', ')}`);
  if (!(d.exentosPorMotor ?? []).every((v) => MOTORES.includes(v))) mal(`«exentosPorMotor» solo admite: ${MOTORES.join(', ')}`);
  if (!horario(d.horario)) mal('«horario» va como "5:00 a. m. a 9:00 p. m."');
  if (!esFecha(d.revisado)) mal('falta «revisado», el día en que se miraron las fuentes');
  if (!Array.isArray(d.fuentes) || !d.fuentes.length || !d.fuentes.every((f) => f.nombre && esEnlace(f.enlace))) mal('«fuentes» necesita al menos una, con «nombre» y «enlace» https://');
  const dias = Array.isArray(d.dias) ? d.dias : [];
  if (!dias.length || !dias.every((x) => esFecha(x.fecha) && (x.horario === undefined || horario(x.horario)))) mal('«dias» lleva «fecha» como 2027-02-04, y «horario» solo si ese día es distinto');
  return {
    city: id, name: d.nombre, types: d.vehiculos, days: dias.map((x) => ({ date: x.fecha, hours: x.horario ?? d.horario })).sort((a, b) => (a.date < b.date ? -1 : 1)),
    allowedPower: d.exentosPorMotor ?? [], allowed: d.si ?? '', denied: d.no ?? '', note: d.nota ?? '', checked: d.revisado, sources: (d.fuentes ?? []).map((f) => ({ name: f.nombre, link: f.enlace })),
  };
}

/** Lee datos/ completo. `problemas` dice qué archivo corregir; `ciudades` trae los periodos de cada una. */
export function leer(raiz = RAIZ, hoy = hoyEnColombia()) {
  const problemas = [];
  const abrir = (ruta) => {
    try { return JSON.parse(readFileSync(join(raiz, 'datos', ruta), 'utf8')); } catch (e) { problemas.push(`datos/${ruta}: no se puede leer. Suele ser una coma o una comilla. ${e.message}`); return null; }
  };
  const archivos = (carpeta) => {
    const dir = join(raiz, 'datos', carpeta);
    return (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.json')).sort().flatMap((f) => {
      const id = f.slice(0, -5);
      if (!esId(id)) problemas.push(`datos/${carpeta}/${f}: el nombre lleva solo minúsculas, números y guiones`);
      const d = abrir(`${carpeta}/${f}`);
      const antes = problemas.length;
      return d ? [{ id, d, mal: Object.assign((texto) => problemas.push(`datos/${carpeta}/${f}: ${texto}`), { hay: () => problemas.length > antes }) }] : [];
    });
  };
  const data = { format: 'tu-nave-canal', version: 1, updated: '' };
  for (const [carpeta, { en, campos, piden }] of Object.entries(CARPETAS)) {
    data[en] = archivos(carpeta).map(({ id, d, mal }) => {
      for (const k of piden) if (!d[k]) mal(`falta «${k}»`);
      for (const k of Object.keys(d)) if (!campos[k]) mal(`no conozco «${k}»`);
      for (const k of ['fecha', 'hasta', 'regreso']) if (d[k] && !esFecha(d[k])) mal(`«${k}» va como 2027-01-31`);
      if (d.enlace && !esEnlace(d.enlace)) mal('«enlace» debe empezar por https://');
      const x = Object.fromEntries(Object.entries(d).filter(([k]) => campos[k]).map(([k, v]) => [campos[k], v]));
      return carpeta === 'fondos-de-ciudad' ? x : { id, ...x };
    });
  }
  data.news.sort((a, b) => (a.date > b.date ? -1 : 1));
  // Las rodadas que ya pasaron no viajan a la app; el archivo se puede borrar cuando se quiera.
  data.rides = data.rides.filter((r) => String(r.until ?? r.date) >= hoy);
  const ciudades = archivos('pico-y-placa').map(({ id, d, mal }) => ({ id, nombre: d.nombre, periodos: ciudadDePico(id, d, mal), anunciados: (d.periodos ?? []).filter((p) => p.confirmado === false) }));
  const rules = ciudades.filter((c) => c.periodos.length).map(({ periodos }) => {
    const i = periodos.findIndex((p) => p.until >= hoy);
    const [ahora, ...luego] = i < 0 ? periodos.slice(-1) : periodos.slice(i);
    return luego.length ? { ...ahora, next: luego } : ahora;
  });
  if (rules.length) data.picoPlaca = { updated: rules.flatMap((r) => [r, ...(r.next ?? [])]).map((r) => r.checked).sort().at(-1), rules };
  // Una carpeta por país. nacional.json va primero: su primera línea es la que se ve grande.
  const base = join(raiz, 'datos', 'telefonos');
  const phones = (existsSync(base) ? readdirSync(base) : []).sort().map((pais) => {
    const todos = archivos(`telefonos/${pais}`).sort((a, b) => Number(b.id === 'nacional') - Number(a.id === 'nacional'));
    if (todos[0]?.id !== 'nacional') problemas.push(`datos/telefonos/${pais}: falta nacional.json`);
    return { country: pais, updated: todos.map((a) => String(a.d.revisado)).sort().at(-1), lines: todos.flatMap((a) => telefonos(a, a.mal)) };
  });
  if (phones.length) data.phones = phones;
  const holidays = archivos('festivos').map(festivos);
  if (holidays.length) data.holidays = holidays;
  const sinCarro = archivos('dia-sin-carro').map(diaSinCarro);
  if (sinCarro.length) data.carFree = { updated: sinCarro.map((c) => String(c.checked)).sort().at(-1), cities: sinCarro };
  // Los cuadrantes pesan: aquí solo va cuándo cambiaron, y la app baja el de su ciudad si le falta.
  const zonas = join(raiz, 'cuadrantes');
  const patrols = (existsSync(zonas) ? readdirSync(zonas) : []).filter((f) => f.endsWith('.json')).sort().map((f) => ({ city: f.slice(0, -5), ...JSON.parse(readFileSync(join(zonas, f), 'utf8')) }));
  if (patrols.length) data.patrols = patrols.map(({ city, updated }) => ({ city, updated }));
  if (existsSync(join(raiz, 'datos', 'camaras.json'))) data.cameras = abrir('camaras.json');
  if (existsSync(join(raiz, 'datos', 'contacto.json'))) data.contact = abrir('contacto.json')?.enlace;
  return { data, problemas, ciudades, cuadrantes: patrols.map(({ city, checked }) => ({ city, checked })) };
}

const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Escribe tunave.json solo si algo cambió. Devuelve si lo escribió. */
export function armar(data, raiz = RAIZ, hoy = hoyEnColombia()) {
  const archivo = join(raiz, 'tunave.json');
  const antes = existsSync(archivo) ? JSON.parse(readFileSync(archivo, 'utf8')) : {};
  if (data.picoPlaca) {
    // La app solo cambia sus reglas por unas más nuevas: si algo cambió, la fecha también.
    const mismas = igual(antes.picoPlaca?.rules, data.picoPlaca.rules);
    data.picoPlaca.updated = [data.picoPlaca.updated, mismas ? antes.picoPlaca.updated : hoy].sort().at(-1);
  }
  for (const h of data.holidays ?? []) {
    const previo = antes.holidays?.find((x) => x.country === h.country);
    h.updated = [h.updated, igual([previo?.days, previo?.sources], [h.days, h.sources]) ? previo.updated : hoy].sort().at(-1);
  }
  if (data.carFree) {
    const mismas = igual(antes.carFree?.cities, data.carFree.cities);
    data.carFree.updated = [data.carFree.updated, mismas ? antes.carFree.updated : hoy].sort().at(-1);
  }
  for (const p of data.phones ?? []) {
    const previo = antes.phones?.find((x) => x.country === p.country);
    p.updated = [p.updated, igual(previo?.lines, p.lines) ? previo.updated : hoy].sort().at(-1);
  }
  if (igual({ ...antes, updated: '' }, { ...data, updated: '' })) return false;
  writeFileSync(archivo, `${JSON.stringify({ ...data, updated: new Date().toISOString() })}\n`);
  return true;
}

/** Guarda un elemento como archivo de datos/, con los nombres en español y sin lo vacío. */
export function guardar(carpeta, item, raiz = RAIZ) {
  const { campos } = CARPETAS[carpeta];
  const lleno = (v) => v !== null && v !== undefined && v !== '' && v !== false && !(Array.isArray(v) && !v.length);
  mkdirSync(join(raiz, 'datos', carpeta), { recursive: true });
  writeFileSync(join(raiz, 'datos', carpeta, `${item.id}.json`), `${JSON.stringify(Object.fromEntries(Object.entries(campos).filter(([, en]) => lleno(item[en])).map(([es, en]) => [es, item[en]])), null, 2)}\n`);
}
export function borrar(carpeta, id, raiz = RAIZ) {
  const f = join(raiz, 'datos', carpeta, `${id}.json`);
  if (!esId(id) || !existsSync(f)) return false;
  rmSync(f);
  return true;
}

/** Lo que hay que actualizar pronto, para el aviso de GitHub. Vacío si no hay nada. */
export function porVencer(ciudades, hoy = hoyEnColombia(), phones = [], cuadrantes = [], sinCarro = []) {
  const viejos = phones.filter((p) => masDias(p.updated, REPASAR) <= hoy).map((p) => `- **Teléfonos útiles**: se revisaron el ${p.updated}. Carpeta: \`datos/telefonos/${p.country}/\`. Abre cada fuente y cambia «revisado».`);
  for (const c of cuadrantes) if (!c.checked || masDias(c.checked, REPASAR_CUADRANTES) <= hoy) viejos.push(`- **Cuadrantes de ${c.city}**: se revisaron el ${c.checked}. En un computador: \`node herramientas/cuadrantes.mjs\`, luego \`node herramientas/armar.mjs\`, y se sube el cambio.`);
  for (const c of sinCarro) {
    const donde = `Archivo: \`datos/dia-sin-carro/${c.city}.json\`.`;
    const sigue = c.days.find((x) => x.date >= hoy);
    if (!sigue) viejos.push(`- **Día sin carro en ${c.name}**: falta la próxima fecha. ${donde}`);
    // Las alcaldías las mueven a última hora: se confirma otra vez cuando ya está cerca.
    else if (masDias(sigue.date, -AVISAR_ANTES) <= hoy && c.checked < masDias(sigue.date, -AVISAR_ANTES)) viejos.push(`- **Día sin carro en ${c.name}**: es el ${sigue.date}. Confirma que sigue en pie y cambia «revisado». ${donde}`);
  }
  return [...ciudades.flatMap((c) => {
    const fin = c.periodos.at(-1)?.until;
    if (fin && fin > masDias(hoy, AVISAR_ANTES)) return [];
    const extra = c.anunciados.length ? ' Ya hay un periodo anunciado en el archivo: falta la fuente oficial y poner `"confirmado": true`.' : '';
    return [`- **${c.nombre}**: ${fin ? `${fin < hoy ? 'se acabó' : 'va'} hasta el ${fin}` : 'no tiene fechas confirmadas'}. Archivo: \`datos/pico-y-placa/${c.id}.json\`.${extra}`];
  }), ...viejos].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { data, problemas, ciudades, cuadrantes } = leer();
  if (problemas.length) {
    console.error(`Hay que corregir:\n- ${problemas.join('\n- ')}\n\nNo se cambió tunave.json.`);
    process.exit(1);
  }
  if (process.argv.includes('--vence')) {
    const texto = porVencer(ciudades, undefined, data.phones, cuadrantes, data.carFree?.cities);
    if (texto) console.log(texto);
  } else if (process.argv.includes('--revisar')) console.log('Todo está bien escrito.');
  else console.log(armar(data) ? 'Listo: tunave.json actualizado.' : 'Nada cambió.');
}
