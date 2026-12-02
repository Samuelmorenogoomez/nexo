// Enable Banking: firma de peticiones (JWT RS256 con la clave privada de tu aplicación) y llamadas a la API.
// Sin dependencias: solo Node 18+.
import { createSign } from 'node:crypto';

const API = 'https://api.enablebanking.com';
const b64url = x => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');

export function jwt(appId, clavePem) {
  const iat = Math.floor(Date.now() / 1000);
  const cab = b64url({ typ: 'JWT', alg: 'RS256', kid: appId });
  const cue = b64url({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat, exp: iat + 3600 });
  const firma = createSign('RSA-SHA256').update(`${cab}.${cue}`).sign(clavePem).toString('base64url');
  return `${cab}.${cue}.${firma}`;
}

export function cliente(appId, clavePem) {
  return async function eb(ruta, opciones = {}) {
    const r = await fetch(API + ruta, {
      ...opciones,
      headers: { Authorization: 'Bearer ' + jwt(appId, clavePem), 'Content-Type': 'application/json', ...(opciones.headers || {}) },
    });
    const texto = await r.text();
    let datos = null;
    try { datos = texto ? JSON.parse(texto) : null; } catch { datos = { texto }; }
    if (!r.ok) {
      const e = new Error(`Enable Banking ${r.status}: ${datos?.error || datos?.message || datos?.code || r.statusText}`);
      e.status = r.status; e.codigo = datos?.error || datos?.code; e.datos = datos;
      throw e;
    }
    return datos;
  };
}

// Las cuentas de una sesión vienen a veces como objetos y a veces como uid sueltos.
export const uidDe = a => (typeof a === 'string' ? a : a?.uid);
