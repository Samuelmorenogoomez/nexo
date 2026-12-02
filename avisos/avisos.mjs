// Avisos de Nexo al móvil (web push). Lo ejecuta GitHub Actions cada 15 minutos y decide qué toca:
// resumen de la mañana, tareas con hora, gastos grandes del banco, presupuesto, permiso del banco,
// resumen del domingo y hábitos sin marcar. Los registros de Actions son PÚBLICOS: aquí solo se
// imprimen recuentos, nunca títulos, importes ni nombres.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../parser.js');
const FZ = require('../finanzas.js');

const { GIST_ID, GIST_TOKEN, VAPID_PRIVATE } = process.env;
const PRUEBA = process.env.PRUEBA === 'true';
const APP = 'https://samuelmorenogoomez.github.io/nexo/';
const VAPID_PUBLIC = 'BOtxrIj-GI9PSVZ5vFKF_1iCIj28S3SEzqMmCNw3nCHgUpXVGGBJ5UIZV2z3sr4OKLXPPD92NS11YeztqASrXn8';
for (const [k, v] of Object.entries({ GIST_ID, GIST_TOKEN, VAPID_PRIVATE })) if (!v) { console.log('Falta el secreto ' + k); process.exit(1); }

const webpush = (await import('web-push')).default;
webpush.setVapidDetails(APP, VAPID_PUBLIC, VAPID_PRIVATE);

// ---- gist ----
async function gh(ruta, opciones = {}) {
  const r = await fetch('https://api.github.com' + ruta, { ...opciones, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + GIST_TOKEN, ...(opciones.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  return r.json();
}
const gist = await gh('/gists/' + GIST_ID);
async function archivo(nombre) {
  const f = gist.files?.[nombre];
  if (!f) return null;
  try { return JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content); } catch { return null; }
}
const db = (await archivo('nexo.json')) || {};
const banco = (await archivo('banco.json')) || { cuentas: [], movs: [] };
const agenda = (await archivo('agenda.json')) || { ev: [] };
const est = (await archivo('avisos-estado.json')) || { enviados: {} };
const antesEstado = JSON.stringify(est);

// ---- hora de España ----
const partes = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date()).map(p => [p.type, p.value]));
const hoy = `${partes.year}-${partes.month}-${partes.day}`;
const min = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
const ahora = min(`${partes.hour}:${partes.minute}`);
const sumaD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const lunes = sumaD(hoy, -(({ Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 })[partes.weekday]));
const eur = n => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);

// ---- envío ----
const subs = Object.values(db.push || {}).filter(x => x?.sub && !x.off).map(x => x.sub);
const cuenta = { enviados: 0, fallos: 0 };
for (const [k, f] of Object.entries(est.enviados)) if (f < sumaD(hoy, -45)) delete est.enviados[k];
const ya = k => !!est.enviados[k];
const marca = k => { est.enviados[k] = hoy; };
async function avisa(title, body, tag) {
  for (const s of subs) {
    try { await webpush.sendNotification(s, JSON.stringify({ title, body, tag, url: APP }), { TTL: 6 * 3600 }); cuenta.enviados++; }
    catch { cuenta.fallos++; }
  }
}
const cfg = { resumen: true, tareas: true, gastos: true, alertas: true, semana: true, habitos: true, banco: true, hora: '08:00', umbral: 100, ...(db.ajustes?.avisos || {}) };

// gasto real entre dos fechas: lo apuntado en Nexo más lo del banco que aún no se ha importado
function gastado(a, b) {
  const gastos = db.gastos || [], ids = new Set(gastos.map(g => g.id)), ebs = new Set(gastos.map(g => g.eb).filter(Boolean)), borr = db.borrados || {};
  const nexo = gastos.filter(g => !g.ingreso && (!g.previsto || g.fecha <= hoy) && g.fecha >= a && g.fecha <= b).reduce((s, g) => s + g.importe, 0);
  const sinImportar = (banco.movs || []).filter(m => m.imp < 0 && !m.propio && m.f >= a && m.f <= b && !ids.has(m.id) && !ebs.has(m.id) && !borr[m.id]).reduce((s, m) => s + -m.imp, 0);
  return nexo + sinImportar;
}
const regs = new Set((db.registros || []).map(r => r.hab + '|' + r.fecha));
const racha = hab => { let f = hoy, n = 0; if (!regs.has(hab + '|' + f)) f = sumaD(f, -1); while (regs.has(hab + '|' + f)) { n++; f = sumaD(f, -1); } return n; };

const diaSem = f => { const d = new Date(f + 'T12:00:00Z').getUTCDay(); return d === 0 ? 7 : d; };
const tocaRut = (r, f) => f >= (r.desde || '0') && (r.dias || []).includes(diaSem(f)) && (!r.cada || Math.round((new Date(f + 'T12:00:00Z') - new Date(r.desde + 'T12:00:00Z')) / 864e5) % r.cada === 0);

if (PRUEBA) await avisa('Nexo', 'Los avisos funcionan. Así te llegará el resumen de la mañana y lo demás.', 'prueba');

// 1. resumen de la mañana
if (cfg.resumen && ahora >= min(cfg.hora) && ahora < min(cfg.hora) + 180 && !ya('res|' + hoy)) {
  marca('res|' + hoy);
  const evs = [
    ...(agenda.ev || []).filter(e => e.f <= hoy && (e.ff || e.f) >= hoy),
    ...(db.eventos || []).filter(e => e.fecha === hoy).map(e => ({ h: e.hora, t: e.titulo })),
  ].sort((a, b) => (a.h || '').localeCompare(b.h || ''));
  const pend = (db.tareas || []).filter(t => !t.hecha);
  const deHoy = pend.filter(t => t.fecha === hoy), atrasadas = pend.filter(t => t.fecha && t.fecha < hoy);
  const lineas = [];
  lineas.push(evs.length ? 'Agenda: ' + evs.slice(0, 4).map(e => (e.h ? e.h + ' ' : '') + e.t).join(' · ') + (evs.length > 4 ? ` y ${evs.length - 4} más` : '') : 'Agenda libre hoy.');
  if (deHoy.length || atrasadas.length) lineas.push(`Tareas: ${deHoy.length} para hoy${atrasadas.length ? `, ${atrasadas.length} atrasada${atrasadas.length > 1 ? 's' : ''}` : ''}.`);
  const cumHoy = (db.cumples || []).filter(c => c.fecha === hoy.slice(5));
  if (cumHoy.length) lineas.push('🎂 Hoy es el cumpleaños de ' + cumHoy.map(c => c.nombre).join(' y ') + '.');
  const cuiHoy = (db.fichas || []).flatMap(f => (f.cuidados || []).filter(c => c.proxima === hoy).map(c => c.nombre + ' (' + f.nombre + ')'));
  if (cuiHoy.length) lineas.push('Toca hoy: ' + cuiHoy.join(', ') + '.');
  const rutHoy = (db.rutinas || []).filter(r => tocaRut(r, hoy));
  if (rutHoy.length) lineas.push('Hoy toca: ' + rutHoy.map(r => r.titulo + ((r.horas || []).length ? ' (' + r.horas.join(', ') + ')' : '')).join(', ') + '.');
  const pagos = (db.gastos || []).filter(g => g.previsto && !g.ingreso && g.fecha === hoy);
  if (pagos.length) lineas.push('Pagos previstos hoy: ' + pagos.map(g => `${g.concepto} (${eur(g.importe)})`).join(', ') + '.');
  const ayer = gastado(sumaD(hoy, -1), sumaD(hoy, -1));
  if (ayer > 0) lineas.push(`Ayer gastaste ${eur(ayer)}.`);
  const u = db.ajustes?.ubic;
  if (u) {
    try {
      const d = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${u.lat}&longitude=${u.lon}&hourly=precipitation_probability&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1`)).json();
      const lluvia = d.hourly.time.map((t, i) => ({ h: +t.slice(11, 13), p: d.hourly.precipitation_probability[i] })).filter(x => x.h >= 7 && x.h <= 22 && x.p >= 50);
      lineas.push(`Tiempo: ${Math.round(d.daily.temperature_2m_max[0])}° / ${Math.round(d.daily.temperature_2m_min[0])}°` + (lluvia.length ? `, lluvia desde las ${String(lluvia[0].h).padStart(2, '0')}:00. Coge paraguas.` : ', sin lluvia.'));
    } catch {}
  }
  await avisa(`Buenos días${db.ajustes?.nombre ? ', ' + db.ajustes.nombre : ''}`, lineas.join('\n'), 'resumen');
}

// 2. tareas con hora y eventos que solo están en Nexo
if (cfg.tareas) {
  for (const t of (db.tareas || []).filter(t => !t.hecha && t.fecha === hoy && t.hora)) {
    const k = `tar|${t.id}|${t.fecha}|${t.hora}`;
    if (!ya(k) && ahora >= min(t.hora) && ahora < min(t.hora) + 45) { marca(k); await avisa(t.titulo, `Tarea para ahora (${t.hora})`, 'tarea-' + t.id); }
  }
  for (const e of (db.eventos || []).filter(e => e.fecha === hoy && e.hora)) {
    const k = `ev|${e.id}|${e.fecha}|${e.hora}`;
    if (!ya(k) && ahora >= min(e.hora) - 20 && ahora < min(e.hora) + 10) { marca(k); await avisa(e.titulo, `A las ${e.hora}`, 'evento-' + e.id); }
  }
}

// 2b. recordatorios repetidos («todos los días a las 10, 15 y 22», «un día sí y otro no»)
if (cfg.tareas) {
  const hechas = new Set((db.rutHechas || []).map(x => x.id));
  for (const r of (db.rutinas || []).filter(r => tocaRut(r, hoy))) for (const hora of r.horas || []) {
    const k = `rut|${r.id}|${hoy}|${hora}`;
    if (!ya(k) && !hechas.has(`${r.id}@${hora}|${hoy}`) && ahora >= min(hora) && ahora < min(hora) + 45) { marca(k); await avisa(r.titulo, `Recordatorio de las ${hora}`, 'rut-' + r.id); }
  }
}

// 2b2. temporizadores y alarmas que terminaron con Nexo cerrado (GitHub mira cada 15 minutos: puede llegar con retraso)
for (const t of db.timers || []) {
  if (t.hecho || t.cancelado || t.fin > Date.now() || Date.now() - t.fin > 40 * 60e3 || ya('tmr|' + t.id)) continue;
  marca('tmr|' + t.id);
  await avisa('⏰ ' + (t.etiqueta || (t.tipo === 'alarma' ? 'Alarma' : 'Temporizador')), t.tipo === 'alarma' ? 'Es la hora.' : '¡Se acabó el tiempo!', 'timer-' + t.id);
}

// 2c. cuidados de las fichas (vacunas, ITV, seguros…) y cumpleaños: unos días antes y el mismo día (de 9:00 a 22:00)
const dias = (a, b) => Math.round((new Date(b + 'T12:00:00Z') - new Date(a + 'T12:00:00Z')) / 864e5);
const fCorta = f => new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(f + 'T12:00:00Z')).replace(/\./g, '');
if (cfg.tareas && ahora >= 9 * 60 && ahora < 22 * 60) {
  for (const f of db.fichas || []) for (const c of f.cuidados || []) {
    if (!c.proxima) continue;
    const d = dias(hoy, c.proxima), antes = c.avisar ?? 7;
    if (d === antes && antes > 0 && !ya(`cuiP|${c.id}|${c.proxima}`)) { marca(`cuiP|${c.id}|${c.proxima}`); await avisa(`${c.nombre} · ${f.nombre}`, `Dentro de ${d} día${d === 1 ? '' : 's'} (${fCorta(c.proxima)}).`, 'cui-' + c.id); }
    if (d === 0 && !ya(`cuiH|${c.id}|${c.proxima}`)) { marca(`cuiH|${c.id}|${c.proxima}`); await avisa(`Hoy toca: ${c.nombre}`, f.nombre, 'cui-' + c.id); }
  }
  for (const c of db.cumples || []) {
    if (!c.fecha) continue;
    let f = hoy.slice(0, 4) + '-' + c.fecha; if (f < hoy) f = (+hoy.slice(0, 4) + 1) + '-' + c.fecha;
    const d = dias(hoy, f), anos = c.anio ? +f.slice(0, 4) - c.anio : null;
    if (d === 7 && !ya(`cum7|${c.id}|${f}`)) { marca(`cum7|${c.id}|${f}`); await avisa(`🎂 ${c.nombre}: cumpleaños en una semana`, `El ${fCorta(f)}${anos ? ', cumple ' + anos : ''}.${(c.ideas || []).length ? ' Ideas: ' + c.ideas.join(', ') + '.' : ''}`, 'cum-' + c.id); }
    if (d === 0 && !ya(`cum0|${c.id}|${f}`)) { marca(`cum0|${c.id}|${f}`); await avisa(`🎂 Hoy es el cumpleaños de ${c.nombre}`, anos ? `Cumple ${anos}.` : '¡No olvides felicitarle!', 'cum-' + c.id); }
  }
}

// 2d. lista de la compra compartida: aplica lo que haya cambiado la otra persona y la vuelve a publicar para que no caduque
if (db.ajustes?.compraTopic) {
  try {
    const T = 'https://ntfy.sh/' + db.ajustes.compraTopic;
    const msgs = (await (await fetch(T + '/json?poll=1&since=all')).text()).trim().split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(m => m.event === 'message');
    const vistos = new Set(est.compraVistos || []); let cambio = false;
    db.compra ||= []; db.borrados ||= {};
    for (const m of msgs) {
      if (vistos.has(m.id)) continue; vistos.add(m.id);
      let o; try { o = JSON.parse(m.message); } catch { continue; }
      if (o.k !== 'op') continue;
      const it = db.compra.find(c => c.id === o.id);
      if (o.op === 'add' && !it && !db.borrados[o.id]) { db.compra.push({ id: o.id, texto: String(o.texto).slice(0, 80), hecha: false, t: Date.now() }); cambio = true; }
      else if ((o.op === 'tick' || o.op === 'untick') && it) { it.hecha = o.op === 'tick'; it.t = Date.now(); cambio = true; }
      else if (o.op === 'del' && it) { db.compra = db.compra.filter(c => c !== it); db.borrados[it.id] = Date.now(); cambio = true; }
    }
    est.compraVistos = [...vistos].slice(-500);
    if (cambio) await gh('/gists/' + GIST_ID, { method: 'PATCH', body: JSON.stringify({ files: { 'nexo.json': { content: JSON.stringify(db) } } }) });
    if (cambio || Date.now() - (est.compraSnapT || 0) > 5 * 3600e3) {
      await fetch(T, { method: 'POST', body: JSON.stringify({ k: 'snap', items: db.compra.map(c => ({ id: c.id, texto: c.texto, hecha: !!c.hecha })), t: Date.now() }) });
      est.compraSnapT = Date.now();
    }
  } catch {}
}

// 3. gastos grandes y presupuesto
if (cfg.gastos) {
  const primeraVez = !est.iniciado;
  for (const m of (banco.movs || []).filter(m => m.imp <= -cfg.umbral && !m.propio && m.f >= sumaD(hoy, -3))) {
    const k = 'gg|' + m.id;
    if (ya(k)) continue;
    marca(k);
    if (!primeraVez) await avisa(`Gasto de ${eur(-m.imp)}`, P.limpiaBanco(m.txt), 'gasto-' + m.id);
  }
  const pr = +db.ajustes?.presupuesto || 0;
  if (pr) {
    const mes = hoy.slice(0, 7), g = gastado(mes + '-01', hoy);
    if (g >= pr && !ya('p100|' + mes)) { marca('p100|' + mes); marca('p80|' + mes); await avisa('Presupuesto superado', `Llevas ${eur(g)} este mes de ${eur(pr)}.`, 'presupuesto'); }
    else if (g >= pr * 0.8 && !ya('p80|' + mes)) { marca('p80|' + mes); await avisa('Presupuesto al 80 %', `Llevas ${eur(g)} de ${eur(pr)}. Te quedan ${eur(pr - g)} hasta fin de mes.`, 'presupuesto'); }
  }
}
est.iniciado = true;

// 3b. alertas: subidas de precio, cobros duplicados, comisiones y fijos que no llegan (de 8:00 a 22:30)
if (cfg.alertas && ahora >= 8 * 60 && ahora <= 22 * 60 + 30) {
  const base = (db.gastos || []).filter(g => !g.previsto || g.fecha <= hoy);
  const ids = new Set(base.map(g => g.id)), ebs = new Set(base.map(g => g.eb).filter(Boolean)), borr = db.borrados || {};
  const internos = FZ.traspasosInternos(banco.movs || []);
  // lo del banco que la app aún no ha importado (si no la has abierto desde la última lectura)
  const nuevos = (banco.movs || []).filter(m => m.imp < 0 && !m.propio && !internos.has(m.id) && !FZ.noCuenta(m) && !ids.has(m.id) && !ebs.has(m.id) && !borr[m.id])
    .map(m => { const c = FZ.conceptoBanco(m, banco.cuentas); return { id: m.id, importe: -m.imp, concepto: c, categoria: P.categoria(P.sinTildes((c + ' ' + m.txt).toLowerCase())), fecha: m.f, txt: m.txt }; });
  const gastos = [...base, ...nuevos];
  const marcas = Object.fromEntries((db.fijos || []).map(f => [f.key, f.estado]));
  const primeraVez = !est.alertasIniciadas;
  for (const a of FZ.alertasGastos(gastos, FZ.detectaFijos(gastos, marcas, hoy), hoy)) {
    if (ya('al|' + a.id)) continue;
    marca('al|' + a.id);
    if (!primeraVez) await avisa(a.titulo, a.texto, 'alerta-' + a.tipo);
  }
  est.alertasIniciadas = true;
}

// 4. permiso del banco a punto de caducar
if (cfg.banco) {
  for (const c of banco.cuentas || []) {
    if (!c.valido_hasta) continue;
    const dias = Math.floor((new Date(c.valido_hasta) - Date.now()) / 864e5);
    for (const [lim, k] of [[3, 'eb3'], [14, 'eb14']]) {
      if (dias <= lim && !ya(`${k}|${c.banco}|${c.valido_hasta}`)) {
        marca(`eb14|${c.banco}|${c.valido_hasta}`); if (lim === 3) marca(`eb3|${c.banco}|${c.valido_hasta}`);
        await avisa(`Renueva el permiso de ${c.banco || 'tu banco'}`, dias < 0 ? 'Ha caducado: ejecuta node banco/conectar.mjs en el PC.' : `Caduca en ${dias} días: ejecuta node banco/conectar.mjs en el PC.`, 'banco');
        break;
      }
    }
  }
}

// 5. resumen de la semana (domingo a las 20:00)
if (cfg.semana && partes.weekday === 'Sun' && ahora >= 20 * 60 && ahora < 23 * 60 && !ya('sem|' + hoy)) {
  marca('sem|' + hoy);
  const esta = gastado(lunes, hoy), pasada = gastado(sumaD(lunes, -7), sumaD(lunes, -1));
  const hechas = (db.tareas || []).filter(t => t.hecha && (t.hechaEn || 0) >= new Date(lunes + 'T00:00:00').getTime()).length;
  const marcas = (db.registros || []).filter(r => r.fecha >= lunes && r.fecha <= hoy).length;
  const dif = pasada ? Math.round((esta - pasada) / pasada * 100) : null;
  const lineas = [`Gastado: ${eur(esta)}${dif != null ? ` (${dif >= 0 ? '+' : ''}${dif} % que la anterior)` : ''}.`, `Tareas tachadas: ${hechas}.`];
  if ((db.habitos || []).length) lineas.push(`Hábitos marcados: ${marcas}. ` + db.habitos.map(h => `${h.nombre} ${racha(h.id)} 🔥`).join(' · '));
  await avisa('Tu semana', lineas.join('\n'), 'semana');
}

// 6. hábitos sin marcar (a las 21:00)
if (cfg.habitos && (db.habitos || []).length && ahora >= 21 * 60 && ahora < 23 * 60 && !ya('hab|' + hoy)) {
  marca('hab|' + hoy);
  const faltan = db.habitos.filter(h => !regs.has(h.id + '|' + hoy));
  if (faltan.length) await avisa('Hábitos de hoy', 'Te falta: ' + faltan.map(h => h.nombre + (racha(h.id) ? ` (racha ${racha(h.id)})` : '')).join(', '), 'habitos');
}

// 7. copia de seguridad semanal (domingo), se guardan las 6 últimas
if (partes.weekday === 'Sun' && !ya('copia|' + hoy) && db.v) {
  marca('copia|' + hoy);
  const viejas = Object.keys(gist.files || {}).filter(k => /^copia-\d{4}-\d\d-\d\d\.json$/.test(k)).sort().reverse().slice(5);
  const files = { ['copia-' + hoy + '.json']: { content: JSON.stringify(db) } };
  for (const k of viejas) files[k] = null;
  try { await gh('/gists/' + GIST_ID, { method: 'PATCH', body: JSON.stringify({ files }) }); console.log('Copia guardada: copia-' + hoy + '.json'); } catch (e) { console.log('Copia: ' + e.message); }
}

if (JSON.stringify(est) !== antesEstado) await gh('/gists/' + GIST_ID, { method: 'PATCH', body: JSON.stringify({ files: { 'avisos-estado.json': { content: JSON.stringify(est) } } }) });
console.log(`Aparatos: ${subs.length} · avisos enviados: ${cuenta.enviados} · fallos: ${cuenta.fallos}`);
