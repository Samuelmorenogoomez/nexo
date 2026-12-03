// Nexo · intérprete de órdenes en español (sin IA).
// Convierte frases como «cena con Ana el viernes a las 9» o «gasto 12,50 gasolina»
// en una acción. Funciona igual en el navegador (window.NexoParser) y en Node (pruebas).
(function (root) {
  'use strict';

  const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30 };
  const NUMRX = '(\\d{1,2}|una|uno|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)';
  const num = s => (s == null ? null : /^\d+$/.test(s) ? +s : NUM[s] ?? null);

  // Por orden: gana la primera categoría con una palabra que encaje (lo específico va antes que lo general)
  const CATEGORIAS = {
    Vivienda: ['hipoteca', 'hipotecario', 'prestamo hipotecario', 'alquiler', 'comunidad de propietarios', 'comunidad', 'inmobiliaria'],
    Coche: ['bmw', 'bmw bank', 'leasing', 'renting', 'gasolineras', 'gasolinera', 'estaciones de servicio', 'estacion de servicio', 'est serv', 'e s', 'carburantes', 'carburante', 'combustibles', 'peajes', 'aparcamientos', 'gasolina', 'gasoil', 'diesel', 'combustible', 'repostar', 'repsol', 'cepsa', 'moeve', 'galp', 'bp', 'shell', 'petronor', 'plenoil', 'ballenoil', 'petroprix', 'disa', 'avia', 'q8', 'campsa', 'meroil', 'esclatoil', 'parking', 'aparcamiento', 'peaje', 'via t', 'itv', 'taller', 'neumaticos', 'norauto', 'midas', 'coche', 'moto', 'lavado'],
    'Préstamos': ['prestamo', 'financiacion', 'financiera', 'cofidis', 'cetelem', 'caixabank payments', 'consumer finance', 'santander consumer', 'credito', 'aplazado', 'repayment'],
    Seguros: ['seguro', 'seguros', 'segurcaixa', 'prima seguro', 'prima', 'mapfre', 'mutua', 'axa', 'allianz', 'linea directa', 'generali', 'zurich', 'sanitas', 'adeslas', 'asisa', 'dkv', 'reale', 'pelayo', 'verti'],
    Suministros: ['suministros', 'telecomunicaciones', 'luz', 'agua', 'gas', 'electricidad', 'energia', 'endesa energia', 'iberdrola', 'endesa', 'energia xxi', 'som energia', 'octopus', 'lucera', 'factor energia', 'curenergia', 'baser', 'naturgy', 'holaluz', 'totalenergies', 'internet', 'fibra', 'telefonia', 'movistar', 'vodafone', 'orange', 'digi', 'jazztel', 'pepephone', 'lowi', 'simyo', 'masmovil', 'yoigo', 'canal de isabel'],
    Suscripciones: ['netflix', 'spotify', 'hbo', 'hbo max', 'disney', 'prime video', 'amazon prime', 'youtube', 'icloud', 'apple com bill', 'google one', 'google storage', 'chatgpt', 'openai', 'dazn', 'movistar plus', 'filmin', 'crunchyroll', 'audible', 'kindle unlimited', 'game pass', 'playstation plus', 'nintendo online', 'patreon', 'suscripcion'],
    Supermercado: ['supermercados', 'supermercado', 'alimentacion', 'mercadona', 'carrefour', 'lidl', 'aldi', 'alcampo', 'eroski', 'ahorramas', 'consum', 'hipercor', 'bm supermercados', 'gadis', 'mas y mas', 'bonpreu', 'condis', 'froiz', 'spar', 'coviran', 'fruteria', 'carniceria', 'panaderia', 'pescaderia'],
    Restaurantes: ['restaurantes', 'restaurante', 'hosteleria', 'cafeterias', 'cafeteria', 'bares', 'bar', 'cafe', 'cafes', 'cena', 'comida', 'almuerzo', 'desayuno', 'menu', 'tapas', 'cerveza', 'cervezas', 'pizza', 'burger', 'hamburguesa', 'kebab', 'sushi', 'mcdonalds', 'burger king', 'telepizza', 'starbucks', 'kfc', 'goiko', 'vips', 'glovo', 'just eat', 'uber eats', 'deliveroo'],
    Transporte: ['transportes', 'taxi', 'uber', 'cabify', 'bolt', 'metro', 'bus', 'autobus', 'emt', 'tren', 'cercanias', 'renfe', 'abono transporte', 'bicimad', 'patinete'],
    Viajes: ['hotel', 'hoteles', 'booking', 'airbnb', 'vuelo', 'avion', 'ryanair', 'vueling', 'iberia', 'air europa', 'easyjet', 'aeropuerto', 'viaje', 'hostal', 'edreams', 'alsa'],
    Salud: ['farmacias', 'farmacia', 'parafarmacia', 'clinica', 'hospital', 'medico', 'medicinas', 'dentista', 'dental', 'fisio', 'fisioterapia', 'optica', 'gafas', 'psicologo', 'analisis'],
    Deporte: ['gimnasio', 'gym', 'basic fit', 'basic-fit', 'mcfit', 'altafit', 'vivagym', 'decathlon', 'padel', 'deporte', 'deportes', 'piscina', 'crossfit'],
    'Cuidado personal': ['peluqueria', 'barberia', 'barbero', 'estetica', 'perfumeria', 'druni', 'primor', 'sephora', 'manicura', 'cosmetica'],
    'Tecnología': ['mediamarkt', 'media markt', 'pccomponentes', 'fnac', 'worten', 'apple store', 'electronica', 'informatica', 'xiaomi', 'cascos', 'cargador', 'ordenador'],
    Ropa: ['ropa', 'zapatillas', 'zapatos', 'camiseta', 'pantalon', 'pantalones', 'chaqueta', 'abrigo', 'zara', 'primark', 'pull', 'bershka', 'stradivarius', 'massimo dutti', 'mango', 'springfield', 'jd sports', 'foot locker', 'nike', 'adidas', 'kiabi', 'shein'],
    Compras: ['compras a distancia', 'grandes almacenes', 'el corte ingles', 'paypal', 'amazon', 'amzn', 'aliexpress', 'temu', 'ikea', 'leroy', 'bricomart', 'tienda'],
    Ocio: ['espectaculos', 'ocio', 'videojuegos', 'k4g', 'g2a', 'instant gaming', 'eneba', 'twitch', 'cine', 'cines', 'juego', 'juegos', 'steam', 'playstation', 'xbox', 'nintendo', 'concierto', 'copas', 'copa', 'fiesta', 'discoteca', 'entradas', 'entrada', 'ticketmaster', 'libro', 'libros', 'manga', 'escape room', 'bolera', 'museo'],
    Mascotas: ['veterinario', 'veterinaria', 'kiwoko', 'tiendanimal', 'mascota', 'perro', 'gato', 'pienso'],
    'Educación': ['academia', 'curso', 'cursos', 'universidad', 'matricula', 'udemy', 'colegio', 'clases', 'formacion', 'papeleria'],
    Regalos: ['regalo', 'regalos', 'floristeria', 'flores'],
    'Bizum y personas': ['bizum'],
    'Impuestos y comisiones': ['hacienda', 'aeat', 'agencia tributaria', 'ibi', 'impuesto', 'multa', 'dgt', 'tasa', 'comision', 'comisiones', 'ayuntamiento', 'seguridad social', 'notaria', 'gestoria'],
  };
  const PALABRAS_EVENTO = /\b(cita|reunion|quedada|quedo|quedamos|cumple|cumpleanos|evento|viaje|vuelo|partido|examen|dentista|medico|medica|entrevista|boda|concierto|cena con|comida con|clase|curso|vacaciones)\b/;

  const sinTildes = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const sumaDias = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() + n); return x; };
  const lunesDe = d => sumaDias(d, -((d.getDay() + 6) % 7));
  const capital = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

  function categoria(textoBajo) {
    for (const [cat, ps] of Object.entries(CATEGORIAS))
      for (const p of ps) if (new RegExp('\\b' + p + '\\b').test(textoBajo)) return cat;
    return 'Otros';
  }

  // Busca regex en «bajo», devuelve el match y tapa ese trozo para que no salga en el título.
  function crearLector(original) {
    const orig = original.normalize('NFC');
    let bajo = sinTildes(orig.toLowerCase());
    const tapado = Array(orig.length).fill(false);
    return {
      orig,
      get bajo() { return bajo; },
      busca(rx) {
        const m = rx.exec(bajo);
        if (!m) return null;
        for (let i = m.index; i < m.index + m[0].length; i++) tapado[i] = true;
        bajo = bajo.slice(0, m.index) + ' '.repeat(m[0].length) + bajo.slice(m.index + m[0].length);
        return m;
      },
      resto() {
        let s = '';
        for (let i = 0; i < orig.length; i++) s += tapado[i] ? ' ' : orig[i];
        return s;
      },
    };
  }

  // Limpia el título: espacios, conectores sueltos en los bordes y signos.
  const BORDE = /^(el|la|los|las|a|al|de|del|en|para|que|y|con|por|sobre|hacia|este|esta|unos?|unas?|me|se|lo|le|hoy)$/i;
  function limpia(s) {
    let ps = s.replace(/[¿?¡!:;"]+/g, ' ').replace(/\s*,\s*/g, ', ').split(/\s+/).filter(Boolean);
    const quita = p => BORDE.test(sinTildes(p.replace(/,$/, '')));
    while (ps.length && (quita(ps[0]) || ps[0] === ',')) ps.shift();
    while (ps.length && (quita(ps[ps.length - 1]) || ps[ps.length - 1] === ',')) ps.pop();
    return ps.join(' ').replace(/,$/, '').trim();
  }

  // ---- fechas ----
  function leeFecha(L, ahora) {
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    let m;
    if ((m = L.busca(/\bpasado manana\b/))) return sumaDias(hoy, 2);
    if ((m = L.busca(/\bmanana\b/))) return sumaDias(hoy, 1);
    if ((m = L.busca(/\banteayer\b/))) return sumaDias(hoy, -2);
    if ((m = L.busca(/\bayer\b/))) return sumaDias(hoy, -1);
    if ((m = L.busca(/\b(?:para )?hoy\b/))) return hoy;
    if ((m = L.busca(/\b(?:dentro de|en) (\d+|una?|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta) (dias?|semanas?|mes(?:es)?)\b/))) {
      const n = num(m[1]) ?? 1;
      if (m[2].startsWith('dia')) return sumaDias(hoy, n);
      if (m[2].startsWith('semana')) return sumaDias(hoy, 7 * n);
      const x = new Date(hoy); x.setMonth(x.getMonth() + n); return x;
    }
    if ((m = L.busca(/\b(?:(el|este|esta|el proximo|el siguiente) )?(lunes|martes|miercoles|jueves|viernes|sabado|domingo)( que viene| proximo| de la semana que viene)?\b/))) {
      const dest = DIAS.indexOf(m[2]);
      let n = (dest - hoy.getDay() + 7) % 7;
      if (n === 0 && m[1] !== 'este' && m[1] !== 'esta') n = 7;
      if (m[3] && m[3].includes('semana que viene')) n = (dest + 6) % 7 + 7 - (hoy.getDay() + 6) % 7;
      return sumaDias(hoy, n);
    }
    if ((m = L.busca(/\b(?:el )?(?:dia )?(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?: de(?:l)? (\d{4}))?\b/))) {
      const mes = m[2] === 'setiembre' ? 8 : MESES.indexOf(m[2]);
      let anio = m[3] ? +m[3] : hoy.getFullYear();
      let d = new Date(anio, mes, +m[1]);
      if (!m[3] && d < sumaDias(hoy, -60)) d = new Date(anio + 1, mes, +m[1]);
      return d;
    }
    if ((m = L.busca(/\b(?:el )?(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/))) {
      let anio = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : hoy.getFullYear();
      let d = new Date(anio, +m[2] - 1, +m[1]);
      if (!m[3] && d < sumaDias(hoy, -60)) d = new Date(anio + 1, +m[2] - 1, +m[1]);
      return d;
    }
    if ((m = L.busca(/\bel (?:dia )?(\d{1,2})\b(?! ?(?:€|euros?|eur\b|h\b|:))/))) {
      const dia = +m[1];
      if (dia >= 1 && dia <= 31) {
        let d = new Date(hoy.getFullYear(), hoy.getMonth(), dia);
        if (d < hoy) d = new Date(hoy.getFullYear(), hoy.getMonth() + 1, dia);
        return d;
      }
    }
    if ((m = L.busca(/\b(?:este )?(?:fin de semana|finde)\b/))) return sumaDias(hoy, (6 - hoy.getDay() + 7) % 7);
    if ((m = L.busca(/\b(?:la semana que viene|la proxima semana)\b/))) return sumaDias(lunesDe(hoy), 7);
    return null;
  }

  // ---- horas ----
  function leePeriodo(L) {
    const m = L.busca(/\b(?:de|por) la (manana|tarde|noche)\b|\bde madrugada\b|\besta (manana|tarde|noche)\b/);
    if (!m) return null;
    return { p: m[1] || m[2] || 'madrugada', hoy: !!m[2] };
  }

  function leeHora(L, periodo, noche) {
    let m;
    const ajusta = (h, mi, conPeriodo = true) => {
      if (h == null || h > 24 || mi > 59) return null;
      if (conPeriodo && periodo) {
        if ((periodo === 'tarde' || periodo === 'noche') && h < 12) h += 12;
        if (periodo === 'noche' && h === 24) h = 0;
        if ((periodo === 'manana' || periodo === 'madrugada') && h === 12) h = 0;
      } else if (conPeriodo && ((h >= 1 && h <= 7) || (noche && h >= 8 && h <= 11))) h += 12; // nadie queda a las 3 de la madrugada; «cena a las 9» es de noche
      return `${pad(h % 24)}:${pad(mi)}`;
    };
    const minutosDe = (x, menos) => (x === 'media' ? 30 : x === 'cuarto' ? (menos ? -15 : 15) : 0);

    // de 10 a 12 / de 17:00 a 19:30
    if ((m = L.busca(new RegExp('\\bde ' + NUMRX + '(?:[:.h](\\d{2}))? a ' + NUMRX + '(?:[:.h](\\d{2}))?(?: ?h(?:oras)?)?\\b')))) {
      const ini = ajusta(num(m[1]), +(m[2] || 0));
      let fin = ajusta(num(m[3]), +(m[4] || 0));
      if (ini && fin && fin <= ini && +fin.slice(0, 2) + 12 < 24) fin = `${pad(+fin.slice(0, 2) + 12)}${fin.slice(2)}`;
      return { hora: ini, fin };
    }
    if ((m = L.busca(new RegExp('\\b(?:a|sobre|hacia|para|desde) las? ' + NUMRX + '(?:[:.h](\\d{2}))?(?: ?h(?:oras)?)?(?: y (media|cuarto)| menos (cuarto))?(?: ?(am|pm))?\\b')))) {
      let h = num(m[1]), mi = +(m[2] || 0);
      if (m[3]) mi = minutosDe(m[3]);
      if (m[4]) { h -= 1; mi = 45; }
      if (m[5]) { if (m[5] === 'pm' && h < 12) h += 12; if (m[5] === 'am' && h === 12) h = 0; return { hora: ajusta(h, mi, false) }; }
      return { hora: ajusta(h, mi) };
    }
    if ((m = L.busca(/\b(\d{1,2}):(\d{2})\b/))) return { hora: ajusta(+m[1], +m[2], !!periodo) };
    if ((m = L.busca(/\b(\d{1,2}) ?(am|pm)\b/))) { let h = +m[1]; if (m[2] === 'pm' && h < 12) h += 12; if (m[2] === 'am' && h === 12) h = 0; return { hora: ajusta(h, 0, false) }; }
    if ((m = L.busca(/\b(\d{1,2}) ?h(?:rs?)?\b/))) return { hora: ajusta(+m[1], 0, !!periodo) };
    if ((m = L.busca(/\b(?:a )?mediodia\b/))) return { hora: '14:00' };
    if ((m = L.busca(/\b(?:a )?medianoche\b/))) return { hora: '00:00' };
    if (periodo) return { hora: { manana: '10:00', tarde: '17:00', noche: '21:00', madrugada: '03:00' }[periodo], aproximada: true };
    return null;
  }

  function leeDuracion(L) {
    const m = L.busca(/\b(?:durante|por|de) (\d+|una?|dos|tres|cuatro|media) (horas?|minutos?|min|hora y media)\b/);
    if (!m) return null;
    const n = m[1] === 'media' ? 0.5 : num(m[1]) ?? 1;
    if (m[2] === 'hora y media') return 90;
    return m[2].startsWith('hora') ? Math.round(n * 60) : n;
  }

  // ---- importes ----
  function leeImporte(L, obligatorioMoneda) {
    let m;
    if ((m = L.busca(/(\d+(?:[.,]\d{1,2})?) ?(?:€|euros?|eur\b|pavos|eurazos)(?: con (\d{1,2})(?: centimos)?)?/))) {
      let v = parseFloat(m[1].replace(',', '.'));
      if (m[2]) v += +m[2] / 100;
      return Math.round(v * 100) / 100;
    }
    if ((m = L.busca(/€ ?(\d+(?:[.,]\d{1,2})?)/))) return parseFloat(m[1].replace(',', '.'));
    if (obligatorioMoneda) return null;
    if ((m = L.busca(/(?:^|\s)(\d+(?:[.,]\d{1,2})?)(?=\s|$)/))) return parseFloat(m[1].replace(',', '.'));
    return null;
  }

  // ---- periodos para consultas ----
  function periodo(bajo, ahora) {
    const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const r = (a, b, etiqueta) => ({ desde: iso(a), hasta: iso(b), etiqueta });
    if (/\bpasado manana\b/.test(bajo)) return r(sumaDias(hoy, 2), sumaDias(hoy, 2), 'pasado mañana');
    if (/\bmanana\b/.test(bajo) && !/\bde la manana\b/.test(bajo)) return r(sumaDias(hoy, 1), sumaDias(hoy, 1), 'mañana');
    if (/\bayer\b/.test(bajo)) return r(sumaDias(hoy, -1), sumaDias(hoy, -1), 'ayer');
    if (/\b(semana que viene|proxima semana)\b/.test(bajo)) return r(sumaDias(lunesDe(hoy), 7), sumaDias(lunesDe(hoy), 13), 'la semana que viene');
    if (/\b(semana pasada)\b/.test(bajo)) return r(sumaDias(lunesDe(hoy), -7), sumaDias(lunesDe(hoy), -1), 'la semana pasada');
    if (/\b(fin de semana|finde)\b/.test(bajo)) { const s = sumaDias(hoy, (6 - hoy.getDay() + 7) % 7); return r(hoy.getDay() === 0 ? hoy : s, hoy.getDay() === 0 ? hoy : sumaDias(s, 1), 'el fin de semana'); }
    if (/\bsemana\b/.test(bajo)) return r(lunesDe(hoy), sumaDias(lunesDe(hoy), 6), 'esta semana');
    if (/\bmes pasado\b/.test(bajo)) return r(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1), new Date(hoy.getFullYear(), hoy.getMonth(), 0), 'el mes pasado');
    if (/\b(mes que viene|proximo mes)\b/.test(bajo)) return r(new Date(hoy.getFullYear(), hoy.getMonth() + 1, 1), new Date(hoy.getFullYear(), hoy.getMonth() + 2, 0), 'el mes que viene');
    if (/\bmes\b/.test(bajo)) return r(new Date(hoy.getFullYear(), hoy.getMonth(), 1), new Date(hoy.getFullYear(), hoy.getMonth() + 1, 0), 'este mes');
    if (/\b(ano|año)\b/.test(bajo)) return r(new Date(hoy.getFullYear(), 0, 1), new Date(hoy.getFullYear(), 11, 31), 'este año');
    const L = crearLector(bajo);
    const f = leeFecha(L, ahora);
    if (f) return r(f, f, null);
    return null;
  }

  // ---- varias órdenes en una frase: «apunta 12 de cena y recuérdame llamar a mamá mañana» ----
  const VERBOS_ORDEN = '(?:recuerdame|recuerda|apunta|apuntame|anota|anade|añade|pon|ponme|crea|creame|tengo que|hay que|nota|gasto|gaste|he gastado|pague|compra|comprar|borra|quita|elimina|cancela|avisame|cita|evento|tarea|nuevo habito|he hecho|he entrenado|ingreso|cobre)';
  function divide(texto) {
    const orig = String(texto || '').normalize('NFC'), bajo = sinTildes(orig.toLowerCase());
    const rx = new RegExp('\\s*(?:;|\\.\\s+|\\by luego\\b|\\by despues\\b|\\by ademas\\b|,?\\s+y (?=' + VERBOS_ORDEN + '\\b)|,\\s+(?=' + VERBOS_ORDEN + '\\b))\\s*', 'g');
    const partes = []; let ini = 0, m;
    while ((m = rx.exec(bajo))) { if (m.index > ini) partes.push(orig.slice(ini, m.index)); ini = m.index + m[0].length; if (!m[0].length) rx.lastIndex++; }
    partes.push(orig.slice(ini));
    const limpias = partes.map(p => p.trim()).filter(p => p.length > 1);
    // si un trozo no se entiende solo, mejor no partir
    return limpias.length > 1 && limpias.every(p => interpreta(p)) ? limpias : [orig.trim()];
  }

  // ---- quitar la parte de la orden del título ----
  // «créame una tarea que sea X», «hazme un evento de X», «quiero que me pongas un recordatorio para X» → «X»
  const RX_PREFIJO = /^\s*(?:(?:oye|nexo|por favor)[,\s]+)*(?:(?:quiero|necesito|me gustaria|puedes)\s+(?:que\s+)?(?:me\s+)?)?(?:(crea(?:r|me|s)?|creame|hazme|haz|hacer|pon(?:me|er|gas)?|anade(?:me)?|anadir|apunta(?:me|r)?|anota(?:me|r)?|agrega(?:me|r)?|mete(?:me|r)?|programa(?:me|r)?|guarda(?:me|r)?|recuerdame|avisame)\s+)?(?:(?:un|una|el|la|nuevo|nueva|otra|otro)\s+)*(tareas?|eventos?|citas?|recordatorios?|avisos?|alarmas?|habitos?|pendientes?|rutinas?)?\s*(?:(?:que sea|que diga|que ponga|llamad[oa]|con el nombre|de|para|sobre)\s+|:\s*)?/;
  function quitaPrefijo(t) {
    const bajo = sinTildes(String(t).toLowerCase());
    const m = RX_PREFIJO.exec(bajo);
    if (m && !m[1] && /^cita/.test(m[2] || '')) return t;   // «cita médico…» sin verbo: «cita» es parte del título
    if (!m || (!m[1] && !m[2])) { const r = String(t).replace(/^\s*(?:(?:que sea|que diga|que ponga|:)\s*)+/i, ''); return r !== t && r.trim() ? capital(r.trim()) : t; }   // solo si había verbo («créame») o tipo («tarea»)
    const resto = String(t).slice(m[0].length).trim().replace(/^(?:(?:que sea|que diga|que ponga|llamad[oa]|:)\s*)+/i, '');
    return resto ? capital(resto) : t;
  }

  // ---- recordatorios repetidos ----
  const DIA_NUM = { lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6, domingo: 7 };
  function leeRutina(original, b, ahora) {
    const DIAS_RX = '(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)';
    const RX_REP = new RegExp('\\b((?:un )?dia si,?(?: y)?,? (?:(?:un )?dia|otro) no|(?:en |a )?dias alternos|cada (?:dos|2|tres|3|cuatro|4|cinco|5|seis|6|siete|7|\\d{1,2}) dias|todos los dias|todas las (?:mananas|tardes|noches)|cada dia|a diario|diariamente|entre semana|de lunes a viernes|(?:los |cada )?fines? de semana|(?:todos )?los ' + DIAS_RX + '(?:(?:,| y| e) ?(?:los )?' + DIAS_RX + ')*|cada ' + DIAS_RX + '(?:(?:,| y) (?:cada )?' + DIAS_RX + ')*)\\b');
    const mr = RX_REP.exec(b);
    if (!mr) return null;
    const rep = mr[1];
    const tapa = [[mr.index, mr.index + mr[0].length]];
    let dias = [1, 2, 3, 4, 5, 6, 7], cada = null;
    const NUMS = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7 };
    if (/dia si|alternos/.test(rep)) cada = 2;
    else if (/^cada \S+ dias$/.test(rep)) { const n = rep.split(' ')[1]; cada = NUMS[n] || +n || 2; }
    else if (/entre semana|de lunes a viernes/.test(rep)) dias = [1, 2, 3, 4, 5];
    else if (/fines? de semana/.test(rep)) dias = [6, 7];
    else if (new RegExp(DIAS_RX).test(rep)) dias = [...new Set((rep.match(/lunes|martes|miercoles|jueves|viernes|sabado|domingo/g) || []).map(d => DIA_NUM[d]))].sort();
    const periodoDef = /mananas/.test(rep) ? 'manana' : /tardes/.test(rep) ? 'tarde' : /noches/.test(rep) ? 'noche' : null;

    // horas: «a las 10 de la mañana a las 15 de la tarde y a las 22:00», «a las 9, 14 y 21», «10:00 y 22:00»
    const HORA = '(\\d{1,2})(?:([:.h])(\\d{2}))?(?: ?h(?:oras)?)?(?: y (media|cuarto))?(?:\\s+(?:de la|por la) (manana|tarde|noche)|\\s+(de madrugada))?\\b';
    const rxIni = new RegExp('\\ba las?\\s+' + HORA + '|\\b(\\d{1,2}):(\\d{2})\\b', 'g');
    const rxSig = new RegExp('^\\s*(?:,|y|e)\\s*(?:a las?\\s+)?' + HORA);
    const horas = [];
    let fin = null;
    // horario «de 18 a 19», «de 17:30 a 18:30»: una sola cita con hora de inicio y de fin
    const mRango = /\bde (\d{1,2})(?:[:.h](\d{2}))? a (\d{1,2})(?:[:.h](\d{2}))?(?: ?h(?:oras)?)?(?:\s+(?:de la|por la) (manana|tarde|noche))?\b/.exec(b);
    if (mRango) {
      const aj = (h, conMin) => { const per = mRango[5] || periodoDef; if (per === 'tarde' || per === 'noche') return h < 12 ? h + 12 : h; if (!per && !conMin && h >= 1 && h <= 7) return h + 12; return h; };
      let h1 = aj(+mRango[1], !!mRango[2]), h2 = aj(+mRango[3], !!mRango[4]);
      if (h2 < h1 && h2 + 12 < 24) h2 += 12;
      if (h1 < 24 && h2 < 24) {
        horas.push(String(h1).padStart(2, '0') + ':' + (mRango[2] || '00'));
        fin = String(h2).padStart(2, '0') + ':' + (mRango[4] || '00');
        tapa.push([mRango.index, mRango.index + mRango[0].length]);
      }
    }
    const pasa = (x, off) => {
      let h = +x[off], mi = +(x[off + 2] || 0), conDosPuntos = x[off + 1] === ':';
      if (x[off + 3]) mi = x[off + 3] === 'media' ? 30 : 15;
      const per = x[off + 4] || (x[off + 5] ? 'madrugada' : periodoDef);
      if (per === 'tarde' || per === 'noche') { if (h < 12) h += 12; }
      else if (per === 'manana' || per === 'madrugada') { if (h === 12) h = 0; }
      else if (!conDosPuntos && h >= 1 && h <= 7) h += 12;   // «a las 3» suele ser por la tarde; «7:30» se deja tal cual
      if (h <= 23 && mi <= 59) horas.push(String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0'));
    };
    let x;
    while (!fin && (x = rxIni.exec(b))) {
      if (x[7] !== undefined) { horas.push(x[7].padStart(2, '0') + ':' + x[8]); tapa.push([x.index, x.index + x[0].length]); continue; }
      pasa(x, 1); tapa.push([x.index, x.index + x[0].length]);
      let fin = x.index + x[0].length, y;
      while ((y = rxSig.exec(b.slice(fin)))) { pasa(y, 1); tapa.push([fin, fin + y[0].length]); fin += y[0].length; }
      rxIni.lastIndex = fin;
    }
    // desde cuándo («desde mañana», «empezando el lunes»)
    let desde = null;
    const md = /\b(?:desde|empezando|a partir de)\s+(?:el |la |este |esta )?(hoy|manana|pasado manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|\d{1,2}(?: de [a-z]+)?)\b/.exec(b);
    if (md) { const f = leeFecha(crearLector(md[1]), ahora); if (f) desde = iso(f); tapa.push([md.index, md.index + md[0].length]); }

    // título: el resto, sin «quiero un aviso … que sea»
    let resto = '';
    for (let i = 0; i < original.length; i++) resto += tapa.some(([p, q]) => i >= p && i < q) ? ' ' : original[i];
    let titulo = quitaPrefijo(limpia(resto.replace(/\s+/g, ' ')))
      .replace(/^\s*(?:recu[eé]rdame|av[ií]same|acu[eé]rdate de)\b\s*(?:de |que |a )?/i, '');
    titulo = capital(limpia(quitaPrefijo(titulo)));
    if (!titulo) return null;
    // «todos los días leer» (sin hora ni salto de días) es más bien un hábito
    if (!horas.length && !cada && !/\b(tareas?|recordatorios?|avisos?|eventos?|pendientes?)\b/.test(b)) return dias.length === 7 ? { tipo: 'habito_nuevo', nombre: titulo } : null;
    return { tipo: 'rutina', titulo, horas: [...new Set(horas)].sort(), ...(fin ? { fin } : {}), dias, cada, desde: desde || iso(ahora) };
  }

  // ---- intención ----
  function interpreta(texto, ahora = new Date()) {
    const original = String(texto || '').trim();
    if (!original) return null;
    const b = sinTildes(original.toLowerCase()).replace(/\s+/g, ' ').trim();

    if (/^(?:(?:oye|nexo|por favor)[,\s]+)*(?:actualiza(?:r|me)?|refresca(?:r|me)?|sincroniza(?:r|me)?|recarga(?:r|me)?|lee(?:r|me)?|mira(?:r|me)?)\s+(?:el |los |las |la |mis |mi )?(?:banco|bancos|cuentas?|movimientos)\b/.test(b)) return { tipo: 'banco_leer' };
    if (/^(deshacer|deshaz|borra(?:r)? (?:lo )?ultimo|anula(?:r)?(?: lo ultimo)?|me he equivocado)\b/.test(b)) return { tipo: 'deshacer' };
    if (/^(ayuda|que (?:puedes|sabes) hacer|comandos|como funciona)\b/.test(b)) return { tipo: 'ayuda' };

    if (/^(buenos dias|buenas tardes|buenas noches|hola|hey|oye)( nexo)?[.!,]*$|^(dame el |el )?parte( del dia)?\b|^(resumen|informe) del dia\b|^ponme al dia\b|^que hay hoy\b|^como va el dia\b|^novedades\b/.test(b)) return { tipo: 'consulta', que: 'parte' };

    // cumpleaños: «el cumpleaños de Laura es el 20 de marzo», «Laura cumple años el 20/3», «cumple de mi madre el 5 de mayo de 1965»
    let mc;
    if ((mc = /^(?:apunta(?:me)?\s+|anade\s+|pon(?:me)?\s+)?(?:el\s+)?(?:cumpleanos|cumple)\s+(?:de\s+)?(.+?)\s+(?:es\s+|sera\s+|:\s*)?(?:el\s+)?(\d{1,2}(?:\s+de\s+[a-z]+(?:\s+de\s+\d{4})?|[\/-]\d{1,2}(?:[\/-]\d{2,4})?))\s*$/.exec(b)) ||
        (mc = /^(.+?)\s+cumple(?:\s+anos)?\s+(?:el\s+)?(\d{1,2}(?:\s+de\s+[a-z]+(?:\s+de\s+\d{4})?|[\/-]\d{1,2}(?:[\/-]\d{2,4})?))\s*$/.exec(b))) {
      const fe = /(\d{1,2})(?:\s+de\s+([a-z]+)(?:\s+de\s+(\d{4}))?|[\/-](\d{1,2})(?:[\/-](\d{2,4}))?)/.exec(mc[2]);
      const mes = fe[2] ? MESES.indexOf(fe[2] === 'setiembre' ? 'septiembre' : fe[2]) + 1 : +fe[4];
      const anio = fe[3] || (fe[5] ? (fe[5].length === 2 ? (+fe[5] > 30 ? '19' : '20') + fe[5] : fe[5]) : null);
      if (mes >= 1 && mes <= 12 && +fe[1] >= 1 && +fe[1] <= 31) {
        const ini = b.indexOf(mc[1]), nombre = original.slice(ini, ini + mc[1].length).replace(/^(?:de|del)\s+/i, '').trim();
        return { tipo: 'cumple', nombre: capital(nombre), fecha: String(mes).padStart(2, '0') + '-' + String(+fe[1]).padStart(2, '0'), ...(anio ? { anio: +anio } : {}) };
      }
    }
    if (/^(proximos )?cumpleanos( proximos)?$|^que cumpleanos\b|^cumples\b/.test(b)) return { tipo: 'consulta', que: 'cumples' };
    // «idea de regalo para Laura: unos auriculares»
    if ((mc = /^(?:apunta\s+(?:una\s+)?)?idea(?:s)? (?:de )?regalo (?:para|a) (.+?)\s*[:,]\s*(.+)$|^(?:apunta\s+(?:una\s+)?)?idea(?:s)? (?:de )?regalo (?:para|a) (\S+(?: \S+)?) (.+)$/.exec(b))) {
      const nom = mc[1] || mc[3], idea = mc[2] || mc[4];
      const i1 = b.indexOf(nom), i2 = b.lastIndexOf(idea);
      return { tipo: 'idea', nombre: capital(original.slice(i1, i1 + nom.length).trim()), idea: capital(original.slice(i2, i2 + idea.length).trim()) };
    }
    // «Venon pesa 4,2 kilos»
    if ((mc = /^(.+?)\s+(?:pesa|ha pesado|peso)\s+(\d+(?:[.,]\d+)?)\s*(?:kg|kilos?|kilogramos?)?\s*$/.exec(b))) {
      const i1 = b.indexOf(mc[1]);
      return { tipo: 'peso', nombre: capital(original.slice(i1, i1 + mc[1].length).replace(/^(?:mi|el|la)\s+/i, '').trim()), kg: parseFloat(mc[2].replace(',', '.')) };
    }
    // «nueva mascota Luna», «añade el coche BMW Serie 1», «ficha de la casa»
    if ((mc = /^(?:(?:crea(?:me)?|anade|nuev[oa]|apunta|pon(?:me)?)\s+(?:una?\s+|el\s+|la\s+|mi\s+)?(?:ficha\s+(?:de\s+)?(?:la\s+|el\s+|mi\s+)?)?|ficha\s+(?:de\s+)?(?:la\s+|el\s+|mi\s+)?)(mascota|perro|perra|gato|gata|coche|moto|vehiculo|casa|piso|vivienda)\b\s*(?:que se llama\s+|llamad[oa]\s+|:\s*)?(.*)$/.exec(b)) && !/\b(a las|manana|hoy|€|euros)\b/.test(b)) {
      const clase = /coche|moto|vehiculo/.test(mc[1]) ? 'coche' : /casa|piso|vivienda/.test(mc[1]) ? 'casa' : 'mascota';
      const i1 = mc[2] ? b.lastIndexOf(mc[2]) : -1;
      const nombre = i1 >= 0 ? capital(original.slice(i1, i1 + mc[2].length).trim()) : (clase === 'casa' ? 'Casa' : clase === 'coche' ? 'Coche' : 'Mascota');
      return { tipo: 'ficha_nueva', clase, nombre, ...(/perr[oa]/.test(mc[1]) ? { especie: 'Perro' } : /gat[oa]/.test(mc[1]) ? { especie: 'Gato' } : {}), ...(mc[1] === 'moto' ? { tipoV: 'Moto' } : mc[1] === 'coche' ? { tipoV: 'Coche' } : {}) };
    }

    // ---- llamar y WhatsApp ----
    let mx;
    if ((mx = /^(?:llama(?:me)?|marca|telefonea)\s+(?:a\s+|al\s+)?(.+?)\s*$/.exec(b)) && !/\b(a las|manana|hoy)\b/.test(b)) {
      const i = b.indexOf(mx[1]); return { tipo: 'llamar', nombre: capital(original.slice(i, i + mx[1].length).trim()) };
    }
    // WhatsApp: «manda un whatsap a Laura que llego tarde», «escribe un wasap a mamá: voy», «dile a Pedro que…», «whatsapp a mamá voy de camino»
    const WA = '(?:whats?\\s?app?s?|wh?ats?ap+|guasap+|wass?ap+|wsp|mensajes?|msg)';
    const VERBO_WA = '(?:dile|di|escribele|escribe(?:le|me)?|manda(?:le|me)?|envia(?:le|me)?|enviale|mandale|pon(?:le)?)';
    if ((mx = new RegExp('^' + VERBO_WA + '\\s+(?:un\\s+|una\\s+|otro\\s+)?(' + WA + '\\s+)?(?:a|al|para)\\s+(.+)$').exec(b)) && (mx[1] || /^(dile|di|escribele|escribe(?:le)?)\b/.test(b)) ||
        (mx = new RegExp('^()' + WA + '\\s+(?:a|al|para)\\s+(.+)$').exec(b))) {
      const i = b.lastIndexOf(mx[2]); let resto = original.slice(i, i + mx[2].length).trim();
      resto = resto.replace(new RegExp('^(.+?)\\s+por\\s+' + WA + '\\b', 'i'), '$1');          // «a Laura por whatsapp que…»
      const corte = /^(.+?)\s*(?::|,|\s+que\s+|\s+diciendo(?:le)?(?: que)?\s+)(.+)$/i.exec(resto);
      if (corte) return { tipo: 'whatsapp', nombre: capital(corte[1].trim()), texto: capital(corte[2].trim()) };
      return { tipo: 'whatsapp', junto: resto };                                              // la app separa nombre y mensaje con tus contactos
    }
    if (new RegExp('^' + VERBO_WA + '\\s+(?:un\\s+)?' + WA + '\\s*$').test(b)) return { tipo: 'whatsapp', junto: '' };
    if ((mx = /^(?:guarda(?:r)?|apunta|anota)?\s*(?:el\s+)?(?:telefono|numero|movil)\s+de\s+(.+?)\s+(?:es\s+)?(\+?[\d\s.-]{9,16})$/.exec(b)) ||
        (mx = /^(?:el\s+)?(?:telefono|numero|movil)\s+de\s+(.+?)\s+es\s+(\+?[\d\s.-]{9,16})$/.exec(b))) {
      const i1 = b.indexOf(mx[1]);
      return { tipo: 'contacto', nombre: capital(original.slice(i1, i1 + mx[1].length).trim()), tel: mx[2].replace(/[^\d+]/g, '') };
    }

    // ---- temporizadores y alarmas ----
    const DUR = '((?:\\d+(?:[.,]\\d+)?|una|uno|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|quince|veinte|treinta|cuarenta|cuarenta y cinco|media|medio|un cuarto de)\\b\\s*(?:segundos?|seg|minutos?|min|horas?|s|m|h)?\\b(?:\\s+y\\s+(?:media|\\d+\\s*(?:minutos?|min|segundos?)))?)';
    const durMs = t => {
      const NUMS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, 'cuarenta y cinco': 45 };
      if (/^media hora/.test(t) || /^media$/.test(t)) return 30 * 60e3;
      if (/^un cuarto de hora/.test(t)) return 15 * 60e3;
      if (/^hora y media/.test(t)) return 90 * 60e3;
      const m = /^(\d+(?:[.,]\d+)?|cuarenta y cinco|[a-z]+)\s*(segundos?|seg|s|minutos?|min|m|horas?|h)?(?:\s+y\s+(media|(\d+)\s*(minutos?|min|segundos?)))?/.exec(t);
      if (!m) return 0;
      const n = /^\d/.test(m[1]) ? parseFloat(m[1].replace(',', '.')) : NUMS[m[1]] || 0;
      const u = m[2] || 'min', base = /^h/.test(u) ? 3600e3 : /^s/.test(u) ? 1e3 : 60e3;
      let ms = n * base;
      if (m[3] === 'media') ms += base === 3600e3 ? 30 * 60e3 : 30e3;
      else if (m[4]) ms += +m[4] * (/^s/.test(m[5]) ? 1e3 : 60e3);
      return Math.round(ms);
    };
    const etiq = t => capital(limpia(String(t || '').replace(/^(?:para|de|que|por)\s+/i, '')));
    if ((mx = new RegExp('^(?:pon(?:me)?|crea|programa|activa|inicia)?\\s*(?:un|una|el)?\\s*(?:temporizador|cronometro|cuenta atras)\\s*(?:de\\s+)?' + DUR + '?\\s*(.*)$').exec(b)) && /temporizador|cronometro|cuenta atras/.test(b)) {
      const ms = mx[1] ? durMs(mx[1].trim()) : 0;
      if (ms > 0) { const i = mx[2] ? b.lastIndexOf(mx[2]) : -1; return { tipo: 'temporizador', ms, etiqueta: i >= 0 && mx[2].trim() ? etiq(original.slice(i, i + mx[2].length)) : '' }; }
    }
    if ((mx = new RegExp('^(?:avisame|recuerdame|dime algo|llamame)\\s+(?:dentro de|en)\\s+' + DUR + '(?:\\s+(?:de|para|que|a)\\s+(.+))?$').exec(b)) || (mx = new RegExp('^(?:en|dentro de)\\s+' + DUR + '\\s+(?:avisame|recuerdame)(?:\\s+(?:de|para|que)\\s+(.+))?$').exec(b))) {
      const ms = durMs(mx[1].trim());
      if (ms > 0) { const i = mx[2] ? b.lastIndexOf(mx[2]) : -1; return { tipo: 'temporizador', ms, etiqueta: i >= 0 ? etiq(original.slice(i, i + mx[2].length)) : '' }; }
    }
    if ((mx = /^(?:pon(?:me)?|crea|programa|activa)?\s*(?:una|la)?\s*alarma\s+(?:para\s+)?(?:a\s+las?|para las?)\s+(\d{1,2})(?:[:.h](\d{2}))?(?:\s+(?:de la|por la) (manana|tarde|noche))?(?:\s+(?:para|de|que)\s+(.+))?$/.exec(b))) {
      let h = +mx[1]; const mi = +(mx[2] || 0);
      if ((mx[3] === 'tarde' || mx[3] === 'noche') && h < 12) h += 12;
      if (h < 24 && mi < 60) { const i = mx[4] ? b.lastIndexOf(mx[4]) : -1; return { tipo: 'alarma', hora: String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0'), etiqueta: i >= 0 ? etiq(original.slice(i, i + mx[4].length)) : '' }; }
    }
    if (/^(?:cancela|quita|para|deten|borra|apaga)(?:r)?\s+(?:el|los|la|las|todos los|todas las)?\s*(?:temporizador(?:es)?|alarmas?|cuenta atras)\b/.test(b)) return { tipo: 'temporizador_fin' };
    if (/^(?:cuanto (?:le )?queda(?: al temporizador)?|cuanto falta(?: para el temporizador)?|como va el temporizador)\b/.test(b)) return { tipo: 'consulta', que: 'temporizador' };

    // ---- menú de la semana ----
    // «el lunes para cenar tortilla de patatas», «cena del viernes pizza», «menú: martes comida lentejas»
    if ((mx = /^(?:menu\s*:?\s*)?(?:(?:el|este|para el)\s+)?(lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy|manana|pasado manana)\s+(?:para\s+)?(?:la\s+|el\s+)?(comer|comida|cenar|cena|almorzar|almuerzo|desayunar|desayuno)\s*(?:hay|toca|sera|vamos a comer|:|,)?\s+(.+)$/.exec(b)) ||
        (mx = /^(?:menu\s*:?\s*)?(?:la\s+|el\s+)?(comida|cena|almuerzo|desayuno)\s+(?:del?|para el)\s+(lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy|manana)\s*(?:es|sera|:|,)?\s+(.+)$/.exec(b))) {
      let dia = mx[1], com = mx[2], plato = mx[3];
      if (/^(comida|cena|almuerzo|desayuno)$/.test(mx[1])) { com = mx[1]; dia = mx[2]; }
      const f = leeFecha(crearLector(dia === 'hoy' || /manana/.test(dia) ? dia : 'el ' + dia), ahora) || ahora;
      const comida = /cen/.test(com) ? 'cena' : /desay/.test(com) ? 'desayuno' : 'comida';
      const i = b.lastIndexOf(plato);
      return { tipo: 'menu', fecha: iso(f), comida, plato: capital(limpia(original.slice(i, i + plato.length))) };
    }
    if (/^(?:haz|pasa|anade|añade|mete)?\s*(?:la\s+)?(?:lista de la )?compra del menu\b|^(?:anade|añade|pasa)\s+(?:los ingredientes|lo que falta)\s+(?:del menu\s+)?a la compra\b/.test(b)) return { tipo: 'menu_compra' };
    if ((mx = /^(?:que|qué)\s+(?:hay de|toca de|como|ceno|cenamos|comemos|comere|cenare|hay para)\s*(comer|cenar|comida|cena)?\s*(hoy|manana|el \w+)?\??$/.exec(b)) && /(comer|cenar|ceno|cenamos|comemos|comere|cenare|comida|cena)/.test(b)) {
      const p = periodo(mx[2] || 'hoy', ahora);
      return { tipo: 'consulta', que: 'menu', ...(p || periodo('hoy', ahora)), comida: /cen/.test(b) ? 'cena' : /com/.test(b) ? 'comida' : null };
    }

    // borrar en bloque: «quita todas las tareas de Venon», «cancela la cita del dentista», «vacía la compra»
    const mb = /^(?:quiero |puedes |por favor )?(?:quita(?:r|me)?|borra(?:r|me)?|elimina(?:r|me)?|cancela(?:r|me)?|vacia(?:r)?|limpia(?:r)?|anula(?:r)?)\s+(?:todas?\s+|todos?\s+)?(?:las\s+|los\s+|la\s+|el\s+|mis\s+|lo\s+)?(tareas?|pendientes?|eventos?|citas?|recordatorios?|avisos?|alarmas?|repetidos?|notas?|gastos?|(?:lista de (?:la )?)?compras?|todo)?\b\s*(hechas|completadas|terminadas|tachadas)?\s*(?:(?:de|del|de la|con|que sean?|sobre|que pongan?|que digan?|llamad[oa]s?|lo de)\s+)?(.*)$/.exec(b);
    if (mb && (mb[1] || mb[3])) {
      const t = mb[1] || 'todo';
      const que = /^tarea|^pendiente/.test(t) ? 'tareas' : /^evento|^cita/.test(t) ? 'eventos' : /^recordatorio|^aviso|^alarma|^repetido/.test(t) ? 'rutinas' : /^nota/.test(t) ? 'notas' : /^gasto/.test(t) ? 'gastos' : /compra/.test(t) ? 'compra' : 'todo';
      const Lq = crearLector(original.slice(original.length - mb[3].length));
      const f = mb[3] ? leeFecha(Lq, ahora) : null;
      const q = limpia(Lq.resto()).replace(/^(?:la|el|los|las)\s+/i, '');
      return { tipo: 'borrar', que, q, fecha: f ? iso(f) : null, hechas: !!mb[2] };
    }

    // recordatorios repetidos: «todos los días a las 10, a las 15 y a las 22 dar de comer a Venon»
    const rut = leeRutina(original, b, ahora);
    if (rut) return rut;

    // tiempo, hábitos y resumen semanal
    if (/^(que tiempo|el tiempo|tiempo|va a llover|llovera|llueve|hace frio|hace calor|necesito paraguas|cojo paraguas|me llevo paraguas|que temperatura)\b/.test(b) || /\b(va a llover|llovera|paraguas)\b.*\?$/.test(b)) {
      const p = periodo(b, ahora);
      return { tipo: 'consulta', que: 'tiempo', ...(p || periodo('hoy', ahora)) };
    }
    if (/^(resumen|como va|como voy)( de)? (la|esta|mi) semana\b|^resumen semanal\b/.test(b)) return { tipo: 'consulta', que: 'semana' };
    let mh;
    if ((mh = /^(?:crea(?:r)? (?:un )?|nuevo |anade (?:un )?|añade (?:un )?)?habito(?: nuevo)?\s*[:,]?\s+(.+)$/.exec(b)) && /^(crea|crear|nuevo|anade|habito)/.test(b)) {
      const nombre = original.slice(original.length - mh[1].length).trim();
      return { tipo: 'habito_nuevo', nombre: capital(nombre) };
    }
    if (/^(mis habitos|habitos|rachas?)\b/.test(b) || /^(como voy|como llevo|que racha)( con| de| en)? /.test(b)) {
      const q = b.replace(/^(mis habitos|habitos|rachas?|como voy|como llevo|que racha)( con| de| en| llevo)?( el| la| los| las)?\s*/, '').replace(/\?$/, '').trim();
      return { tipo: 'consulta', que: 'habitos', q };
    }

    // consultas
    if (/^(mis |los |la )?(prevision|previsiones|gastos fijos|fijos|recibos|suscripciones|pagos previstos|proximos pagos)\b/.test(b)) return { tipo: 'consulta', que: 'prevision' };
    if (/^(mis )?(tareas|pendientes|gastos|ingresos|notas|agenda|eventos|lista de la compra)( pendientes| de .*| del? .*| esta .*| este .*| hoy| manana)?$/.test(b)) {
      const p = periodo(b, ahora), q = b.replace(/^mis /, '');
      if (/^(gastos|ingresos)/.test(q)) return { tipo: 'consulta', que: 'gastos', ...(p || periodo('mes', ahora)), categoria: null };
      if (/^(tareas|pendientes)/.test(q)) return { tipo: 'consulta', que: 'tareas', ...(p || {}) };
      if (/^notas/.test(q)) return { tipo: 'consulta', que: 'notas' };
      if (/^lista/.test(q)) return { tipo: 'consulta', que: 'compra' };
      return { tipo: 'consulta', que: 'agenda', ...(p || periodo('semana', ahora)) };
    }
    if (/^(que|cual|cuales|cuanto|cuanta|cuantos|cuantas|cuando|dime|resumen|muestrame|ensename|tengo algo|como voy|como va|agenda|lista)\b/.test(b) || /\?$/.test(b)) {
      const p = periodo(b, ahora);
      if (/\b(prevision|voy a gastar|gastare|gastos fijos|recibos|suscripciones|cuanto me van a cobrar)\b/.test(b)) return { tipo: 'consulta', que: 'prevision' };
      if (/\b(saldo|saldos)\b|\bcuanto (dinero|pasta) (tengo|me queda|hay)\b|\bcuanto tengo en (el|la|mi|mis) (banco|cuenta|cuentas)\b/.test(b)) return { tipo: 'consulta', que: 'saldo' };
      if (/\b(gast|gasto|gastado|dinero|pasta|llevo gastado|ingres)/.test(b)) {
        const cat = categoria(b);
        return { tipo: 'consulta', que: 'gastos', ...(p || periodo('mes', ahora)), categoria: cat !== 'Otros' ? cat : null };
      }
      if (/\b(tarea|tareas|pendiente|pendientes|tengo que hacer)\b/.test(b)) return { tipo: 'consulta', que: 'tareas', ...(p || {}) };
      if (/\bcompra\b/.test(b)) return { tipo: 'consulta', que: 'compra' };
      if (/\bnotas?\b/.test(b)) return { tipo: 'consulta', que: 'notas' };
      const mc = /^cuando (?:es|tengo|era|toca|hay)(?: el| la| mi| los| las)? (.+?)\??$/.exec(b);
      if (mc && !p) return { tipo: 'consulta', que: 'buscar', q: mc[1].trim() };
      return { tipo: 'consulta', que: 'agenda', ...(p || periodo('hoy', ahora)) };
    }

    // notas
    let m;
    if ((m = /^(nota|apunta(?:r)?|anota(?:r)?|idea|guarda(?:r)?)(?: (?:una )?nota)?(?: que)?\s*[:,]?\s+/.exec(b)) && !/\b(a|en) la (lista de la )?compra\b/.test(b) && !/(€|euros?\b)/.test(b) && !/^(?:apunta|anota)(?:r|me)? \d/.test(b)) {
      const t = original.slice(m[0].length).trim();
      if (m[1].startsWith('nota') || m[1].startsWith('idea') || !(leeFecha(crearLector(t), ahora))) return { tipo: 'nota', texto: capital(t) };
    }

    // lista de la compra
    if (/\b(a|en) la (?:lista de la )?compra\b/.test(b) || /^(comprar|compra:|lista de la compra:?|hay que comprar|falta|faltan)\s/.test(b)) {
      let t = original.normalize('NFC');
      const bb = sinTildes(t.toLowerCase());
      const rx = /\b(?:a|en) la (?:lista de la )?compra\b/;
      const mm = rx.exec(bb);
      if (mm) t = t.slice(0, mm.index) + t.slice(mm.index + mm[0].length);
      t = t.replace(/^\s*(añade|anade|añadir|apunta|apuntar|pon|poner|mete|meter|comprar|compra:|lista de la compra:?|hay que comprar|falta|faltan)\s*/i, '');
      const items = t.split(/\s*(?:,|\by\b|\be\b)\s*/i).map(limpia).filter(Boolean).map(capital);
      if (items.length) return { tipo: 'compra', items };
    }

    // ingresos
    if (/^(ingreso|ingresar|cobre|he cobrado|me han pagado|me pagaron|nomina|me ingresaron)\b/.test(b)) {
      const L = crearLector(original);
      L.busca(/^(ingreso|ingresar|cobre|he cobrado|me han pagado|me pagaron|nomina|me ingresaron)\b/);
      const importe = leeImporte(L, false);
      if (importe != null) {
        const f = leeFecha(L, ahora);
        const concepto = limpia(L.resto()) || (b.startsWith('nomina') ? 'Nómina' : 'Ingreso');
        return { tipo: 'ingreso', importe, concepto: capital(concepto), fecha: iso(f || ahora) };
      }
    }

    // gastos
    const verboGasto = /^(gasto|gastos|gaste|he gastado|pague|he pagado|me he gastado|me gaste|compre|he comprado|(?:apunta|anota)(?:r|me)?(?= \d))\b/;
    const conMoneda = /(\d(?:[.,]\d{1,2})? ?(?:€|euros?\b|eur\b|pavos)|€ ?\d)/.test(b);
    const empiezaNumero = /^\d+(?:[.,]\d{1,2})?\s+[a-zñ]/.test(b) && !/^\d{1,2} de /.test(b);
    // pagos a futuro: «tengo que pagar 300 € del seguro el 15 de enero», «pagaré 120 € de ITV el viernes»
    const verboFuturo = /^(?:(?:recuerdame|tengo que|hay que|voy a|debo|apunta(?:me)?(?: que)?(?: tengo que)?)\s+)?(?:pagar|pagare|abonar)\b(?:\s+(?:el|la|los|las))?/;
    const futuro = conMoneda && verboFuturo.test(b) && leeFecha(crearLector(original.replace(/\d+(?:[.,]\d{1,2})?\s?(?:€|euros?|eur)\b/gi, ' ')), ahora);
    if (futuro || verboGasto.test(b) || (conMoneda && !/^(recuerdame|recordar|avisame|tarea|tengo que|hay que|pagar)\b/.test(b)) || empiezaNumero) {
      const L = crearLector(original);
      L.busca(futuro ? verboFuturo : verboGasto);
      const importe = leeImporte(L, false);
      if (importe != null) {
        const f = leeFecha(L, ahora);
        let concepto = limpia(L.resto());
        const cat = categoria(sinTildes(concepto.toLowerCase()));
        return { tipo: 'gasto', importe, concepto: capital(concepto || cat), categoria: cat, fecha: iso(f || ahora) };
      }
    }

    // «he entrenado», «ya he llamado al fontanero», «hecho: gimnasio» → marcar hábito o tarea
    let mhe;
    if ((mhe = /^(?:(hoy|ayer|ya)\s+)?(?:he|ya he|hemos)\s+(.+)$|^(?:hecho|hecha|listo|lista)\s*[:,]?\s+(.+)$|^(?:(hoy|ayer|ya)\s+)?((?:fui|hice|entrene|corri|lei|medite|estudie|nade|llame|pague|termine|acabe|sali a correr)\b.*)$/.exec(b)) && !/\b(he|ya he|hemos) (quedado|reservado|pedido cita)\b/.test(b)) {
      if (mhe[4]) mhe[1] = mhe[4];
      const resto = mhe[2] || mhe[3] || mhe[5];
      const Lh = crearLector(resto);
      const f = leeFecha(Lh, ahora), h = leeHora(Lh, null, false);
      const hoyD = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
      if (!h && !(f && f > hoyD)) {
        const ayer = mhe[1] === 'ayer' || (f && f < hoyD);
        const fecha = ayer ? iso(f && f < hoyD ? f : sumaDias(hoyD, -1)) : iso(hoyD);
        return { tipo: 'hecho', texto: limpia(Lh.resto()) || resto, fecha };
      }
    }

    // recordatorios, tareas y eventos
    const L = crearLector(original);
    const recordatorio = !!L.busca(/^(recuerdame|recuerda(?:me)?|recordar|recordatorio|avisame|aviso|acuerdate de)( de| que| a)?\b/) || /\b(recordatorio|aviso|alarma|avisame|recuerdame)\b/.test(b);
    const tarea = !recordatorio && !!L.busca(/^(tarea|nueva tarea|pendiente|to ?do|apunta tarea|anade tarea|anadir tarea)\b:?|^(tengo que|hay que|debo)\b/);
    const quedada = !!L.busca(/^(he|hemos) quedado\b/);
    L.busca(/^(evento|nuevo evento|anade(?: un)? evento|anadir evento|crea(?:r)?(?: un)? evento|agenda(?:r)?|apunta)\b:?/);
    const per = leePeriodo(L);
    const fecha = leeFecha(L, ahora) || (per?.hoy ? new Date(ahora) : null);
    const noche = /\b(cena|cenar|copas?|fiesta|discoteca|concierto|cine|noche)\b/.test(L.bajo);
    const h = leeHora(L, per?.p || null, noche);
    const dur = leeDuracion(L);
    let titulo = capital(limpia(quitaPrefijo(limpia(L.resto()))));
    if (quedada) titulo = 'Quedada ' + (/^con\b/i.test(titulo) ? titulo.charAt(0).toLowerCase() + titulo.slice(1) : 'con ' + titulo);
    const bajoTitulo = sinTildes(titulo.toLowerCase());

    if (!titulo) return null;

    let fechaFinal = fecha;
    if (!fechaFinal && h?.hora) {
      const [hh, mm] = h.hora.split(':').map(Number);
      const yaPaso = hh * 60 + mm <= ahora.getHours() * 60 + ahora.getMinutes();
      fechaFinal = yaPaso ? sumaDias(ahora, 1) : ahora;
    }
    let fin = h?.fin || null;
    if (!fin && h?.hora && dur) {
      const [hh, mm] = h.hora.split(':').map(Number);
      const t = hh * 60 + mm + dur;
      fin = `${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}`;
    }

    // sin orden, sin fecha y sin verbo («leche», «idea para el viaje»): no se sabe qué es, mejor preguntar
    const verbo = /^\S+(?:ar|er|ir)(?:se|lo|la|le|los|las|les)?$/.test(bajoTitulo.split(' ')[0]);
    const duda = !tarea && !recordatorio && !fechaFinal && !h?.hora && !verbo ? { adivinada: true } : {};
    if (tarea || (recordatorio && !h?.hora) || (!fechaFinal && !PALABRAS_EVENTO.test(bajoTitulo)))
      return { tipo: 'tarea', titulo, fecha: fechaFinal ? iso(fechaFinal) : null, hora: h?.hora || null, ...duda };
    if (!fechaFinal) return { tipo: 'tarea', titulo, fecha: null, hora: null, ...duda };
    return { tipo: 'evento', titulo, fecha: iso(fechaFinal), hora: h?.hora || null, fin, aviso: recordatorio };
  }

  // ---- notificaciones del banco (llegan desde el móvil con MacroDroid) ----
  function numeroBanco(s) {
    s = s.replace(/\s/g, '');
    if (s.includes(',')) return parseFloat(s.replace(/\./g, '').replace(',', '.'));
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) return parseFloat(s.replace(/\./g, ''));
    return parseFloat(s);
  }
  function interpretaAviso(texto) {
    const orig = String(texto || '').replace(/\s+/g, ' ').trim();
    const b = sinTildes(orig.toLowerCase());
    if (/\b(saldo|oferta|promocion|gana|consigue|disponible|limite|sorteo|codigo|clave|verifica|inicia sesion|acceso)\b/.test(b) && !/\b(compra|pago|pagado|cargo|recibido|recibida|enviado|bizum)\b/.test(b)) return null;
    const NUMB = '(\\d{1,3}(?:[.\\s]\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
    const m = new RegExp('([+-−])?\\s*' + NUMB + '\\s*(?:€|eur\\b|euros?\\b)', 'i').exec(orig) || new RegExp('([+-−])?\\s*€\\s*' + NUMB, 'i').exec(orig);
    if (!m) return null;
    const importe = Math.round(numeroBanco(m[2]) * 100) / 100;
    if (!(importe > 0)) return null;
    const ingreso = m[1] === '+' || /\b(has recibido|recibido|recibida|recibiste|ingreso|abono|abonado|nomina|devolucion|reembolso|te han enviado|te ha enviado|te ha pagado|te han pagado|transferencia entrante)\b/.test(b);
    const gasto = m[1] === '-' || m[1] === '−' || /\b(compra|comprado|pago|pagado|pagaste|has pagado|cargo|cargado|has enviado|enviado|enviaste|retirada|reintegro|adeudo|recibo|domiciliacion|cobro|suscripcion)\b/.test(b);
    if (!ingreso && !gasto) return null;
    let concepto = null, c;
    const tras = /^\s*:?\s*([A-ZÁÉÍÓÚÑ0-9][A-ZÁÉÍÓÚÑ0-9 &'.*-]{2,30}[A-ZÁÉÍÓÚÑ0-9])(?=\s|$|[.,;])/.exec(orig.slice(m.index + m[0].length));
    const bonito = x => (x === x.toUpperCase() ? x.toLowerCase().replace(/(^|\s)\S/g, y => y.toUpperCase()) : x);
    if ((c = /bizum[^.]*?\b(?:a|de|para)\s+([A-ZÁÉÍÓÚÑa-záéíóúñ][^.,;:\n]{1,40}?)(?=\s+(?:por|con|el|concepto)\b|[.,;:]|$)/i.exec(orig))) concepto = 'Bizum · ' + bonito(c[1].trim());
    else if (tras && !/^(EN|CON|EL|DE|POR)\b/i.test(tras[1])) concepto = tras[1].trim();
    else if ((c = /\ben\s+([^\n.,;:]{2,40}?)(?=\s+(?:con|el|por|a las|desde|tarjeta)\b|\s+\d|[.,;:•·]|$)/i.exec(orig.slice(m.index)))) concepto = c[1].trim();
    else if ((c = /\ben\s+([^\n.,;:]{2,40}?)(?=\s+(?:con|el|por|a las|desde|tarjeta)\b|\s+\d|[.,;:•·]|$)/i.exec(orig))) concepto = c[1].trim();
    if (concepto && concepto === concepto.toUpperCase()) concepto = concepto.toLowerCase().replace(/(^|\s)\S/g, x => x.toUpperCase());
    if (!concepto) concepto = ingreso && !gasto ? 'Ingreso' : 'Pago con tarjeta';
    const tipo = ingreso && !(gasto && !/\b(has recibido|recibido|recibida|te han enviado|te ha enviado)\b/.test(b)) ? 'ingreso' : 'gasto';
    return { tipo, importe, concepto, categoria: tipo === 'gasto' ? categoria(sinTildes(concepto.toLowerCase())) : null };
  }

  // Concepto legible a partir del texto de un movimiento bancario («COMPRA TARJ. 5540XXXX1234 MERCADONA 28/11» → «Mercadona»)
  function limpiaBanco(texto) {
    const partes = String(texto || '').split(/\s*·\s*/).map(p => p
      .replace(/\b\d{4}[X*•·]{4,}\d{0,4}\b|[X*•]{4,}\d{2,4}/gi, ' ')
      .replace(/^\s*(compra|pago|cargo|abono|recibo|adeudo|transferencia|transf\.?|traspaso|bizum|reintegro|disposicion|devolucion)(\s+(con|en|de|a favor de|recibida de|emitida a|enviado a|recibido de|cajero|tarj(eta)?\.?|tarj\.?|movil|contactless|internacional|comercio|de tarjeta|sepa|inmediata|domiciliado|ordinaria|nomina))*\b[\s.:-]*/i, '')
      .replace(/\b\d{2}[\/.-]\d{2}([\/.-]\d{2,4})?\b|\b\d{6,}\b|\bES\d{2}[\d ]{10,}\b/gi, ' ')
      .replace(/\s+/g, ' ').replace(/^[\s.,:;-]+|[\s.,:;-]+$/g, '')
      .replace(/\s(s\.?a\.?|s\.?l\.?u?\.?|b\.?v\.?|ltd\.?|inc\.?)$/i, '').replace(/\s\d{3,4}$/, '').trim()).filter(p => p.length > 1);
    if (/\b(abono de )?nomina\b/i.test(sinTildes(String(texto)))) return 'Nómina';
    let s = (partes[0] || '')
      .replace(/^www\./i, '').replace(/\*[a-z0-9]{5,}$/i, '').replace(/\*/g, ' ').replace(/\.(com|es|eu|net)\b/gi, '')
      .replace(/,.*$/, '').replace(/\s+sucursal en\b.*$/i, '').replace(/\s(gmbh|s\.?a\.?|s\.?l\.?u?\.?|b\.?v\.?|ltd\.?|inc\.?|e\.?f\.?c\.?)$/i, '')
      .replace(/\s+/g, ' ').trim();
    if (!s) return 'Movimiento';
    if (s === s.toUpperCase()) s = s.toLowerCase().replace(/(^|[\s(])\S/g, x => x.toUpperCase());
    return s.slice(0, 60);
  }

  const api = { divide, interpreta, interpretaAviso, limpiaBanco, periodo, categoria, iso, sinTildes, CATEGORIAS: Object.keys(CATEGORIAS).concat('Otros') };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NexoParser = api;
})(typeof window !== 'undefined' ? window : globalThis);
