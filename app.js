'use strict';
const ITER = 310000;
const NUM = { format: v => new Intl.NumberFormat('es-ES', { maximumFractionDigits: Math.abs(v) >= 10 ? 1 : 2 }).format(v) };
let P = null, clave = null, vista = 'hoy', filtro = 'Todo', guardado = false, fotos = {};
const $ = s => document.querySelector(s);

/* ---------- Piezas ---------- */
function h(etq, at, ...hijos) {
  const svg = ['svg', 'path', 'rect', 'circle', 'line', 'text', 'g', 'title'].includes(etq);
  const e = svg ? document.createElementNS('http://www.w3.org/2000/svg', etq) : document.createElement(etq);
  for (const [k, v] of Object.entries(at || {})) {
    if (v == null || v === false) continue;
    if (k === 'alTocar') e.addEventListener('click', v);
    else if (k === 'ancho') e.style.width = v; // CSSOM: no lo bloquea la CSP
    else if (k === 'izq') e.style.left = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat(9).filter(x => x != null && x !== false));
  return e;
}
const TRAZOS = {
  hoy: 'M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10M10 19.5v-5h4v5',
  avance: 'M3 5h18v14H3zM12 5v14M12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6M3 9h3v6H3M21 9h-3v6h3',
  cifras: 'M5 20v-7M12 20V4M19 20v-11',
  diario: 'M5 4h14v16H5zM8.5 9h7M8.5 12.5h7M8.5 16H13',
  ti: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4.5 20.5c.8-3.8 3.8-5.8 7.500-5.8s6.700 2 7.500 5.800',
  recargar: 'M19.5 12a7.500 7.500 0 1 1-2.200-5.300M19.500 3.500v4.500H15',
};
const icono = n => h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, h('path', { d: TRAZOS[n] }));
const fechaDe = s => new Date(s.length === 10 ? s + 'T12:00:00' : s);
const dia = s => fechaDe(s).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
const hora = s => fechaDe(s).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
const val = (v, u) => NUM.format(v) + (u ? ' ' + u : '');
const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
function hace(s) {
  const m = Math.max(0, (Date.now() - fechaDe(s)) / 6e4);
  return m < 2 ? 'ahora mismo' : m < 60 ? `hace ${Math.round(m)} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : `hace ${plural(Math.round(m / 1440), 'día', 'días')}`;
}
function falta(s) {
  const m = (fechaDe(s) - Date.now()) / 6e4;
  if (m <= 0) return null;
  return m < 60 ? `en ${Math.round(m)} min` : m < 1440 ? `en ${Math.round(m / 60)} h` : `en ${plural(Math.round(m / 1440), 'día', 'días')}`;
}
const carta = (...x) => h('section', { class: 'carta' }, x);
const ficha = (t, c) => h('span', { class: 'ficha ' + (c || '') }, t);
const fichas = (...x) => h('div', { class: 'fichas' }, x);
const nota = t => h('p', { class: 'nota' }, t);
const parrafos = t => h('div', { class: 'parrafos' }, String(t || '').split('\n').filter(Boolean).map(x => h('p', null, x)));
const fila = (cuerpo, abrir) => abrir
  ? h('button', { class: 'fila', alTocar: abrir }, h('div', null, cuerpo), h('span', { class: 'mas', 'aria-hidden': 'true' }, '›'))
  : h('div', { class: 'fila' }, h('div', null, cuerpo));
const cabecera = (t, sub) => h('header', null,
  h('div', null, h('div', { class: 'sello' }, sub), h('h1', null, t)),
  h('button', { class: 'redondo', id: 'recargar', 'aria-label': 'Actualizar', alTocar: () => cargar(true) }, icono('recargar')));

function hoja(titulo, ...cuerpo) {
  const d = h('dialog', { 'aria-label': titulo });
  d.append(h('div', { class: 'cierre' }, h('h3', null, titulo), h('button', { alTocar: () => d.close() }, 'Cerrar')),
    h('div', { class: 'cuerpo' }, cuerpo));
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
}

/* ---------- El campo: cada franja de césped es una fase ---------- */
const ESTADO = { hecho: ['f-hecho', 'Hecha', 'ok'], 'en curso': ['f-curso', 'En curso', 'ojo'], pendiente: ['f-pendiente', 'Pendiente', ''] };
function campo() {
  const n = P.fases.length, W = 352, H = 168, a = W / n, act = P.fases.findIndex(f => f.id === P.resumen.fase_actual);
  const s = h('svg', { class: 'campo', viewBox: `0 0 ${W} ${H + 22}`, role: 'img', 'aria-label': 'Fases del proyecto. Ahora: ' + (P.fases[act] ? P.fases[act].nombre : P.resumen.fase_actual) });
  P.fases.forEach((f, i) => s.append(h('rect', { x: i * a, y: 0, width: a + .5, height: H, class: 'franja ' + (ESTADO[f.estado] || ESTADO.pendiente)[0], alTocar: () => verFase(f) })));
  const L = d => h('path', { d, class: 'cal', 'pointer-events': 'none' });
  s.append(L(`M7 7H${W - 7}V${H - 7}H7Z`), L(`M${W / 2} 7V${H - 7}`), L(`M${W / 2 - 26} ${H / 2}a26 26 0 1 0 52 0a26 26 0 1 0 -52 0`),
    L(`M7 ${H / 2 - 42}h44v84h-44M7 ${H / 2 - 20}h16v40h-16`), L(`M${W - 7} ${H / 2 - 42}h-44v84h44M${W - 7} ${H / 2 - 20}h-16v40h16`));
  P.fases.forEach((f, i) => s.append(h('text', { x: (i + .5) * a, y: H + 16, class: i === act ? 'aqui' : '' }, f.id)));
  if (act >= 0) {
    const x = (act + .5) * a, y = H / 2;
    s.append(h('g', { 'pointer-events': 'none' }, h('circle', { cx: x, cy: y, r: 13, fill: '#fff', stroke: '#14201a', 'stroke-width': 1.8 }),
      h('path', { d: `M${x} ${y - 5.200}l5 3.600-1.900 5.800h-6.200l-1.900-5.800z`, fill: '#14201a' }),
      h('path', { d: `M${x} ${y - 5}V${y - 12}M${x + 5} ${y - 1.500}l6.500-2.200M${x + 3} ${y + 4.300}l4 5.500M${x - 3} ${y + 4.300}l-4 5.500M${x - 5} ${y - 1.500}l-6.500-2.200`, stroke: '#14201a', 'stroke-width': 1.5, fill: 'none' })));
  }
  return s;
}
const leyendaCampo = () => h('div', { class: 'leyenda' }, [['--cesped', 'Hecha'], ['--cesped-medio', 'En curso'], ['--cesped-claro', 'Pendiente']].map(([c, t]) => {
  const i = h('i'); i.style.background = `var(${c})`; return h('span', null, i, t);
}));
const paqDe = f => (f.paquetes || '').split(',').filter(Boolean).map(id => P.paquetes.find(p => p.id === id)).filter(Boolean);
function verFase(f) {
  const ps = paqDe(f);
  hoja(`${f.id} · ${f.nombre}`, fichas(ficha(ESTADO[f.estado][1], ESTADO[f.estado][2])),
    h('div', { class: 'parrafos' }, h('p', null, f.que_es)),
    h('h2', null, 'Para darla por hecha'), carta(h('p', null, f.criterio_go)),
    ps.length ? [h('h2', null, 'Piezas'), carta(ps.map(filaPaquete))] : null);
}
const EP = { hecho: ['Hecha', 'ok'], 'en curso': ['En curso', 'ojo'], bloqueado: ['Bloqueada', 'mal'], parado: ['Parada', 'mal'], 'en cola': ['En cola', ''], 'para enero': ['Para enero', ''] };
const fichaPaq = p => ficha(...(EP[p.estado] || [p.estado, '']));
const filaPaquete = p => fila([h('h3', null, p.nombre), h('div', { class: 'fichas' }, fichaPaq(p), p.integrado ? ficha(dia(p.integrado)) : null, ficha(p.id))], () => verPaquete(p));
function verPaquete(p) {
  hoja(p.nombre, fichas(fichaPaq(p), ficha(p.id), p.integrado && ficha('Integrada el ' + dia(p.integrado))),
    h('h2', null, 'Qué hace'), carta(h('p', null, p.que_es)),
    p.resultado ? [h('h2', null, 'Resultado'), carta(h('p', null, p.resultado))] : null,
    p.criterio ? [h('h2', null, 'Qué se le pedía'), carta(h('p', null, p.criterio))] : null);
}

/* ---------- Cifras ---------- */
const AMB = { prueba: 'Partidos nuevos', dev: 'Partidos conocidos', otro: 'Una medida suelta' };
function lectura(c) {
  const amb = ['prueba', 'dev', 'otro'].find(a => c.puntos.some(p => p.ambito === a && !p.tfg));
  const s = c.puntos.filter(p => p.ambito === amb && !p.tfg);
  const ult = s[s.length - 1], tfg = c.puntos.find(p => p.tfg);
  return { amb, ult, antes: s.length > 1 && s[0].valor !== ult.valor ? s[0] : null, tfg };
}
const llega = (c, v) => c.objetivo == null ? null : c.mejor === 'menos' ? v <= c.objetivo : v >= c.objetivo;
const topeDe = c => c.max || Math.max(c.objetivo || 0, ...c.puntos.map(p => p.valor)) || 1;
function barra(c, v, tope, ctx) {
  const pct = x => Math.min(100, x / tope * 100) + '%';
  return h('div', { class: 'barra' + (ctx ? ' ctx' : ''), 'aria-hidden': 'true' }, h('b', { ancho: pct(v) }),
    c.objetivo != null ? h('i', { izq: `calc(${pct(c.objetivo)} - 1px)` }) : null);
}
const numero = (c, v) => h('div', { class: 'numero' }, NUM.format(v), c.unidad ? h('small', null, c.unidad) : null);
function cartaCifra(c) {
  const { amb, ult, antes, tfg } = lectura(c), ok = llega(c, ult.valor);
  const previo = antes ? `Antes, ${val(antes.valor, c.unidad)}` : tfg ? `En el TFG, ${val(tfg.valor, c.unidad)}` : '';
  // La barra compara con el objetivo, no con el valor del TFG, que puede ser enorme.
  const tope = c.max || Math.max((c.objetivo || 0) * 1.6, ult.valor * 1.15);
  return h('button', { class: 'carta', alTocar: () => verCifra(c) }, h('h3', null, c.titulo),
    h('div', { class: 'cab' }, numero(c, ult.valor), h('span', { class: 'nota' }, previo)),
    barra(c, ult.valor, tope, c.objetivo == null),
    fichas(ok === null ? null : ficha(ok ? '✓ Llega al objetivo' : `Objetivo: ${c.mejor === 'menos' ? 'máximo ' : ''}${val(c.objetivo, c.unidad)}`, ok ? 'ok' : 'ojo'),
      amb !== 'otro' && ficha(AMB[amb]), ult.sin_integrar && ficha('Aún sin integrar', 'ojo')));
}
function verCifra(c) {
  const tope = topeDe(c), grupos = [['prueba', AMB.prueba, 'Nunca se han usado para ajustar nada: es la medida que cuenta.'], ['dev', AMB.dev, 'Con estos se desarrolla, así que salen mejor de lo real.'], ['otro', 'Otras medidas', '']];
  hoja(c.titulo, h('p', null, c.explica),
    fichas(c.objetivo != null && ficha(`Objetivo: ${c.mejor === 'menos' ? 'máximo ' : ''}${val(c.objetivo, c.unidad)}`), ficha(c.mejor === 'menos' ? 'Cuanto menos, mejor' : 'Cuanto más, mejor')),
    grupos.map(([a, t, n]) => {
      const ps = c.puntos.filter(p => p.ambito === a);
      return ps.length ? [h('h2', null, t), carta(n ? nota(n) : null, ps.map((p, i) => h('div', { class: 'medida' },
        h('div', { class: 'rot' }, h('span', null, `${p.tfg ? 'TFG' : dia(p.fecha)}${p.paquete && !p.tfg ? ' · ' + p.paquete : ''}${p.sin_integrar ? ' · sin integrar' : ''}`), h('b', null, val(p.valor, c.unidad))),
        barra(c, p.valor, tope, i < ps.length - 1)))), ] : null;
    }), c.objetivo != null ? h('p', { class: 'nota' }, 'La raya discontinua marca el objetivo.') : null);
}

/* ---------- Resúmenes con imagen ---------- */
async function foto(nombre) {
  if (!fotos[nombre]) {
    const { claro } = await traer('datos/' + nombre);
    fotos[nombre] = URL.createObjectURL(new Blob([claro], { type: 'image/png' }));
  }
  return fotos[nombre];
}
function imagenDia(d, entera) {
  const im = h('img', { class: 'imagen', alt: 'Resumen con gráficos del ' + dia(d.fecha) });
  const caja = h('div', { class: entera ? '' : 'recorte' }, im);
  foto(d.img).then(u => { im.src = u; }, () => caja.replaceChildren(nota('No se ha podido cargar la imagen. Prueba con conexión.')));
  return caja;
}
const verDia = d => hoja('Resumen del ' + dia(d.fecha), imagenDia(d, true));

/* ---------- Notificaciones ---------- */
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const des64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let avisosEstado = null; // 'no', 'bloqueadas', 'apagadas', 'alta' (falta dar el código) o 'activas'
async function mirarAvisos() {
  if (!('PushManager' in window) || !('Notification' in window) || !('serviceWorker' in navigator)) return 'no';
  if (Notification.permission === 'denied') return 'bloqueadas';
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!s || Notification.permission !== 'granted') return 'apagadas';
  const h256 = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s.endpoint)));
  const huella = [...h256].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
  return P.push.altas.includes(huella) ? 'activas' : 'alta';
}
async function refrescarAvisos() {
  const e = await mirarAvisos().catch(() => 'no');
  if (e !== avisosEstado) { avisosEstado = e; if (P) pintar(); }
}
function hojaCodigo(s) {
  const codigo = b64(new TextEncoder().encode(JSON.stringify({ e: s.endpoint, p: b64(s.getKey('p256dh')), a: b64(s.getKey('auth')) })));
  const boton = h('button', { class: 'boton', alTocar: async () => {
    try { await navigator.clipboard.writeText(codigo); boton.textContent = 'Copiado ✓'; } catch { boton.textContent = 'Mantén pulsado el código para copiarlo'; }
  } }, 'Copiar el código');
  hoja('Último paso', h('p', null, 'Copia este código y pégaselo a Claude en el chat de Goldan. Solo hace falta una vez.'), boton,
    h('p', { class: 'codigo' }, codigo), nota('Sirve para que tu PC sepa a qué dispositivo avisar. No abre tus datos.'));
}
async function activarAvisos() {
  try {
    if (await Notification.requestPermission() !== 'granted') return;
    const r = await navigator.serviceWorker.ready;
    const s = await r.pushManager.getSubscription() || await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: des64(P.push.publica) });
    hojaCodigo(s);
  } catch (e) {
    hoja('No se han podido activar', h('p', null, 'El dispositivo ha rechazado la petición. Prueba otra vez con conexión.'), nota(String(e.message || e)));
  } finally { refrescarAvisos(); }
}
function cartaAvisos() {
  const boton = t => h('button', { class: 'boton', alTocar: activarAvisos }, t);
  const T = {
    apagadas: ['Activa las notificaciones', 'Un resumen cada mañana y un aviso si algo falla o necesita que decidas.', boton('Activar')],
    alta: ['Falta un paso para las notificaciones', 'Claude aún no conoce este dispositivo. Pásale el código a Claude.', boton('Ver el código')],
    bloqueadas: ['Notificaciones bloqueadas', 'En el iPhone, actívalas en Ajustes, Notificaciones, Goldan. En un PC, en los permisos del sitio del navegador.'],
    activas: ['Notificaciones activas', 'Un resumen cada mañana y un aviso si algo falla o necesita que decidas.'],
    no: ['Notificaciones no disponibles', 'En el iPhone hacen falta iOS 16.4 o posterior y abrir la app desde su icono.'],
  }[avisosEstado];
  return T ? carta(h('h3', null, T[0]), nota(T[1]), T[2]) : null;
}

/* ---------- Vistas ---------- */
const urgentes = () => P.pendientes.filter(p => p.cuando === 'ahora');
const verPendiente = p => hoja('Te toca a ti', fichas(ficha(p.cuando === 'ahora' ? 'Ahora' : p.cuando, p.cuando === 'ahora' ? 'ojo' : ''), p.horas ? ficha(duracion(p.horas)) : null, p.codigo ? ficha(p.codigo) : null),
  h('h2', null, 'Qué hacer'), carta(h('p', null, p.que)), h('h2', null, 'Por qué'), carta(h('p', null, p.por_que)));
const duracion = x => x < 1 ? `${Math.round(x * 60)} min` : `${NUM.format(x)} h`;
const recorta = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/[\s,;:.(]+\S*$/, '') + '…';
// Para títulos: la primera frase, hasta el punto o los dos puntos.
const corta = (t, n) => recorta(String(t).split(/(?<=[.:]) /)[0].replace(/[.:]$/, ''), n);
const filaPend = p => fila([h('h3', null, corta(p.que, 130)), p.horas ? nota(duracion(p.horas)) : null], () => verPendiente(p));
const verTanda = t => hoja('Sesión del ' + dia(t.inicio), fichas(ficha(`${hora(t.inicio)}${t.fin && t.fin !== t.inicio ? '–' + hora(t.fin) : ''}`), ficha(t.estado, t.estado === 'terminada' ? 'ok' : '')),
  t.hecho ? [h('h2', null, 'Qué se hizo'), carta(h('p', null, t.hecho))] : null,
  t.plan ? [h('h2', null, 'Qué se quería hacer'), carta(h('p', null, t.plan))] : null);

const VISTAS = {
  hoy() {
    const r = P.resumen, u = urgentes(), t = P.tandas.find(x => x.hecho && x.estado !== 'sin trabajo'), prox = falta(r.proxima_cuando), d = P.dias[0];
    const f = P.fases.find(x => x.id === r.fase_actual), lib = P.cifras.filter(c => P.destacadas.includes(c.clave));
    return [cabecera('Goldan', new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })),
      ['apagadas', 'alta'].includes(avisosEstado) ? h('div', { class: 'hueco' }, cartaAvisos()) : null,
      campo(), h('p', { class: 'frase' }, r.frase), f ? nota(`Fase actual: ${f.nombre}.`) : null,
      u.length ? [h('h2', null, 'Te toca a ti'), carta(u.map(filaPend))] : null,
      h('h2', null, 'Próxima sesión'), carta(h('h3', null, prox ? `${dia(r.proxima_cuando)} a las ${hora(r.proxima_cuando)} (${prox})` : 'Ya debería haber empezado'), nota(r.proxima_plan)),
      d ? [h('h2', null, `Resumen del ${dia(d.fecha)}`), h('button', { class: 'carta', alTocar: () => verDia(d), 'aria-label': 'Ver el resumen entero' }, imagenDia(d), h('p', { class: 'nota' }, 'Toca para verlo entero'))] : null,
      t ? [h('h2', null, 'Lo último que se hizo'), h('button', { class: 'carta', alTocar: () => verTanda(t) }, h('p', null, t.hecho), nota(`${dia(t.inicio)}, ${hora(t.inicio)}–${hora(t.fin)}`))] : null,
      h('h2', null, 'Cómo de bien va'), lib.map(cartaCifra),
      h('h2', null, 'Cupo de la semana'), carta(h('div', { class: 'cab' }, numero({ unidad: '%' }, r.uso_semanal), h('span', { class: 'nota' }, `Tope de hoy, ${r.objetivo_semanal} %`)), barra({ objetivo: r.objetivo_semanal }, r.uso_semanal, 100)),
    ];
  },
  avance() {
    const hechos = P.paquetes.filter(p => p.integrado), curso = P.paquetes.filter(p => p.estado !== 'hecho');
    return [cabecera('Avance', `${hechos.length} de ${P.paquetes.length} piezas hechas`), campo(), leyendaCampo(),
      h('h2', null, 'Fases'), carta(P.fases.map(f => {
        const ps = paqDe(f), k = ps.filter(p => p.estado === 'hecho').length;
        return fila([h('h3', null, f.nombre), fichas(ficha(ESTADO[f.estado][1], ESTADO[f.estado][2]), ficha(f.id), ps.length ? ficha(`${k} de ${plural(ps.length, 'pieza', 'piezas')}`) : null)], () => verFase(f));
      })),
      curso.length ? [h('h2', null, 'En marcha'), carta(curso.map(filaPaquete))] : null,
      h('h2', null, 'Piezas terminadas por semana'), carta(porSemana(hechos)),
      h('h2', null, 'Ya terminadas'), carta(hechos.sort((a, b) => b.integrado.localeCompare(a.integrado)).map(filaPaquete))];
  },
  cifras() {
    const gs = ['Todo', ...new Set(P.cifras.map(c => c.grupo))];
    if (!gs.includes(filtro)) filtro = 'Todo';
    return [cabecera('Cifras', 'Lo medido, contra lo que se pide'),
      h('div', { class: 'filtros' }, gs.map(g => h('button', { 'aria-pressed': String(g === filtro), alTocar: () => { filtro = g; pintar(); } }, g))),
      P.cifras.filter(c => filtro === 'Todo' || c.grupo === filtro).map(cartaCifra),
      filtro === 'Todo' && P.otras.length ? h('button', { class: 'carta', alTocar: () => hoja('Más medidas', carta(P.otras.map(o => fila([h('div', { class: 'rot cab' }, h('span', null, o.titulo), h('b', null, val(o.valor, o.unidad === '%' ? '%' : ''))), nota(`${AMB[o.ambito]} · ${dia(o.fecha)}`)])))) }, h('h3', null, `Más medidas (${P.otras.length})`), nota('Detalles técnicos, por si un día los buscas.')) : null];
  },
  diario() {
    const dias = {};
    P.tandas.forEach(t => (dias[t.inicio.slice(0, 10)] ||= { t: [] }).t.push(t));
    P.dias.forEach(d => (dias[d.fecha] ||= { t: [] }).img = d);
    return [cabecera('Diario', 'Qué se ha hecho cada día'), Object.keys(dias).sort().reverse().map(k => {
      const d = fechaDe(k), x = dias[k];
      return h('div', { class: 'dia' }, h('div', { class: 'fecha' }, h('b', null, String(d.getDate())), h('span', null, d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', ''))),
        h('div', null, x.img ? h('button', { class: 'carta', alTocar: () => verDia(x.img), 'aria-label': 'Ver el resumen con gráficos' }, imagenDia(x.img)) : null,
          x.t.map(t => h('button', { class: 'carta', alTocar: () => verTanda(t) }, h('p', null, recorta(t.hecho || t.plan || '', 190)), nota(`${hora(t.inicio)}${t.estado !== 'terminada' ? ' · ' + t.estado : ''}`)))));
    })];
  },
  ti() {
    const orden = ['ahora', 'antes de subir a Roboflow', 'cuando puedas', 'enero', 'opcional', 'más adelante'];
    const gs = [...new Set([...orden, ...P.pendientes.map(p => p.cuando)])], G = { critico: ['Crítico', 'mal', 0], alto: ['Alto', 'ojo', 1], medio: ['Medio', '', 2] };
    const h1 = P.pendientes.filter(p => p.cuando === 'enero').reduce((s, p) => s + (p.horas || 0), 0), rep = P.repasos.find(r => r.estado === 'pendiente');
    return [cabecera('Para ti', 'Lo que depende de ti'),
      rep ? carta(h('h3', null, 'Repaso de la semana'), nota('Unos 15 minutos, sin leer código. Cuando lo hagas, dímelo en el chat y queda registrado.'), h('ol', { class: 'parrafos lista' }, [1, 2, 3].map(i => rep['mirar' + i]).filter(Boolean).map(x => h('li', null, x))),
        h('button', { class: 'fila', alTocar: () => hoja('La semana', h('h2', null, 'Lo que entró'), carta(parrafos(rep.integrados)), h('h2', null, 'Lo que se decidió'), carta(parrafos(rep.decisiones))) }, h('div', null, h('h3', null, 'Ver lo que entró y se decidió')), h('span', { class: 'mas' }, '›'))) : null,
      gs.map(g => { const ps = P.pendientes.filter(p => p.cuando === g); return ps.length ? [h('h2', null, g[0].toUpperCase() + g.slice(1) + (g === 'enero' && h1 ? ` (${duracion(h1)})` : '')), carta(ps.map(filaPend))] : null; }),
      h('h2', null, 'Riesgos abiertos'), carta(P.criticos.sort((a, b) => G[a.gravedad][2] - G[b.gravedad][2]).map(c => fila([h('h3', null, c.titulo), fichas(ficha(...G[c.gravedad]), ficha(c.estado === 'vigilando' ? 'Vigilado' : 'Abierto'), ficha(c.quien === 'los dos' ? 'Los dos' : c.quien))],
        () => hoja(c.titulo, h('h2', null, 'Qué pasa'), carta(h('p', null, c.que_pasa)), h('h2', null, 'Qué hace falta'), carta(h('p', null, c.que_hace_falta)))))),
      nota(`${plural(P.criticos_resueltos, 'riesgo resuelto', 'riesgos resueltos')}.`),
      h('h2', null, 'Notificaciones'), cartaAvisos()];
  },
};
function porSemana(ps) {
  const lunes = s => { const d = fechaDe(s); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
  const dias = ps.map(p => lunes(p.integrado)).sort((a, b) => a - b), sem = [], fin = lunes(P.generado.slice(0, 10));
  for (const d = new Date(dias[0]); d <= fin; d.setDate(d.getDate() + 7)) sem.push(new Date(d));
  const S = sem.slice(-10), n = S.map(s => dias.filter(d => d.toDateString() === s.toDateString()).length), mx = Math.max(...n, 1), W = 320, H = 120, a = W / S.length, b = Math.min(22, a - 8);
  return h('svg', { class: 'columnas', viewBox: `0 0 ${W} ${H + 34}`, role: 'img', 'aria-label': 'Piezas terminadas por semana: ' + S.map((s, i) => `semana del ${dia(s.toISOString())}, ${n[i]}`).join('; ') },
    h('line', { x1: 0, x2: W, y1: H + 16, y2: H + 16 }), S.map((s, i) => {
      const x = i * a + (a - b) / 2, al = n[i] / mx * (H - 4), y = H + 16 - al;
      return [n[i] ? h('path', { d: `M${x} ${H + 16}V${y + 4}q0-4 4-4h${b - 8}q4 0 4 4V${H + 16}z` }) : null, h('text', { class: 'v', x: x + b / 2, y: y - 5 }, String(n[i])),
        (S.length < 6 || (S.length - 1 - i) % 2 === 0) ? h('text', { x: x + b / 2, y: H + 31 }, dia(s.toISOString())) : null];
    }));
}

const TABS = [['hoy', 'Hoy'], ['avance', 'Avance'], ['cifras', 'Cifras'], ['diario', 'Diario'], ['ti', 'Para ti']];
function pintar(arriba) {
  const avisos = [], edad = (Date.now() - fechaDe(P.generado)) / 36e5;
  if (guardado) avisos.push(h('div', { class: 'aviso', role: 'status' }, `Sin conexión. Ves lo guardado ${hace(P.generado)}.`));
  else if (edad > 30) avisos.push(h('div', { class: 'aviso', role: 'status' }, `El PC no envía datos desde ${hace(P.generado)}. Mira si está encendido.`));
  const v = VISTAS[vista]().flat(9).filter(Boolean);
  $('#vista').replaceChildren(v[0], ...avisos, ...v.slice(1), h('p', { class: 'nota pie' }, `Datos de ${hace(P.generado)}. Se renuevan al acabar cada sesión y a las 08:20.`));
  const b = $('#barra'), n = urgentes().length;
  b.hidden = false;
  b.replaceChildren(...TABS.map(([id, t]) => h('button', { 'aria-current': id === vista ? 'page' : null, 'aria-label': id === 'ti' && n ? `${t}, ${n} para ahora` : t, alTocar: () => { vista = id; pintar(true); } }, icono(id), t, id === 'ti' && n ? h('span', { class: 'punto' }, String(n)) : null)));
  if (arriba) scrollTo(0, 0);
}

/* ---------- Datos y clave ---------- */
const normal = c => c.toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '');
const llaves = {};
async function llave(codigo, sal) {
  const id = codigo + sal.join();
  if (!llaves[id]) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(codigo), 'PBKDF2', false, ['deriveKey']);
    llaves[id] = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITER }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  return llaves[id];
}
async function traer(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('red');
  const b = new Uint8Array(await r.arrayBuffer()), magia = b.slice(0, 3);
  if (new TextDecoder().decode(magia) !== 'GA1') throw new Error('formato');
  const k = await llave(clave, b.slice(3, 19));
  try {
    return { claro: await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(19, 31), additionalData: magia }, k, b.slice(31)), guardado: r.headers.has('x-guardado') };
  } catch { throw new Error('clave'); }
}
let cargando = false;
async function cargar(aMano) {
  if (cargando) return;
  cargando = true;
  const boton = $('#recargar');
  if (boton) boton.classList.add('girando');
  try {
    const x = await traer('datos/panel.bin');
    const nuevo = JSON.parse(await new Response(new Blob([x.claro]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    const igual = P && P.generado === nuevo.generado && guardado === x.guardado;
    P = nuevo; guardado = x.guardado;
    if (!igual || aMano) pintar();
    refrescarAvisos();
  } catch (e) {
    if (e.message === 'clave') { localStorage.removeItem('codigo'); P = null; entrada('Ese código no abre los datos. Revísalo.'); }
    else if (!P) entrada(e.message === 'red' || e instanceof TypeError ? 'No hay conexión. Inténtalo otra vez.' : 'Los datos han llegado mal. Inténtalo más tarde.');
    else { guardado = true; pintar(); }
  } finally {
    cargando = false;
    const b = $('#recargar');
    if (b) b.classList.remove('girando');
  }
}
function entrada(error) {
  $('#barra').hidden = true;
  const campoClave = h('input', { id: 'codigo', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX', 'aria-describedby': 'error', value: clave || null });
  const err = h('p', { class: 'error', id: 'error', role: 'alert' }, error || '');
  const abrir = async () => {
    const c = normal(campoClave.value);
    if (c.length !== 20) { err.textContent = `El código tiene 20 letras y números. Has puesto ${c.length}.`; return; }
    clave = c; err.textContent = 'Abriendo…';
    await cargar();
    if (P) localStorage.setItem('codigo', c);
  };
  campoClave.addEventListener('keydown', e => { if (e.key === 'Enter') abrir(); });
  $('#vista').replaceChildren(h('div', { class: 'entrada' }, h('img', { src: 'icono-180.png', alt: '' }), h('h1', null, 'Goldan'),
    h('label', { for: 'codigo' }, 'Escribe tu código. Solo hace falta la primera vez.'), campoClave, err, h('button', { alTocar: abrir }, 'Abrir')));
}

// En el iPhone, la app instalada no comparte nada con Safari: el código se pone ya dentro de la app.
function instalar() {
  $('#vista').replaceChildren(h('div', { class: 'entrada' }, h('img', { src: 'icono-180.png', alt: '' }), h('h1', null, 'Ponla en tu pantalla de inicio'),
    h('ol', { class: 'lista' }, h('li', null, 'Toca Compartir, el cuadrado con la flecha hacia arriba. Si no lo ves, está en el botón de los tres puntos.'), h('li', null, 'Elige «Añadir a pantalla de inicio» y toca Añadir.'), h('li', null, 'Cierra Safari y abre Goldan desde su icono.')),
    h('button', { class: 'enlace', alTocar: () => entrada() }, 'Abrirla aquí, sin instalar')));
}
function irA(v) { if (VISTAS[v]) { vista = v; if (P) { cargar(); pintar(true); } } }
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('message', e => irA(e.data.vista));
}
if (location.hash) { irA(location.hash.slice(1)); history.replaceState(null, '', './'); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && P) cargar(); });
clave = localStorage.getItem('codigo');
if (clave) cargar(); else if (/iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone) instalar(); else entrada();
