// Conecta un banco a Nexo (una vez, y otra cada ~180 días cuando caduque el permiso).
// Desde E:\claude\nexo:
//   node banco/conectar.mjs                    → modo guiado (pregunta todo)
//   node banco/conectar.mjs bancos [texto]     → lista los bancos españoles que coinciden
//   node banco/conectar.mjs empezar "<banco>"  → abre el navegador para dar permiso
//   node banco/conectar.mjs codigo <código>    → termina con el código que enseña Nexo
// Necesita en banco/ el archivo .pem que descargó Enable Banking al crear la aplicación.
import { readdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, unlinkSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliente, uidDe } from './eb.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REDIRECT = 'https://samuelmorenogoomez.github.io/nexo/';
const PENDIENTE = join(AQUI, 'pendiente.json');

const pems = readdirSync(AQUI).filter(f => f.endsWith('.pem'));
if (!pems.length) { console.log('No encuentro el archivo .pem de Enable Banking en ' + AQUI); process.exit(1); }
const appId = pems[0].replace(/\.pem$/, '');
const eb = cliente(appId, readFileSync(join(AQUI, pems[0]), 'utf8'));

async function bancos(filtro = '') {
  const { aspsps } = await eb('/aspsps?country=ES&psu_type=personal');
  const f = filtro.trim().toLowerCase();
  return aspsps.filter(a => !f || a.name.toLowerCase().includes(f));
}

async function empezar(aspsp) {
  const maxSeg = Math.min(aspsp.maximum_consent_validity || 15552000, 180 * 86400) - 3600;
  const validUntil = new Date(Date.now() + maxSeg * 1000).toISOString();
  const state = randomUUID();
  const auth = await eb('/auth', { method: 'POST', body: JSON.stringify({
    access: { valid_until: validUntil }, aspsp: { name: aspsp.name, country: 'ES' },
    state, redirect_url: REDIRECT, psu_type: 'personal', language: 'es',
  }) });
  writeFileSync(PENDIENTE, JSON.stringify({ banco: aspsp.name, state, validUntil, creado: Date.now() }));
  console.log(`\nSe abre el navegador para entrar en ${aspsp.name}. Al terminar volverás a Nexo, que te enseñará un código.`);
  console.log('Si no se abre, copia esta dirección:\n' + auth.url + '\n');
  spawn('cmd', ['/c', 'start', '', auth.url.replace(/&/g, '^&')], { detached: true, stdio: 'ignore' }).unref();
}

async function terminar(pegado) {
  let code = pegado.trim();
  try { const u = new URL(code); code = u.searchParams.get('code') || code; } catch {}
  const pend = existsSync(PENDIENTE) ? JSON.parse(readFileSync(PENDIENTE, 'utf8')) : {};
  const s = await eb('/sessions', { method: 'POST', body: JSON.stringify({ code }) });
  if (existsSync(PENDIENTE)) unlinkSync(PENDIENTE);
  console.log(`\nConectado${pend.banco ? ' ' + pend.banco : ''}. Permiso válido hasta ${new Date(s.access?.valid_until || pend.validUntil || Date.now()).toLocaleDateString('es-ES')}.`);
  console.log(`Cuentas: ${(s.accounts || []).length}`);
  for (const a of s.accounts || []) if (typeof a === 'object') console.log(`  · ${a.name || a.product || 'Cuenta'} ${a.account_id?.iban ? '····' + a.account_id.iban.slice(-4) : ''}`);
  if (!(s.accounts || []).map(uidDe).filter(Boolean).length) console.log('  (ninguna: en modo gratuito solo se ven las cuentas que enlazaste en el panel de Enable Banking)');

  const archivo = join(AQUI, 'sesiones.txt');
  const previas = existsSync(archivo) ? readFileSync(archivo, 'utf8').split(/\s+/).filter(Boolean) : [];
  appendFileSync(archivo, s.session_id + '\n');
  const todas = [...new Set([...previas, s.session_id])];
  console.log('\nValor para el secreto EB_SESIONES (GitHub → nexo → Settings → Secrets and variables → Actions):\n');
  console.log('  ' + todas.join(','));
  console.log('\n(Si renuevas un banco caducado, quita del valor la sesión vieja de ese banco.)');
}

const [orden, ...resto] = process.argv.slice(2);
try {
  if (orden === 'bancos') {
    const lista = await bancos(resto.join(' '));
    console.log(lista.length ? lista.map(a => `· ${a.name}${a.beta ? ' (beta)' : ''}`).join('\n') : 'Ninguno coincide.');
  } else if (orden === 'empezar') {
    const nombre = resto.join(' ');
    const lista = await bancos(nombre);
    const exacto = lista.find(a => a.name.toLowerCase() === nombre.toLowerCase()) || (lista.length === 1 ? lista[0] : null);
    if (!exacto) console.log(lista.length ? 'Hay varios, di cuál:\n' + lista.map(a => '· ' + a.name).join('\n') : 'Ninguno coincide.');
    else await empezar(exacto);
  } else if (orden === 'codigo') {
    await terminar(resto.join(' '));
  } else if (orden === 'app') {
    const app = await eb('/application');
    console.log(`Aplicación «${app.name}» · entorno ${app.environment} · ${app.active ? 'ACTIVA' : 'sin activar (enlaza tus cuentas en el panel)'}`);
    console.log('Direcciones de vuelta registradas: ' + (app.redirect_urls || []).join(', '));
  } else {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    let elegido = null;
    while (!elegido) {
      const c = await bancos(await rl.question('\n¿Qué banco? (escribe parte del nombre, p. ej. «santander»): '));
      if (!c.length) { console.log('Ninguno coincide.'); continue; }
      if (c.length === 1) { elegido = c[0]; break; }
      c.forEach((a, i) => console.log(`  ${i + 1}. ${a.name}`));
      elegido = c[+(await rl.question('Número: ')) - 1] || null;
    }
    await empezar(elegido);
    await terminar(await rl.question('Pega aquí el código (o la dirección entera a la que volviste): '));
    rl.close();
  }
} catch (e) {
  console.log('\nError: ' + e.message);
  if (e.datos) console.log(JSON.stringify(e.datos, null, 1));
  process.exitCode = 1;
}
