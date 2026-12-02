// Conecta un banco a Nexo (una vez, y otra cada ~180 días cuando caduque el permiso).
// Uso, desde E:\claude\nexo:   node banco/conectar.mjs
// Necesita en esta carpeta (banco/) el archivo .pem que descargó Enable Banking al crear la aplicación.
import { readdirSync, readFileSync, appendFileSync, existsSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cliente, uidDe } from './eb.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REDIRECT = 'https://samuelmorenogoomez.github.io/nexo/';
const rl = createInterface({ input: process.stdin, output: process.stdout });

const pems = readdirSync(AQUI).filter(f => f.endsWith('.pem'));
if (!pems.length) { console.log('No encuentro el archivo .pem de Enable Banking en ' + AQUI); process.exit(1); }
const appId = pems[0].replace(/\.pem$/, '');
const eb = cliente(appId, readFileSync(join(AQUI, pems[0]), 'utf8'));

try {
  const app = await eb('/application');
  console.log(`\nAplicación: ${app.name} (${app.environment}${app.active ? ', activa' : ', SIN ACTIVAR: enlaza tus cuentas en el panel de Enable Banking'})`);

  const { aspsps } = await eb('/aspsps?country=ES&psu_type=personal');
  let elegido = null;
  while (!elegido) {
    const q = (await rl.question('\n¿Qué banco? (escribe parte del nombre, p. ej. «santander»): ')).trim().toLowerCase();
    const c = aspsps.filter(a => a.name.toLowerCase().includes(q));
    if (!c.length) { console.log('Ninguno coincide. Algunos: ' + aspsps.slice(0, 15).map(a => a.name).join(', ') + '…'); continue; }
    if (c.length === 1) { elegido = c[0]; break; }
    c.forEach((a, i) => console.log(`  ${i + 1}. ${a.name}`));
    const n = +(await rl.question('Número: '));
    elegido = c[n - 1] || null;
  }

  const maxSeg = Math.min(elegido.maximum_consent_validity || 15552000, 180 * 86400) - 3600;
  const validUntil = new Date(Date.now() + maxSeg * 1000).toISOString();
  const state = randomUUID();
  const auth = await eb('/auth', { method: 'POST', body: JSON.stringify({
    access: { valid_until: validUntil }, aspsp: { name: elegido.name, country: 'ES' },
    state, redirect_url: REDIRECT, psu_type: 'personal', language: 'es',
  }) });

  console.log(`\nSe abre el navegador para entrar en ${elegido.name}. Al terminar volverás a Nexo, que te enseñará un código.`);
  console.log('Si no se abre, copia esta dirección:\n' + auth.url + '\n');
  spawn('cmd', ['/c', 'start', '', auth.url.replace(/&/g, '^&')], { detached: true, stdio: 'ignore' }).unref();

  const pegado = (await rl.question('Pega aquí el código (o la dirección entera a la que volviste): ')).trim();
  let code = pegado;
  try { const u = new URL(pegado); code = u.searchParams.get('code') || pegado; } catch {}

  const s = await eb('/sessions', { method: 'POST', body: JSON.stringify({ code }) });
  console.log(`\nConectado. Permiso válido hasta ${new Date(s.access?.valid_until || validUntil).toLocaleDateString('es-ES')}.`);
  console.log(`Cuentas: ${(s.accounts || []).length}`);
  for (const a of s.accounts || []) if (typeof a === 'object') console.log(`  · ${a.name || a.product || 'Cuenta'} ${a.account_id?.iban ? '····' + a.account_id.iban.slice(-4) : ''}`);
  if (!(s.accounts || []).map(uidDe).filter(Boolean).length) console.log('  (ninguna: en modo gratuito solo se ven las cuentas que enlazaste en el panel de Enable Banking)');

  const archivo = join(AQUI, 'sesiones.txt');
  const previas = existsSync(archivo) ? readFileSync(archivo, 'utf8').split(/\s+/).filter(Boolean) : [];
  appendFileSync(archivo, s.session_id + '\n');
  const todas = [...new Set([...previas, s.session_id])];
  console.log('\nÚltimo paso: en GitHub, repositorio nexo → Settings → Secrets and variables → Actions,');
  console.log('crea o cambia el secreto EB_SESIONES con este valor:\n');
  console.log('  ' + todas.join(','));
  console.log('\n(Si renuevas un banco caducado, quita del valor la sesión vieja de ese banco.)');
} catch (e) {
  console.log('\nError: ' + e.message);
  if (e.datos) console.log(JSON.stringify(e.datos, null, 1));
} finally { rl.close(); }
