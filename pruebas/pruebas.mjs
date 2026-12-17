// Batería de pruebas de Nexo: frases → lo que tiene que entender, y cálculos de gastos.
// Uso, desde E:\claude\nexo:   node pruebas/pruebas.mjs
// Sale con error si algo no cuadra (así no se publica nada roto).
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const P = require('../parser.js');
const FZ = require('../finanzas.js');

const AHORA = new Date(2026, 11, 2, 11, 30);   // miércoles 2 de diciembre de 2026, 11:30
let ok = 0, mal = 0;
const fallo = (nombre, esperado, real) => { mal++; console.log(`✗ ${nombre}\n    esperaba: ${JSON.stringify(esperado)}\n    salió:    ${JSON.stringify(real)}`); };
// comprueba solo los campos que se indican (el resto da igual)
function encaja(real, esperado){
  if (esperado === null) return real === null;
  if (!real || typeof real !== 'object') return false;
  return Object.entries(esperado).every(([k, v]) => Array.isArray(v) ? JSON.stringify(real[k]) === JSON.stringify(v) : v && typeof v === 'object' ? encaja(real[k], v) : real[k] === v);
}
function frase(texto, esperado){ const r = P.interpreta(texto, AHORA); if (encaja(r, esperado)) ok++; else fallo(texto, esperado, r); }

// ---- eventos ----
frase('cita médico el jueves a las 10', { tipo: 'evento', titulo: 'Cita médico', fecha: '2026-12-03', hora: '10:00' });
frase('cena con Ana el viernes a las 9', { tipo: 'evento', titulo: 'Cena con Ana', fecha: '2026-12-04', hora: '21:00' });
frase('reunión de 10 a 12 el 9 de diciembre', { tipo: 'evento', titulo: 'Reunión', fecha: '2026-12-09', hora: '10:00', fin: '12:00' });
frase('dentista el 15/01 a las 17:30', { tipo: 'evento', fecha: '2027-01-15', hora: '17:30' });
frase('partido a las 8 de la tarde', { tipo: 'evento', hora: '20:00' });
frase('vuelo a Roma dentro de 2 semanas a las 7:15 de la mañana', { tipo: 'evento', titulo: 'Vuelo a Roma', fecha: '2026-12-16', hora: '07:15' });
frase('quedada con los chicos el sábado por la noche', { tipo: 'evento', fecha: '2026-12-05', hora: '21:00' });
frase('cita peluquería el lunes que viene a las 11 durante 1 hora', { tipo: 'evento', fecha: '2026-12-07', hora: '11:00', fin: '12:00' });
frase('recuérdame llamar a mamá mañana a las 6', { tipo: 'evento', titulo: 'Llamar a mamá', fecha: '2026-12-03', hora: '18:00', aviso: true });
frase('hazme un evento que sea cena con Ana el viernes a las 9', { tipo: 'evento', titulo: 'Cena con Ana' });
frase('ponme un recordatorio de llamar a mamá mañana a las 6', { tipo: 'evento', titulo: 'Llamar a mamá', aviso: true });
frase('añade una cita de dentista el jueves a las 10', { tipo: 'evento', titulo: 'Dentista' });
frase('he quedado con Ana el viernes a las 9', { tipo: 'evento', titulo: 'Quedada con Ana' });
frase('hoy a las 7 entrenamiento con Venon', { tipo: 'evento', titulo: 'Entrenamiento con Venon', fecha: '2026-12-02', hora: '19:00' });
frase('cine esta tarde a las 8', { tipo: 'evento', titulo: 'Cine', fecha: '2026-12-02', hora: '20:00' });
// ---- tareas ----
frase('tengo que renovar el DNI', { tipo: 'tarea', titulo: 'Renovar el DNI', fecha: null });
frase('recuérdame pagar el seguro el 15', { tipo: 'tarea', titulo: 'Pagar el seguro', fecha: '2026-12-15' });
frase('Llamar al fontanero', { tipo: 'tarea', titulo: 'Llamar al fontanero' });
frase('créame una tarea que sea dar de comer a venon', { tipo: 'tarea', titulo: 'Dar de comer a venon' });
frase('quiero que me pongas una tarea para llamar al fontanero', { tipo: 'tarea', titulo: 'Llamar al fontanero' });
frase('tarea de matemáticas para el lunes', { tipo: 'tarea', titulo: 'Matemáticas', fecha: '2026-12-07' });
frase('tengo que pagar 50 €', { tipo: 'tarea' });
frase('tengo que mandar el informe', { tipo: 'tarea', titulo: 'Mandar el informe' });
frase('renovar el pasaporte', { tipo: 'tarea', adivinada: undefined });
frase('pasaporte nuevo', { tipo: 'tarea', adivinada: true });
frase('mochila del gimnasio', { tipo: 'tarea', adivinada: true });
frase('cumpleaños de Ana', { tipo: 'tarea', adivinada: true });
// ---- recordatorios repetidos ----
frase('quiero un aviso todos los dias a las 10 de la mañana a las 15 de la tarde y a las 22:00 de la noche que sea dar de comer a venon', { tipo: 'rutina', titulo: 'Dar de comer a venon', horas: ['10:00', '15:00', '22:00'], dias: [1, 2, 3, 4, 5, 6, 7] });
frase('recuérdame tomar la pastilla todos los días a las 9', { tipo: 'rutina', titulo: 'Tomar la pastilla', horas: ['09:00'] });
frase('cada lunes a las 8 sacar la basura', { tipo: 'rutina', titulo: 'Sacar la basura', dias: [1] });
frase('avísame entre semana a las 7:30 de hacer la mochila', { tipo: 'rutina', horas: ['07:30'], dias: [1, 2, 3, 4, 5] });
frase('todos los días a las 9, 14 y 21 dar de comer a Venon', { tipo: 'rutina', horas: ['09:00', '14:00', '21:00'] });
frase('los martes y jueves a las 19 pádel', { tipo: 'rutina', titulo: 'Pádel', dias: [2, 4] });
frase('un día sí y un día no regar las plantas', { tipo: 'rutina', titulo: 'Regar las plantas', cada: 2, horas: [] });
frase('creame una tarea que sea un dia si un dia no que sea Dar de comer comida humeda gatos', { tipo: 'rutina', titulo: 'Dar de comer comida humeda gatos', cada: 2 });
frase('créame una tarea que sea un día sí, un día no: dar de comer comida húmeda a los gatos', { tipo: 'rutina', cada: 2 });
frase('dar de comer comida húmeda a los gatos en días alternos', { tipo: 'rutina', cada: 2 });
frase('entrenar un dia si y un dia no a las 19 desde mañana', { tipo: 'rutina', titulo: 'Entrenar', cada: 2, desde: '2026-12-03' });
frase('cada 3 días cambiar el agua a Venon a las 10', { tipo: 'rutina', cada: 3 });
frase('creame una tarea que sea dar de comer a venon todos los dias', { tipo: 'rutina', titulo: 'Dar de comer a venon', horas: [] });
frase('clase de inglés los martes y jueves de 18 a 19', { tipo: 'rutina', titulo: 'Clase de inglés', horas: ['18:00'], fin: '19:00', dias: [2, 4] });
frase('yoga los lunes de 7 a 8 de la tarde', { tipo: 'rutina', horas: ['19:00'], fin: '20:00' });
frase('todos los días leer', { tipo: 'habito_nuevo', nombre: 'Leer' });
// ---- gastos e ingresos ----
frase('gasto 12,50 gasolina', { tipo: 'gasto', importe: 12.5, concepto: 'Gasolina', categoria: 'Coche' });
frase('12 cena', { tipo: 'gasto', importe: 12, categoria: 'Restaurantes' });
frase('gasté 30 euros en el mercadona ayer', { tipo: 'gasto', importe: 30, concepto: 'Mercadona', categoria: 'Supermercado', fecha: '2026-12-01' });
frase('apunta 12 de cena', { tipo: 'gasto', importe: 12 });
frase('anota 8,50 café', { tipo: 'gasto', importe: 8.5 });
frase('pagué 45,90 € en Amazon unos cascos', { tipo: 'gasto', importe: 45.9, categoria: 'Tecnología' });
frase('ingreso 1500 nómina', { tipo: 'ingreso', importe: 1500 });
frase('tengo que pagar 300 € del seguro el 15 de enero', { tipo: 'gasto', importe: 300, fecha: '2027-01-15' });
frase('seguro del coche 300 € el 15 de enero', { tipo: 'gasto', importe: 300, fecha: '2027-01-15' });
frase('gasto 30 pienso para los gatos', { tipo: 'gasto', importe: 30, categoria: 'Mascotas' });
// ---- compra, notas ----
frase('añade leche, huevos y pan a la compra', { tipo: 'compra', items: ['Leche', 'Huevos', 'Pan'] });
frase('comprar papel de cocina', { tipo: 'compra', items: ['Papel de cocina'] });
frase('comprar leche y pan', { tipo: 'compra', items: ['Leche', 'Pan'] });
frase('nota la contraseña del wifi es 1234', { tipo: 'nota', texto: 'La contraseña del wifi es 1234' });
frase('apunta que el wifi es 1234', { tipo: 'nota' });
// ---- consultas ----
frase('qué tengo mañana', { tipo: 'consulta', que: 'agenda', desde: '2026-12-03' });
frase('cuánto he gastado este mes', { tipo: 'consulta', que: 'gastos', desde: '2026-12-01', hasta: '2026-12-31' });
frase('cuánto llevo gastado en comida esta semana', { tipo: 'consulta', que: 'gastos', desde: '2026-11-30' });
frase('tareas pendientes', { tipo: 'consulta', que: 'tareas' });
frase('gastos de la semana', { tipo: 'consulta', que: 'gastos' });
frase('cuánto dinero tengo', { tipo: 'consulta', que: 'saldo' });
frase('previsión', { tipo: 'consulta', que: 'prevision' });
frase('mis gastos fijos', { tipo: 'consulta', que: 'prevision' });
frase('¿cuánto voy a gastar el mes que viene?', { tipo: 'consulta', que: 'prevision' });
frase('qué tiempo hace mañana', { tipo: 'consulta', que: 'tiempo', desde: '2026-12-03' });
frase('¿va a llover?', { tipo: 'consulta', que: 'tiempo' });
frase('resumen de la semana', { tipo: 'consulta', que: 'semana' });
frase('cómo voy con entrenar', { tipo: 'consulta', que: 'habitos', q: 'entrenar' });
frase('buenos días', { tipo: 'consulta', que: 'parte' });
frase('ponme al día', { tipo: 'consulta', que: 'parte' });
frase('próximos cumpleaños', { tipo: 'consulta', que: 'cumples' });
frase('cuánto queda', { tipo: 'consulta', que: 'temporizador' });
frase('qué ceno hoy', { tipo: 'consulta', que: 'menu', comida: 'cena' });
frase('cuándo es el cumpleaños de Laura', { tipo: 'consulta', que: 'buscar' });
// ---- hábitos y hecho ----
frase('nuevo hábito leer 20 minutos', { tipo: 'habito_nuevo', nombre: 'Leer 20 minutos' });
frase('he entrenado', { tipo: 'hecho', fecha: '2026-12-02' });
frase('ayer fui al gimnasio', { tipo: 'hecho', fecha: '2026-12-01' });
frase('ya he llamado al fontanero', { tipo: 'hecho' });
// ---- borrar y deshacer ----
frase('deshacer', { tipo: 'deshacer' });
frase('actualiza el banco', { tipo: 'banco_leer' });
frase('refresca las cuentas', { tipo: 'banco_leer' });
frase('Nexo, mira mis movimientos', { tipo: 'banco_leer' });
frase('cuánto dinero tengo', { tipo: 'consulta', que: 'saldo' });
frase('borra lo último', { tipo: 'deshacer' });
frase('quita todas las tareas de Venon', { tipo: 'borrar', que: 'tareas', q: 'Venon' });
frase('cancela la cita del médico del jueves', { tipo: 'borrar', que: 'eventos', fecha: '2026-12-03' });
frase('borra todo lo de Venon', { tipo: 'borrar', que: 'todo' });
frase('quita las tareas hechas', { tipo: 'borrar', hechas: true });
frase('vacía la lista de la compra', { tipo: 'borrar', que: 'compra' });
// ---- fichas y cumpleaños ----
frase('nueva mascota Venon', { tipo: 'ficha_nueva', clase: 'mascota', nombre: 'Venon' });
frase('nueva gata que se llama Mía', { tipo: 'ficha_nueva', clase: 'mascota', especie: 'Gato' });
frase('nueva moto Yamaha MT-07', { tipo: 'ficha_nueva', clase: 'coche', tipoV: 'Moto' });
frase('nuevo vehículo Vespa', { tipo: 'ficha_nueva', clase: 'coche' });
frase('Venon pesa 4,2 kilos', { tipo: 'peso', nombre: 'Venon', kg: 4.2 });
frase('el cumpleaños de Laura es el 20 de marzo', { tipo: 'cumple', nombre: 'Laura', fecha: '03-20' });
frase('cumple de mi madre el 5 de mayo de 1965', { tipo: 'cumple', anio: 1965 });
frase('idea de regalo para Laura: unos auriculares', { tipo: 'idea', nombre: 'Laura' });
// ---- contactos, temporizadores y menú ----
frase('llama a mamá', { tipo: 'llamar', nombre: 'Mamá' });
frase('manda un whatsap a Laura que llego tarde', { tipo: 'whatsapp', nombre: 'Laura', texto: 'Llego tarde' });
frase('escribe un whatsap a mamá voy de camino', { tipo: 'whatsapp', junto: 'mamá voy de camino' });
frase('dile a Pedro que mañana no puedo', { tipo: 'whatsapp', nombre: 'Pedro' });
frase('el teléfono de mamá es 612 345 678', { tipo: 'contacto', tel: '612345678' });
frase('pon un temporizador de 12 minutos para la pasta', { tipo: 'temporizador', ms: 720000, etiqueta: 'Pasta' });
frase('temporizador de una hora y media', { tipo: 'temporizador', ms: 5400000 });
frase('avísame en media hora', { tipo: 'temporizador', ms: 1800000 });
frase('pon una alarma a las 7:30', { tipo: 'alarma', hora: '07:30' });
frase('cancela el temporizador', { tipo: 'temporizador_fin' });
frase('el lunes para cenar tortilla de patatas', { tipo: 'menu', fecha: '2026-12-07', comida: 'cena', plato: 'Tortilla de patatas' });
frase('mañana para comer macarrones con tomate', { tipo: 'menu', fecha: '2026-12-03', comida: 'comida' });
frase('haz la compra del menú', { tipo: 'menu_compra' });

// ---- varias órdenes en una frase ----
const div = (t, n) => { const r = P.divide(t); if (r.length === n) ok++; else fallo('divide: ' + t, n + ' partes', r); };
div('apunta 12 de cena y recuérdame llamar a mamá mañana a las 6', 2);
div('comprar leche y pan', 1);
div('cena con Ana y Pedro el viernes a las 9', 1);

// ---- avisos del banco y conceptos ----
const aviso = (t, esp) => { const r = P.interpretaAviso(t); if (encaja(r, esp)) ok++; else fallo('aviso: ' + t, esp, r); };
aviso('Compra de 12,50 € en MERCADONA con tu tarjeta ••1234', { tipo: 'gasto', importe: 12.5, concepto: 'Mercadona' });
aviso('Has recibido un Bizum de 20,00 € de JUAN PEREZ', { tipo: 'ingreso', importe: 20 });
aviso('Has recibido una transferencia de 1.500,00 €', { tipo: 'ingreso', importe: 1500 });
aviso('Tu saldo disponible es 1.234,56 €', null);
const limp = (t, esp) => { const r = P.limpiaBanco(t); if (r === esp) ok++; else fallo('limpiaBanco: ' + t, esp, r); };
limp('COMPRA TARJ. 5540XXXXXXXX1234 REPSOL ESTACION 2911', 'Repsol Estacion');
limp('RECIBO PRESTAMO HIPOTECARIO 0123456', 'Prestamo Hipotecario');
limp('NOMINA EMPRESA SL', 'Nómina');
const cat = (t, esp) => { const r = P.categoria(P.sinTildes(t)); if (r === esp) ok++; else fallo('categoría: ' + t, esp, r); };
cat('bmw bank adeudo', 'Coche'); cat('endesa energia s.a.u. recibo', 'Suministros'); cat('netflix', 'Suscripciones'); cat('mercadona', 'Supermercado'); cat('segurcaixa mascotas', 'Seguros');

// ---- finanzas: traspasos, fijos y alertas ----
const movs = [{ id: 'a', c: 'bbva', f: '2026-11-06', imp: -300, txt: 'REVOLUT**1' }, { id: 'b', c: 'rev', f: '2026-11-06', imp: 300, txt: 'Top-up' }, { id: 'c', c: 'bbva', f: '2026-11-07', imp: -12, txt: 'X' }];
{ const s = FZ.traspasosInternos(movs); if (s.has('a') && s.has('b') && !s.has('c')) ok++; else fallo('traspasos internos', ['a', 'b'], [...s]); }
for (const [t, esp] of [[{ txt: 'To EUR', imp: -999, cod: 'TRANSFER' }, false], [{ txt: 'To USD', imp: -50, cod: 'EXCHANGE' }, true], [{ txt: 'Payment from Samuel', imp: 999, cod: 'TOPUP' }, true], [{ txt: 'Personal loan', imp: 2000, cod: 'LOAN' }, true], [{ txt: 'Credit card repayment', imp: -15 }, false], [{ txt: 'MERCADONA', imp: -20 }, false]])
  if (FZ.noCuenta(t) === esp) ok++; else fallo('noCuenta: ' + t.txt, esp, !esp);
const gastos = [];
let n = 0; const g = (c, imp, f, cat = 'Suscripciones') => gastos.push({ id: 'g' + (n++), concepto: c, importe: imp, fecha: f, categoria: cat });
for (const [m, p] of [['09', 12.99], ['10', 12.99], ['11', 12.99], ['12', 13.99]]) g('Netflix', p, `2026-${m}-03`);
for (const m of ['09', '10', '11']) { g('Hipoteca ING', 647.93, `2026-${m}-01`, 'Vivienda'); g('Hipoteca ING', 7.11, `2026-${m}-01`, 'Vivienda'); }
g('Amazon', 24.99, '2026-10-14', 'Compras'); g('Amazon', 27.5, '2026-11-13', 'Compras');
const fijos = FZ.detectaFijos(gastos, {}, '2026-12-10');
const nombres = fijos.map(f => f.nombre).sort();
if (JSON.stringify(nombres) === JSON.stringify(['Hipoteca ING', 'Netflix'])) ok++; else fallo('fijos detectados', ['Hipoteca ING', 'Netflix'], nombres);
const hip = fijos.find(f => f.nombre === 'Hipoteca ING');
if (hip && Math.abs(hip.importe - 655.04) < .01) ok++; else fallo('hipoteca sumada por mes', 655.04, hip?.importe);
const tipos = FZ.alertasGastos(gastos, fijos, '2026-12-10').map(a => a.tipo).sort();
if (tipos.includes('sube') && tipos.includes('falta')) ok++; else fallo('alertas (subida de Netflix y hipoteca que no llega)', ['falta', 'sube'], tipos);

console.log(`\n${ok} bien · ${mal} mal`);
process.exit(mal ? 1 : 0);
