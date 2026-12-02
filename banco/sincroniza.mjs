// Lo ejecuta GitHub Actions 4 veces al día: lee saldos y movimientos (solo lectura) y los deja
// en banco.json dentro de la nota privada (gist) de Nexo. Los registros de Actions son públicos:
// aquí NUNCA se imprime un nombre, un importe ni un número de cuenta, solo recuentos.
import { createHash } from 'node:crypto';
import { cliente, uidDe } from './eb.mjs';

const { EB_APP_ID, EB_KEY, EB_SESIONES, GIST_ID, GIST_TOKEN } = process.env;
for (const [k, v] of Object.entries({ EB_APP_ID, EB_KEY, EB_SESIONES, GIST_ID, GIST_TOKEN })) if (!v) { console.log('Falta el secreto ' + k); process.exit(1); }

const eb = cliente(EB_APP_ID, EB_KEY.replace(/\\n/g, '\n'));
const DIAS_GUARDA = 100;
const hoy = new Date();
const isoDia = d => d.toISOString().slice(0, 10);
const haceDias = n => isoDia(new Date(hoy.getTime() - n * 864e5));
const normal = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
const corta = s => createHash('sha256').update(String(s)).digest('base64url').slice(0, 12);

async function gh(ruta, opciones = {}) {
  const r = await fetch('https://api.github.com' + ruta, { ...opciones, headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + GIST_TOKEN, ...(opciones.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  return r.json();
}

const gist = await gh('/gists/' + GIST_ID);
let previo = { cuentas: [], movs: [] };
const f = gist.files?.['banco.json'];
if (f) { try { previo = JSON.parse(f.truncated ? await (await fetch(f.raw_url)).text() : f.content); } catch {} }

const cuentas = [], movs = new Map((previo.movs || []).filter(m => m.f >= haceDias(DIAS_GUARDA)).map(m => [m.id, m]));
let nMovs = 0, nErr = 0;

for (const sid of EB_SESIONES.split(/[\s,]+/).filter(Boolean)) {
  let ses;
  try { ses = await eb('/sessions/' + sid); }
  catch (e) { nErr++; console.log(`Sesión ${corta(sid)}: ${e.status || ''} ${e.codigo || 'error'}`); continue; }
  const valido = ses.access?.valid_until || null;
  const banco = ses.aspsp?.name || '';
  const caducada = ses.status && !/AUTHORIZED/i.test(ses.status);

  for (const acc of ses.accounts || []) {
    const uid = uidDe(acc);
    if (!uid) continue;
    const id = corta(uid);
    const antes = (previo.cuentas || []).find(c => c.id === id) || {};
    const c = { id, banco, valido_hasta: valido, nombre: antes.nombre || 'Cuenta', iban4: antes.iban4 || '', saldo: antes.saldo ?? null, moneda: antes.moneda || 'EUR', saldo_at: antes.saldo_at || null };
    if (caducada) { c.error = 'caducada'; cuentas.push(c); continue; }

    try {
      const d = typeof acc === 'object' && (acc.name || acc.account_id) ? acc : await eb(`/accounts/${uid}/details`).catch(() => ({}));
      const titular = d.name ? normal(d.name) : '';
      c.nombre = d.product || d.details || d.name || c.nombre;
      if (c.nombre === c.nombre.toUpperCase()) c.nombre = c.nombre.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase());
      if (d.account_id?.iban) c.iban4 = d.account_id.iban.slice(-4);
      if (d.currency) c.moneda = d.currency;

      const { balances = [] } = await eb(`/accounts/${uid}/balances`);
      const orden = ['CLAV', 'ITAV', 'XPCD', 'ITBD', 'CLBD', 'OPAV', 'PRCD'];
      const b = [...balances].sort((x, y) => (orden.indexOf(x.balance_type) + 99) % 99 - (orden.indexOf(y.balance_type) + 99) % 99)[0];
      if (b) { c.saldo = +b.balance_amount.amount; c.moneda = b.balance_amount.currency; c.saldo_at = new Date().toISOString(); }

      const desde = antes.id ? haceDias(14) : haceDias(90);
      let ck = null, vueltas = 0;
      do {
        const q = new URLSearchParams({ date_from: desde, ...(ck ? { continuation_key: ck } : {}) });
        const r = await eb(`/accounts/${uid}/transactions?${q}`);
        for (const t of r.transactions || []) {
          if (t.status && t.status !== 'BOOK') continue;
          const imp = +t.transaction_amount?.amount;
          if (!isFinite(imp) || !imp) continue;
          const credito = t.credit_debit_indicator === 'CRDT';
          const fecha = t.value_date || t.booking_date || t.transaction_date;
          const otro = credito ? t.debtor?.name : t.creditor?.name;
          const txt = [otro, ...(t.remittance_information || [])].filter(Boolean).join(' · ').slice(0, 140);
          const mid = 'eb' + corta(uid + '|' + (t.entry_reference || t.transaction_id || `${fecha}|${imp}|${credito}|${txt}`));
          if (!movs.has(mid)) nMovs++;
          // traspaso entre tus cuentas: el otro nombre es el tuyo, aunque falte un apellido («Samuel Moreno»)
          const pal = normal(otro || '').split(' ').filter(Boolean), tit = new Set(titular.split(' '));
          const propio = !!(titular && pal.length >= 2 && pal.every(p => tit.has(p)));
          const cod = t.bank_transaction_code?.code || t.bank_transaction_code?.description || '';
          movs.set(mid, { id: mid, c: id, f: fecha, imp: credito ? Math.abs(imp) : -Math.abs(imp), txt, ...(cod ? { cod: String(cod).slice(0, 30) } : {}), ...(propio ? { propio: true } : {}) });
        }
        ck = r.continuation_key; vueltas++;
      } while (ck && vueltas < 20);
      delete c.error;
    } catch (e) {
      nErr++; c.error = e.status === 429 ? 'limite' : (e.codigo || 'error');
      console.log(`Cuenta ${id}: ${e.status || ''} ${e.codigo || 'error'}`);
    }
    cuentas.push(c);
  }
}

const salida = { at: new Date().toISOString(), cuentas, movs: [...movs.values()].sort((a, b) => b.f.localeCompare(a.f)) };
await gh('/gists/' + GIST_ID, { method: 'PATCH', body: JSON.stringify({ files: { 'banco.json': { content: JSON.stringify(salida) } } }) });
console.log(`Listo: ${cuentas.length} cuentas, ${nMovs} movimientos nuevos, ${nErr} errores.`);
