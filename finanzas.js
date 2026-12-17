// Nexo · cálculos de gastos compartidos por la app (window.NexoFinanzas) y por los avisos de GitHub (Node).
// Funciones puras: reciben los datos y la fecha de hoy, no tocan nada.
(function (root) {
  'use strict';
  const P = typeof module !== 'undefined' && module.exports ? require('./parser.js') : root.NexoParser;
  const sinT = s => P.sinTildes(String(s || ''));
  const deISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const sumaD = (s, n) => { const d = deISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const mediana = a => { const o = [...a].sort((x, y) => x - y), n = o.length; return !n ? 0 : n % 2 ? o[(n - 1) / 2] : (o[n / 2 - 1] + o[n / 2]) / 2; };
  // «Netflix International» y «Netflix» → misma clave; se ignoran números y signos
  const claveGasto = g => { const t = sinT(g.concepto).toLowerCase(); return t.replace(/[^a-z ]/g, ' ').split(/\s+/).filter(w => w.length > 2).slice(0, 2).join(' ') || t; };

  // ---- movimientos del banco que no son gasto ni ingreso ----
  // Pago de la tarjeta de crédito (Revolut lo llama «To EUR»): sale dinero de tus cuentas y sus compras
  // no llegan una a una a Nexo, así que ese pago es el gasto real.
  function esPagoTarjeta(m) {
    if (!(m.imp < 0)) return false;
    const t = sinT(m.txt), cod = String(m.cod || '').toUpperCase();
    if (cod === 'EXCHANGE') return false;
    return /^to eur$/i.test(t) || /\b(credit card repayment|card repayment|pago (de )?(la )?tarjeta de credito|liquidacion (de )?tarjeta)\b/i.test(t);
  }
  function noCuenta(m) {
    if (esPagoTarjeta(m)) return false;
    const t = sinT(m.txt), cod = String(m.cod || '').toUpperCase();
    if (cod === 'TOPUP' || cod === 'LOAN' || cod === 'EXCHANGE') return true;
    if (/^to [a-z]{3}$|^exchanged? to\b|^to (pocket|savings|vault)|\b(hucha|vault|pocket)\b/i.test(t)) return true;
    if (/^payment from\b|^top.?up\b|^recarga\b/i.test(t)) return true;
    if (/^personal loan$|prestamo concedido|disposicion (de )?prestamo/i.test(t) && m.imp > 0) return true;
    if (/\b(credit card repayment|tarjeta de credito|pago (de )?tarjeta de credito|liquidacion (de )?tarjeta|card repayment)\b/i.test(t)) return true;
    return false;
  }
  function conceptoBanco(m, cuentas) {
    const t = sinT(m.txt), cuenta = (cuentas || []).find(c => c.id === m.c);
    if (esPagoTarjeta(m)) return 'Tarjeta de crédito' + (cuenta?.banco ? ' ' + cuenta.banco : '');
    if (/cuota de hipoteca/i.test(t)) return 'Hipoteca' + (/\bING\b/.test(m.txt) ? ' ING' : '');
    if (/^repayment$/i.test(t) || String(m.cod).toUpperCase() === 'LOAN_PAYMENT') return 'Préstamo' + (cuenta?.banco ? ' ' + cuenta.banco : '');
    if (/^cargo prima seguro/i.test(t)) return 'Seguro (prima)';
    return P.limpiaBanco(m.txt).replace(/^Cargo /, '');
  }
  // Sale de una cuenta conectada y entra en otra el mismo importe (±3 días): dinero tuyo moviéndose
  function traspasosInternos(movs) {
    const s = new Set(), entradas = movs.filter(m => m.imp > 0);
    for (const o of movs.filter(m => m.imp < 0)) {
      const i = entradas.find(x => !s.has(x.id) && x.c !== o.c && Math.abs(x.imp + o.imp) < 0.005 && Math.abs(deISO(x.f) - deISO(o.f)) <= 3 * 864e5);
      if (i) { s.add(o.id); s.add(i.id); }
    }
    return s;
  }

  // ---- gastos fijos ----
  // Un gasto es fijo si sale todos los meses seguidos (≥2), como mucho 2 cargos al mes y con totales parecidos.
  // marcas: {clave: 'si' | 'no'} lo que haya marcado el usuario.
  function detectaFijos(gastos, marcas, hoy) {
    const mes = hoy.slice(0, 7), hoyD = deISO(hoy);
    const grupos = {};
    for (const g of gastos) if (!g.ingreso && g.fecha >= sumaD(hoy, -125) && g.fecha <= hoy) (grupos[claveGasto(g)] ||= []).push(g);
    const out = [];
    for (const [k, gs] of Object.entries(grupos)) {
      if (marcas[k] === 'no') continue;
      gs.sort((a, b) => a.fecha.localeCompare(b.fecha));
      const porMes = {}; for (const g of gs) porMes[g.fecha.slice(0, 7)] = (porMes[g.fecha.slice(0, 7)] || 0) + g.importe;
      const meses = Object.keys(porMes).sort(), totales = meses.map(m => porMes[m]);
      const idx = m => +m.slice(0, 4) * 12 + +m.slice(5, 7);
      let auto = false;
      if (meses.length >= 2 && gs.length <= meses.length * 2 && meses.every((m, i) => !i || idx(m) - idx(meses[i - 1]) === 1)) {
        const med = mediana(totales);
        auto = totales.every(v => Math.abs(v - med) <= (meses.length === 2 ? Math.max(.5, med * .03) : Math.max(2, med * .35)));
      }
      if (!auto && marcas[k] !== 'si') continue;
      const ult = gs[gs.length - 1], ultimos = totales.slice(-3);
      const dia = Math.round(mediana(gs.map(g => +g.fecha.slice(8, 10))));
      const cobrado = gs.some(g => g.fecha.slice(0, 7) === mes);
      const fechaEn = (y, m) => iso(new Date(y, m, Math.min(dia, new Date(y, m + 1, 0).getDate())));
      const proximo = cobrado ? fechaEn(hoyD.getFullYear(), hoyD.getMonth() + 1) : fechaEn(hoyD.getFullYear(), hoyD.getMonth());
      out.push({ key: k, nombre: ult.concepto, categoria: ult.categoria, importe: ultimos.reduce((a, b) => a + b, 0) / ultimos.length,
        variable: Math.max(...ultimos) - Math.min(...ultimos) > .5, dia, cobrado, proximo, ultimoId: ult.id, forzado: marcas[k] === 'si', meses, totales });
    }
    return out.sort((a, b) => a.proximo.localeCompare(b.proximo));
  }

  // ---- alertas: subidas de precio, cargos duplicados, comisiones y fijos que no llegan ----
  const eur = n => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);
  const CAT_SIN_DUPLICADOS = new Set(['Supermercado', 'Restaurantes', 'Transporte', 'Ocio', 'Bizum y personas']);
  function alertasGastos(gastos, fijos, hoy) {
    const out = [], desde = sumaD(hoy, -10), mes = hoy.slice(0, 7);
    // 1) un fijo que valía siempre lo mismo y este mes ha cambiado
    for (const f of fijos) {
      if (f.totales.length < 3 || f.meses[f.meses.length - 1] !== mes && f.meses[f.meses.length - 1] !== sumaD(mes + '-01', -1).slice(0, 7)) continue;
      const antes = f.totales.slice(0, -1).slice(-3), ahora = f.totales[f.totales.length - 1], ref = mediana(antes);
      const estable = antes.every(v => Math.abs(v - ref) <= Math.max(.05, ref * .01));
      if (estable && ahora - ref >= Math.max(.5, ref * .03)) out.push({ id: `sube|${f.key}|${f.meses[f.meses.length - 1]}`, tipo: 'sube', gastoId: f.ultimoId,
        titulo: `${f.nombre} ha subido`, texto: `De ${eur(ref)} a ${eur(ahora)} al mes (+${eur(ahora - ref)}).` });
    }
    // 2) el mismo cargo dos veces (mismo concepto e importe, en 1 día o menos)
    const recientes = gastos.filter(g => !g.ingreso && !g.previsto && g.fecha >= desde && g.fecha <= hoy && g.importe >= 10 && !CAT_SIN_DUPLICADOS.has(g.categoria));
    for (let i = 0; i < recientes.length; i++) for (let j = i + 1; j < recientes.length; j++) {
      const a = recientes[i], b = recientes[j];
      if (a.id !== b.id && Math.abs(a.importe - b.importe) < .005 && claveGasto(a) === claveGasto(b) && Math.abs(deISO(a.fecha) - deISO(b.fecha)) <= 864e5) {
        const ids = [a.id, b.id].sort();
        out.push({ id: `dup|${ids.join('|')}`, tipo: 'dup', gastoId: b.id, titulo: `¿Cobro duplicado de ${a.concepto}?`, texto: `${eur(a.importe)} dos veces (${a.fecha.slice(8)}/${a.fecha.slice(5, 7)} y ${b.fecha.slice(8)}/${b.fecha.slice(5, 7)}).` });
      }
    }
    // 3) comisiones e intereses
    for (const g of gastos) if (!g.ingreso && g.fecha >= desde && g.fecha <= hoy && /\b(comision|comisiones|intereses deudores|descubierto|penalizacion|recargo)\b/i.test(sinT(g.concepto + ' ' + (g.txt || ''))))
      out.push({ id: `com|${g.id}`, tipo: 'com', gastoId: g.id, titulo: 'Te han cobrado una comisión', texto: `${g.concepto}: ${eur(g.importe)}.` });
    // 4) un fijo que este mes no ha llegado (3 días de margen)
    for (const f of fijos) if (!f.cobrado && f.proximo.slice(0, 7) === mes && f.proximo < sumaD(hoy, -3))
      out.push({ id: `falta|${f.key}|${mes}`, tipo: 'falta', gastoId: f.ultimoId, titulo: `No ha llegado ${f.nombre}`, texto: `Se esperaba hacia el día ${f.dia} (${eur(f.importe)}). Mira si ha cambiado de cuenta o si te lo han dado de baja.` });
    return out;
  }

  const api = { claveGasto, mediana, esPagoTarjeta, noCuenta, conceptoBanco, traspasosInternos, detectaFijos, alertasGastos };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexoFinanzas = api;
})(typeof window !== 'undefined' ? window : globalThis);
