// Trae los cuadrantes de policía y los CAI de Bogotá desde los datos abiertos de la Secretaría de Seguridad.
//   node herramientas/cuadrantes.mjs
// Se corre desde un computador en Colombia: la página no le responde a GitHub.
// Si algo viene incompleto, no cambia nada. `checked` es el día en que se revisó; `updated`, cuándo cambiaron los datos.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ARCHIVO = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'cuadrantes', 'bogota.json');
const BASE = 'https://oaiee.scj.gov.co/agc/rest/services/Tematicos_NR/EquipamientoPMSDSCJ/MapServer';
const limpio = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const celular = (s) => limpio(s).replace(/\D/g, '');
const titulo = (s) => limpio(s).toLowerCase().replace(/(^|[ .(-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const dia = (ms) => new Date(ms).toISOString().slice(0, 10);

function parar(motivo) {
  console.error(motivo);
  process.exit(1);
}
/** La página oficial a veces no responde a la primera. */
async function insistir(pedir) {
  for (let i = 1; ; i++) {
    try { return await pedir(); } catch (e) {
      if (i === 3) throw e;
      await new Promise((listo) => setTimeout(listo, i * 5000));
    }
  }
}

async function capa(n, campos, mas = '') {
  const r = await fetch(`${BASE}/${n}/query?where=1%3D1&outFields=${campos}&f=json${mas}`, { signal: AbortSignal.timeout(60_000) });
  if (!r.ok) throw new Error(`La capa ${n} respondió ${r.status}`);
  const d = await r.json();
  if (!Array.isArray(d.features) || d.exceededTransferLimit) throw new Error(`La capa ${n} no llegó completa`);
  return d.features;
}

const [zonas, cais] = await Promise.all([
  insistir(() => capa(25, 'PCUCODIGO,PCUNOMCAI,PCUTELEFON,PCUFECHA_C', '&outSR=4326&maxAllowableOffset=0.0001&geometryPrecision=5')),
  insistir(() => capa(22, 'CAINOMBRE,CAIDIR_SIT,CAITELEFON,CAILATITUD,CAILONGITU', '&returnGeometry=false')),
]).catch((e) => parar(`La página oficial no respondió: ${e.message}${e.cause ? ` (${e.cause.code ?? ''} ${e.cause.message ?? ''})` : ''}`));
const orden = (a, b) => (a[0] < b[0] ? -1 : 1);
const datos = {
  date: dia(Math.max(...zonas.map((z) => z.attributes.PCUFECHA_C))),
  zones: zonas.map(({ attributes: a, geometry: g }) => [limpio(a.PCUCODIGO), titulo(a.PCUNOMCAI), celular(a.PCUTELEFON), g.rings]).sort(orden),
  posts: cais.map(({ attributes: a }) => [limpio(a.CAINOMBRE), limpio(a.CAIDIR_SIT), celular(a.CAITELEFON), a.CAILATITUD, a.CAILONGITU]).sort(orden),
};
// Ante un dato raro es mejor quedarse con lo anterior que publicar un número equivocado.
const malos = [...datos.zones, ...datos.posts].filter((x) => !x[0] || !/^(3\d{9}|60\d{8})$/.test(x[2]));
if (datos.zones.length < 500 || datos.posts.length < 120 || malos.length) {
  parar(`No se cambió nada: ${datos.zones.length} cuadrantes, ${datos.posts.length} CAI y ${malos.length} sin un teléfono válido. ${malos.slice(0, 5).map((x) => x[0]).join(', ')}`);
}
const antes = existsSync(ARCHIVO) ? JSON.parse(readFileSync(ARCHIVO, 'utf8')) : null;
const iguales = antes && JSON.stringify([antes.date, antes.zones, antes.posts]) === JSON.stringify([datos.date, datos.zones, datos.posts]);
mkdirSync(dirname(ARCHIVO), { recursive: true });
writeFileSync(ARCHIVO, `${JSON.stringify({
  format: 'tu-nave-cuadrantes', version: 1, city: 'bogota', updated: iguales ? antes.updated : new Date().toISOString(), checked: dia(Date.now()), date: datos.date,
  source: { name: 'Secretaría de Seguridad de Bogotá y Policía Nacional', link: 'https://datosabiertos.bogota.gov.co/dataset/cuadrantes-de-policia-bogota-d-c', license: 'CC BY-SA 4.0' },
  zones: datos.zones, posts: datos.posts,
})}\n`);
console.log(iguales ? 'Revisados: los cuadrantes no cambiaron.' : `Listo: ${datos.zones.length} cuadrantes y ${datos.posts.length} CAI, con fecha ${datos.date}.`);
