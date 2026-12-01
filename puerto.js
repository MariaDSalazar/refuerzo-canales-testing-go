'use strict';
// El puerto: muelles, camión, tráfico, drones y minimapa, dibujados en un lienzo. Todo es dibujo propio.
// Las posiciones de las vías se cuentan en tramos: (columna, fila); .5 es la mitad de un tramo.

const Puerto = (() => {
  const COLS = 7, FILAS = 5, S = 360, M = 200, R = 100, ACERA = 14;      // tramos, tamaño de tramo, margen, ancho de vía
  const ANCHO = M * 2 + S * COLS, ALTO = M * 2 + S * FILAS;
  const X = i => M + S * i, Y = j => M + S * j;
  // tipos: un color (edificio con nombre), 'agua' (dársena con barco), 'patio' (contenedores), 'banda' (cinta que lleva carga), 'grua'
  const LUGARES = { '3,2': ['Capitanía', '#EAAA00'], '1,1': ['Patio de contenedores', 'patio'], '6,0': ['Dársena norte', 'agua'], '6,1': ['Faro', '#6AD7E5'],
    '5,3': ['Aduana', '#910048'], '2,0': ['Banda 1', 'banda'], '0,3': ['Almacén', '#c46a2b'], '4,4': ['Taller de grúas', '#7a5a2a'], '4,0': ['Torre de control', '#6b4fa8'],
    '1,4': ['Control de calidad', '#002C71'], '6,4': ['Dársena sur', 'agua'], '2,3': ['Banda 2', 'banda'], '0,0': ['Depósito', 'patio'], '5,1': ['Grúa pórtico', 'grua'] };
  const CONT = ['#b8423d', '#3f7fbf', '#e08b3a', '#4f9a5f', '#c9a227', '#8a6fc0', '#2c7a8a'];
  let cv, cx, fondo = null, mini, mx, W = 0, H = 0, zoom = 1, raf = 0, antes = 0, corre = false, tiempo = 0;
  let cb = {}, marcas = [], carro, trafico = [], drones = [], fichas = [], ruta = null, choque = 0, avisoT = 0, bandas = [];
  const teclas = new Set(), palanca = { x: 0, y: 0, activa: false };

  // azar repetible: el puerto siempre es el mismo
  let semilla = 20261201;
  const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
  const entre = (a, b) => a + azar() * (b - a);

  /* ---------------- fondo (se dibuja una sola vez) ---------------- */
  function contenedor(c, x, y, w, h, color) {
    c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(x + 4, y + 4, w, h);
    c.fillStyle = color; c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2;
    const largo = w >= h;
    for (let k = 1; k < 7; k++) { c.beginPath(); if (largo) { c.moveTo(x + w * k / 7, y + 2); c.lineTo(x + w * k / 7, y + h - 2); } else { c.moveTo(x + 2, y + h * k / 7); c.lineTo(x + w - 2, y + h * k / 7); } c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  function barco(c, x, y, largo, ancho, ang) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(8, 10, largo / 2, ancho / 2, 0, 0, 7); c.fill();
    c.fillStyle = '#9b2f2f'; c.beginPath(); c.moveTo(-largo / 2, -ancho / 2); c.lineTo(largo / 2 - ancho * .6, -ancho / 2); c.quadraticCurveTo(largo / 2 + ancho * .2, 0, largo / 2 - ancho * .6, ancho / 2); c.lineTo(-largo / 2, ancho / 2); c.closePath(); c.fill();
    c.fillStyle = '#d7dde6'; c.fillRect(-largo / 2 + 6, -ancho / 2 + 6, largo - ancho * .9, ancho - 12);
    for (let k = 0, px = -largo / 2 + 14; px < largo / 2 - ancho * .9; px += 30, k++) for (let q = 0; q < 2; q++) contenedor(c, px, -ancho / 2 + 10 + q * (ancho - 20) / 2, 26, (ancho - 24) / 2, CONT[(k * 3 + q) % CONT.length]);
    c.fillStyle = '#f2f4f7'; c.fillRect(-largo / 2 + 4, -ancho / 2 + 8, 22, ancho - 16);
    c.restore();
  }
  function pintarFondo() {
    semilla = 20261201;
    fondo = document.createElement('canvas'); fondo.width = ANCHO; fondo.height = ALTO;
    const c = fondo.getContext('2d');
    // mar alrededor del puerto, con olas y barcos que esperan turno
    c.fillStyle = '#0b3554'; c.fillRect(0, 0, ANCHO, ALTO);
    c.strokeStyle = 'rgba(255,255,255,.16)'; c.lineWidth = 3;
    for (let k = 0; k < 260; k++) {
      const a = entre(0, ANCHO), b = entre(0, ALTO);
      c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + 10, b - 7, a + 20, b); c.quadraticCurveTo(a + 30, b + 7, a + 40, b); c.stroke();
    }
    barco(c, ANCHO * .28, 70, 300, 70, 0); barco(c, ANCHO * .72, ALTO - 64, 280, 66, Math.PI); barco(c, ANCHO - 72, ALTO * .45, 260, 64, Math.PI / 2);
    // el muelle: plataforma de concreto con borde amarillo
    const bx = X(0) - R / 2 - ACERA - 40, by = Y(0) - R / 2 - ACERA - 40, bw = S * COLS + R + ACERA * 2 + 80, bh = S * FILAS + R + ACERA * 2 + 80;
    c.fillStyle = '#56606d'; c.fillRect(bx, by, bw, bh);
    c.strokeStyle = '#EAAA00'; c.lineWidth = 8; c.setLineDash([36, 22]); c.strokeRect(bx + 6, by + 6, bw - 12, bh - 12); c.setLineDash([]);
    for (let k = 0; k < 40; k++) { const lado = k % 4, q = entre(.04, .96); const x = lado < 2 ? bx + q * bw : lado === 2 ? bx : bx + bw, y = lado < 2 ? (lado ? by + bh : by) : by + q * bh; c.fillStyle = '#20262f'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
    // vías del puerto
    c.fillStyle = '#2f3542';
    for (let i = 0; i <= COLS; i++) c.fillRect(X(i) - R / 2, Y(0) - R / 2, R, S * FILAS + R);
    for (let j = 0; j <= FILAS; j++) c.fillRect(X(0) - R / 2, Y(j) - R / 2, S * COLS + R, R);
    c.strokeStyle = '#d9b44a'; c.lineWidth = 3; c.setLineDash([18, 18]);
    for (let i = 0; i <= COLS; i++) for (let j = 0; j < FILAS; j++) { c.beginPath(); c.moveTo(X(i), Y(j) + R / 2 + 20); c.lineTo(X(i), Y(j + 1) - R / 2 - 20); c.stroke(); }
    for (let j = 0; j <= FILAS; j++) for (let i = 0; i < COLS; i++) { c.beginPath(); c.moveTo(X(i) + R / 2 + 20, Y(j)); c.lineTo(X(i + 1) - R / 2 - 20, Y(j)); c.stroke(); }
    c.setLineDash([]);
    // franjas de paso en los cruces
    c.fillStyle = 'rgba(234,170,0,.55)';
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= FILAS; j++) for (let k = -3; k <= 3; k++) {
      if (i < COLS) c.fillRect(X(i) + R / 2 + 4, Y(j) + k * 13 - 4, 12, 7);
      if (j < FILAS) c.fillRect(X(i) + k * 13 - 4, Y(j) + R / 2 + 4, 7, 12);
    }
    for (let i = 0; i < COLS; i++) for (let j = 0; j < FILAS; j++) cuadra(c, i, j);
    // reflectores del muelle
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= FILAS; j++) for (const [dx, dy] of [[-1, -1], [1, 1]]) {
      const x = X(i) + dx * (R / 2 + 7), y = Y(j) + dy * (R / 2 + 7), g = c.createRadialGradient(x, y, 2, x, y, 80);
      g.addColorStop(0, 'rgba(255,236,170,.42)'); g.addColorStop(1, 'rgba(255,236,170,0)');
      c.fillStyle = g; c.fillRect(x - 80, y - 80, 160, 160);
      c.fillStyle = '#fff4c8'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
    }
  }
  function cuadra(c, i, j) {
    const x = X(i) + R / 2 + ACERA, y = Y(j) + R / 2 + ACERA, t = S - R - ACERA * 2, [nombre, tipo] = LUGARES[`${i},${j}`] || ['', 'patio'];
    c.fillStyle = '#626c7a'; c.fillRect(x, y, t, t);
    if (tipo === 'agua') {
      c.fillStyle = '#145a82'; c.beginPath(); c.roundRect(x + 6, y + 6, t - 12, t - 12, 18); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 3;
      for (let k = 0; k < 7; k++) { const a = x + entre(20, t - 60), b = y + entre(20, t - 20); c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + 12, b - 8, a + 24, b); c.quadraticCurveTo(a + 36, b + 8, a + 48, b); c.stroke(); }
      barco(c, x + t / 2, y + t / 2 + 30, t - 60, 64, 0);
    } else if (tipo === 'patio') {
      for (let fila = 0; fila < 5; fila++) for (let col = 0; col < 3; col++) {
        if (azar() < .18) continue;
        contenedor(c, x + 14 + col * (t - 28) / 3, y + 14 + fila * (t - 28) / 5, (t - 28) / 3 - 10, (t - 28) / 5 - 12, CONT[Math.floor(azar() * CONT.length)]);
      }
    } else if (tipo === 'banda') {
      // dos cintas; las cajas que se mueven se dibujan en cada cuadro (bandas[])
      for (const q of [.3, .7]) {
        const by = y + t * q - 22;
        c.fillStyle = '#1b2027'; c.fillRect(x + 10, by, t - 20, 44);
        c.fillStyle = '#3a414d'; for (let u = x + 14; u < x + t - 14; u += 16) c.fillRect(u, by + 4, 9, 36);
        c.fillStyle = '#EAAA00'; c.fillRect(x + 10, by - 4, t - 20, 4); c.fillRect(x + 10, by + 44, t - 20, 4);
        bandas.push({ x: x + 14, y: by + 6, largo: t - 28, alto: 32, sentido: q < .5 ? 1 : -1 });
      }
    } else if (tipo === 'grua') {
      c.fillStyle = '#3d4552'; c.fillRect(x + 20, y + 10, 14, t - 20); c.fillRect(x + t - 34, y + 10, 14, t - 20);
      for (let k = 0; k < 4; k++) contenedor(c, x + 54, y + 30 + k * 58, t - 108, 44, CONT[(k + 2) % CONT.length]);
      c.fillStyle = '#EAAA00'; c.fillRect(x + 6, y + t / 2 - 26, t - 12, 52);
      c.strokeStyle = '#7a5800'; c.lineWidth = 3; for (let u = x + 16; u < x + t - 16; u += 26) { c.beginPath(); c.moveTo(u, y + t / 2 - 26); c.lineTo(u + 13, y + t / 2 + 26); c.stroke(); }
      c.fillStyle = '#20262f'; c.fillRect(x + t / 2 - 22, y + t / 2 - 18, 44, 36);
    } else {
      c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(x + 14, y + 14, t - 12, t - 12);
      c.fillStyle = tipo; c.fillRect(x + 6, y + 6, t - 12, t - 12);
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 4; c.strokeRect(x + 14, y + 14, t - 28, t - 28);
      c.fillStyle = 'rgba(255,255,255,.16)'; for (let u = x + 26; u < x + t - 30; u += 34) c.fillRect(u, y + 22, 20, 10);
    }
    if (nombre) {
      c.font = '800 25px Poppins, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      const w = Math.min(t - 8, c.measureText(nombre).width + 26), ny = tipo === 'agua' ? y + 44 : y + t / 2;
      c.fillStyle = 'rgba(6,14,32,.82)'; c.beginPath(); c.roundRect(x + t / 2 - w / 2, ny - 22, w, 44, 12); c.fill();
      c.fillStyle = '#fff'; c.fillText(nombre, x + t / 2, ny + 1, t - 24);
    }
  }

  /* ---------------- calles: por dónde se puede pasar y cómo llegar ---------------- */
  const LIM = R / 2 + ACERA - 13;
  const enV = x => { const i = Math.round((x - M) / S); return i >= 0 && i <= COLS && Math.abs(x - X(i)) <= LIM ? i : -1; };
  const enH = y => { const j = Math.round((y - M) / S); return j >= 0 && j <= FILAS && Math.abs(y - Y(j)) <= LIM ? j : -1; };
  const libre = (x, y) => x >= X(0) - LIM && x <= X(COLS) + LIM && y >= Y(0) - LIM && y <= Y(FILAS) + LIM && (enV(x) >= 0 || enH(y) >= 0);
  const pos = ([a, b]) => ({ x: X(a), y: Y(b) });
  // esquinas a las que se llega en línea recta desde un punto de la calle
  function esquinas(x, y) {
    const out = [], i = enV(x), j = enH(y);
    if (i >= 0) { const r = (y - M) / S; for (const q of [Math.floor(r), Math.ceil(r)]) if (q >= 0 && q <= FILAS) out.push([i, q]); }
    if (j >= 0) { const r = (x - M) / S; for (const q of [Math.floor(r), Math.ceil(r)]) if (q >= 0 && q <= COLS) out.push([q, j]); }
    return out;
  }
  function camino(desde, hasta) {
    let mejor = null;
    if ((enV(desde.x) >= 0 && enV(desde.x) === enV(hasta.x) && Math.abs(desde.y - hasta.y) < S) || (enH(desde.y) >= 0 && enH(desde.y) === enH(hasta.y) && Math.abs(desde.x - hasta.x) < S)) return [hasta];
    for (const a of esquinas(desde.x, desde.y)) for (const b of esquinas(hasta.x, hasta.y)) {
      const d = Math.hypot(X(a[0]) - desde.x, Y(a[1]) - desde.y) + Math.abs(X(a[0]) - X(b[0])) + Math.abs(Y(a[1]) - Y(b[1])) + Math.hypot(X(b[0]) - hasta.x, Y(b[1]) - hasta.y);
      if (!mejor || d < mejor.d) mejor = { d, p: [pos(a), pos([b[0], a[1]]), pos(b), hasta] };
    }
    return mejor ? mejor.p : [hasta];
  }

  /* ---------------- actores ---------------- */
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function nuevoTrafico() {
    const COL = ['#c9d3e0', '#b8423d', '#3f7fbf', '#6aa56a', '#e08b3a', '#8a6fc0'];
    trafico = Array.from({ length: 16 }, (_, k) => ({ i: Math.floor(Math.random() * COLS), j: Math.floor(Math.random() * FILAS), d: k % 2, t: Math.random(), v: 70 + Math.random() * 50, c: COL[k % 6], x: 0, y: 0 }));
  }
  function moverTrafico(o, dt) {
    const [dx, dy] = DIRS[o.d], lejos = Math.hypot(o.x - carro.x, o.y - carro.y), delante = (carro.x - o.x) * dx + (carro.y - o.y) * dy;
    if (!(lejos < 95 && delante > 0)) o.t += o.v * dt / S;
    if (o.t >= 1) {
      o.i += dx; o.j += dy; o.t = 0;
      const op = [0, 1, 2, 3].filter(d => { if (d === (o.d + 2) % 4) return false; const [a, b] = DIRS[d]; return o.i + a >= 0 && o.i + a <= COLS && o.j + b >= 0 && o.j + b <= FILAS; });
      o.d = op[Math.floor(Math.random() * op.length)];
    }
    const [ex, ey] = DIRS[o.d];
    o.x = X(o.i) + ex * S * o.t - ey * 24; o.y = Y(o.j) + ey * S * o.t + ex * 24; o.a = Math.atan2(ey, ex);
  }
  function soltarDrones(n) {
    drones = Array.from({ length: n }, (_, k) => ({ x: carro.x + Math.cos(k * 2.1) * 520, y: carro.y + Math.sin(k * 2.1) * 520, vida: 14, pausa: 0 }));
  }
  function nuevasFichas() {
    fichas = [];
    for (let k = 0; k < 34; k++) {
      const v = Math.random() < .5;
      const p = v ? { x: X(Math.floor(Math.random() * (COLS + 1))), y: Y(Math.random() * FILAS) } : { x: X(Math.random() * COLS), y: Y(Math.floor(Math.random() * (FILAS + 1))) };
      fichas.push(p);
    }
  }

  /* ---------------- paso de la simulación ---------------- */
  function paso(dt) {
    tiempo += dt;
    let dx = 0, dy = 0;
    if (teclas.has('ArrowLeft') || teclas.has('a')) dx--;
    if (teclas.has('ArrowRight') || teclas.has('d')) dx++;
    if (teclas.has('ArrowUp') || teclas.has('w')) dy--;
    if (teclas.has('ArrowDown') || teclas.has('s')) dy++;
    if (palanca.activa) { dx = palanca.x; dy = palanca.y; }
    if ((dx || dy) && ruta) { ruta = null; if (cb.piloto) cb.piloto(false); }
    let tope = 330;
    if (ruta) {                                          // piloto automático
      const p = ruta[0], d = Math.hypot(p.x - carro.x, p.y - carro.y);
      if (d < 14) { ruta.shift(); if (!ruta.length) { ruta = null; if (cb.piloto) cb.piloto(false); } } else { dx = (p.x - carro.x) / d; dy = (p.y - carro.y) / d; tope = d < 90 && ruta.length === 1 ? 190 : 420; }
    }
    const f = Math.min(1, Math.hypot(dx, dy));
    if (f > .12) {
      const meta = Math.atan2(dy, dx);
      let dif = Math.atan2(Math.sin(meta - carro.a), Math.cos(meta - carro.a));
      carro.a += Math.max(-1, Math.min(1, dif)) * Math.min(1, dt * 9);
      carro.v += (tope * f * Math.max(.35, Math.cos(dif)) - carro.v) * Math.min(1, dt * 3.2);
    } else carro.v *= Math.pow(.08, dt);
    let nx, ny;
    if (ruta && ruta.length) {                            // sigue la calle exacta para no rozar las esquinas
      const p = ruta[0], d = Math.hypot(p.x - carro.x, p.y - carro.y) || 1, av = Math.min(d, carro.v * dt);
      nx = carro.x + (p.x - carro.x) / d * av; ny = carro.y + (p.y - carro.y) / d * av;
    } else { nx = carro.x + Math.cos(carro.a) * carro.v * dt; ny = carro.y + Math.sin(carro.a) * carro.v * dt; }
    if (libre(nx, ny)) { carro.x = nx; carro.y = ny; }
    else if (libre(nx, carro.y)) { carro.x = nx; carro.v *= .96; }
    else if (libre(carro.x, ny)) { carro.y = ny; carro.v *= .96; }
    else carro.v *= .3;
    choque = Math.max(0, choque - dt);
    for (const o of trafico) {
      moverTrafico(o, dt);
      const d = Math.hypot(o.x - carro.x, o.y - carro.y);
      if (d < 34 && !ruta && choque === 0) { carro.v *= -.35; choque = .6; if (cb.sonido) cb.sonido('golpe'); }
    }
    for (const o of drones) {
      o.vida -= dt; o.pausa = Math.max(0, o.pausa - dt);
      const d = Math.hypot(carro.x - o.x, carro.y - o.y) || 1;
      if (!o.pausa) { o.x += (carro.x - o.x) / d * 235 * dt; o.y += (carro.y - o.y) / d * 235 * dt; }
      if (d < 30 && !o.pausa) { o.pausa = 3; carro.v *= .2; if (cb.tocado) cb.tocado(); }
    }
    const habia = drones.length;
    drones = drones.filter(o => o.vida > 0);
    if (habia && !drones.length && cb.librado) cb.librado();
    fichas = fichas.filter(p => { if (Math.hypot(p.x - carro.x, p.y - carro.y) < 34) { if (cb.ficha) cb.ficha(); return false; } return true; });
    for (const m of marcas) {
      const d = Math.hypot(m.x - carro.x, m.y - carro.y);
      if (m.lejos && d > 120) m.lejos = false;
      if (!m.lejos && d < 46) { m.lejos = true; carro.v = 0; ruta = null; teclas.clear(); soltar(); if (cb.piloto) cb.piloto(false); if (cb.llegar) cb.llegar(m.id); return; }
    }
  }

  /* ---------------- dibujo de cada cuadro ---------------- */
  function dibujaCarro(c, x, y, a, color, jugador) {
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.roundRect(-24, -10, 52, 26, 6); c.fill();
    c.fillStyle = '#10151f'; for (const [p, q] of [[-20, -15], [-8, -15], [14, -15], [-20, 11], [-8, 11], [14, 11]]) c.fillRect(p, q, 9, 4);
    c.fillStyle = '#20262f'; c.fillRect(-26, -12, 36, 24);
    c.fillStyle = color; c.fillRect(-25, -11, 34, 22);
    c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1.5; for (let k = -21; k < 8; k += 6) { c.beginPath(); c.moveTo(k, -10); c.lineTo(k, 10); c.stroke(); }
    c.fillStyle = jugador ? '#2b3d5c' : '#d7dde6'; c.beginPath(); c.roundRect(12, -12, 15, 24, 5); c.fill();
    c.fillStyle = 'rgba(12,30,60,.85)'; c.fillRect(21, -9, 4, 18);
    c.fillStyle = '#fff3c4'; c.fillRect(26, -11, 3, 5); c.fillRect(26, 6, 3, 5);
    if (jugador) {                                        // el gopher va en la cabina
      c.fillStyle = '#6AD7E5'; c.strokeStyle = '#1b2a3a'; c.lineWidth = 1.6;
      for (const q of [-6, 6]) { c.beginPath(); c.arc(15, q, 3, 0, 7); c.fill(); c.stroke(); }
      c.beginPath(); c.arc(17, 0, 7.5, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#fff'; for (const q of [-3.2, 3.2]) { c.beginPath(); c.arc(20.5, q, 2.7, 0, 7); c.fill(); c.stroke(); }
      c.fillStyle = '#1b2a3a'; for (const q of [-3.2, 3.2]) { c.beginPath(); c.arc(21.4, q, 1.1, 0, 7); c.fill(); }
    }
    c.restore();
  }
  function pintar() {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.fillStyle = '#0b3554'; cx.fillRect(0, 0, cv.width, cv.height);
    const dpr = cv.width / W, z = zoom * dpr, vw = W / zoom, vh = H / zoom;
    const cxm = vw >= ANCHO ? ANCHO / 2 : Math.max(vw / 2, Math.min(ANCHO - vw / 2, carro.x)), cym = vh >= ALTO ? ALTO / 2 : Math.max(vh / 2, Math.min(ALTO - vh / 2, carro.y));
    cx.setTransform(z, 0, 0, z, -(cxm - vw / 2) * z, -(cym - vh / 2) * z);
    const sx = Math.max(0, cxm - vw / 2), sy = Math.max(0, cym - vh / 2), sw = Math.min(ANCHO - sx, vw), sh = Math.min(ALTO - sy, vh);
    cx.drawImage(fondo, sx, sy, sw, sh, sx, sy, sw, sh);
    for (const bd of bandas) for (let k = 0; k < 4; k++) {            // la carga viaja por la banda, en orden
      const d = ((tiempo * 55 + k * bd.largo / 4) % bd.largo + bd.largo) % bd.largo, px = bd.sentido > 0 ? bd.x + d : bd.x + bd.largo - d;
      cx.fillStyle = 'rgba(0,0,0,.35)'; cx.fillRect(px - 14, bd.y + 4, 32, bd.alto - 4);
      cx.fillStyle = CONT[k % CONT.length]; cx.fillRect(px - 18, bd.y, 32, bd.alto - 4); cx.strokeStyle = 'rgba(255,255,255,.3)'; cx.lineWidth = 2; cx.strokeRect(px - 17, bd.y + 1, 30, bd.alto - 6);
    }
    // ruta del piloto automático
    if (ruta) { cx.strokeStyle = 'rgba(106,215,229,.75)'; cx.lineWidth = 8; cx.setLineDash([20, 16]); cx.beginPath(); cx.moveTo(carro.x, carro.y); ruta.forEach(p => cx.lineTo(p.x, p.y)); cx.stroke(); cx.setLineDash([]); }
    for (const p of fichas) { cx.fillStyle = '#EAAA00'; cx.strokeStyle = '#7a5800'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(p.x, p.y, 3 + 8 * Math.abs(Math.cos(tiempo * 3 + p.x)), 11, 0, 0, 7); cx.fill(); cx.stroke(); }
    for (const m of marcas) {
      const r = 34 + Math.sin(tiempo * 4) * 6;
      const g = cx.createRadialGradient(m.x, m.y, 4, m.x, m.y, 74); g.addColorStop(0, m.color + 'cc'); g.addColorStop(1, m.color + '00');
      cx.fillStyle = g; cx.beginPath(); cx.arc(m.x, m.y, 74, 0, 7); cx.fill();
      cx.strokeStyle = m.color; cx.lineWidth = 6; cx.beginPath(); cx.arc(m.x, m.y, r, 0, 7); cx.stroke();
      cx.fillStyle = '#06101f'; cx.beginPath(); cx.arc(m.x, m.y - 4, 19, 0, 7); cx.fill();
      cx.fillStyle = m.color; cx.font = '800 22px Poppins, Arial, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(m.n, m.x, m.y - 3);
    }
    for (const o of trafico) dibujaCarro(cx, o.x, o.y, o.a, o.c, false);
    // luces del carro
    cx.save(); cx.translate(carro.x, carro.y); cx.rotate(carro.a);
    const luz = cx.createRadialGradient(20, 0, 8, 20, 0, 225); luz.addColorStop(0, 'rgba(255,244,200,.42)'); luz.addColorStop(1, 'rgba(255,244,200,0)');
    cx.fillStyle = luz; cx.beginPath(); cx.moveTo(20, -8); cx.lineTo(236, -84); cx.arc(20, 0, 232, -.37, .37); cx.lineTo(20, 8); cx.closePath(); cx.fill(); cx.restore();
    dibujaCarro(cx, carro.x, carro.y, carro.a, '#EAAA00', true);
    for (const o of drones) {
      cx.save(); cx.translate(o.x, o.y + Math.sin(tiempo * 8) * 4);
      cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(8, 22, 18, 8, 0, 0, 7); cx.fill();
      cx.fillStyle = o.pausa ? '#6d7480' : '#d63a5e'; cx.strokeStyle = '#2a0a16'; cx.lineWidth = 2.5;
      cx.beginPath(); cx.ellipse(0, 0, 18, 13, 0, 0, 7); cx.fill(); cx.stroke();
      cx.beginPath(); cx.moveTo(0, -13); cx.lineTo(0, 13); cx.stroke();
      for (const s of [-1, 1]) { for (const q of [-7, 0, 7]) { cx.beginPath(); cx.moveTo(q, s * 12); cx.lineTo(q + 5, s * 20); cx.stroke(); } }
      cx.fillStyle = '#fff'; for (const q of [-5, 5]) { cx.beginPath(); cx.arc(12, q, 3.4, 0, 7); cx.fill(); }
      cx.restore();
    }
    // flecha hacia la misión más cercana, si no se ve
    const m = cercana();
    if (m && Math.hypot(m.x - carro.x, m.y - carro.y) > 260 / zoom) {
      const a = Math.atan2(m.y - carro.y, m.x - carro.x);
      cx.save(); cx.translate(carro.x + Math.cos(a) * 64, carro.y + Math.sin(a) * 64); cx.rotate(a);
      cx.fillStyle = m.color; cx.strokeStyle = '#06101f'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(16, 0); cx.lineTo(-10, -12); cx.lineTo(-4, 0); cx.lineTo(-10, 12); cx.closePath(); cx.fill(); cx.stroke(); cx.restore();
    }
    pintarMini();
  }
  function pintarMini() {
    if (!mini) return;
    const w = mini.width, h = mini.height, k = Math.min(w / ANCHO, h / ALTO), ox = (w - ANCHO * k) / 2, oy = (h - ALTO * k) / 2;
    mx.fillStyle = '#0b3554'; mx.fillRect(0, 0, w, h);
    mx.fillStyle = '#56606d'; mx.fillRect(ox + (X(0) - R / 2 - ACERA - 40) * k, oy + (Y(0) - R / 2 - ACERA - 40) * k, (S * COLS + R + ACERA * 2 + 80) * k, (S * FILAS + R + ACERA * 2 + 80) * k);
    for (const [c, [, tipo]] of Object.entries(LUGARES)) {
      const [i, j] = c.split(',').map(Number);
      mx.fillStyle = tipo === 'patio' ? '#8a5a3a' : tipo === 'agua' ? '#1f6f9e' : tipo === 'banda' ? '#2a3038' : tipo === 'grua' ? '#b8901a' : tipo + '99';
      mx.fillRect(ox + (X(i) + R / 2) * k, oy + (Y(j) + R / 2) * k, (S - R) * k, (S - R) * k);
    }
    mx.strokeStyle = '#8f9aab'; mx.lineWidth = R * k * .55; mx.lineCap = 'round'; mx.beginPath();
    for (let i = 0; i <= COLS; i++) { mx.moveTo(ox + X(i) * k, oy + Y(0) * k); mx.lineTo(ox + X(i) * k, oy + Y(FILAS) * k); }
    for (let j = 0; j <= FILAS; j++) { mx.moveTo(ox + X(0) * k, oy + Y(j) * k); mx.lineTo(ox + X(COLS) * k, oy + Y(j) * k); }
    mx.stroke();
    if (ruta) { mx.strokeStyle = '#6AD7E5'; mx.lineWidth = 5; mx.beginPath(); mx.moveTo(ox + carro.x * k, oy + carro.y * k); ruta.forEach(p => mx.lineTo(ox + p.x * k, oy + p.y * k)); mx.stroke(); }
    const punto = (x, y, r, c) => { mx.fillStyle = c; mx.beginPath(); mx.arc(ox + x * k, oy + y * k, r, 0, 7); mx.fill(); };
    for (const m of marcas) { punto(m.x, m.y, 17, '#06101f'); punto(m.x, m.y, 14, m.color); mx.fillStyle = '#06101f'; mx.font = '800 18px Poppins, Arial, sans-serif'; mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillText(m.n, ox + m.x * k, oy + m.y * k + 1); }
    for (const o of drones) punto(o.x, o.y, 7, '#ff5c7c');
    punto(carro.x, carro.y, 11, '#06101f'); punto(carro.x, carro.y, 9, '#fff');
  }
  const cercana = () => marcas.reduce((a, m) => !a || Math.hypot(m.x - carro.x, m.y - carro.y) < Math.hypot(a.x - carro.x, a.y - carro.y) ? m : a, null);
  function medir() {
    const r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = Math.max(50, r.width); H = Math.max(50, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    zoom = Math.max(.62, Math.min(1.1, Math.min(W, H) / 640));
  }
  function cuadro(t) {
    raf = requestAnimationFrame(cuadro);
    if (!corre || !cv.isConnected) return;
    const dt = Math.min(.05, (t - antes) / 1000 || 0); antes = t;
    paso(dt);
    if (cv.isConnected) pintar();
  }

  /* ---------------- controles ---------------- */
  const NORMAL = k => k.length === 1 ? k.toLowerCase() : k;
  const MUEVEN = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd']);
  window.addEventListener('keydown', e => {
    const k = NORMAL(e.key);
    if (!corre || !MUEVEN.has(k) || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    e.preventDefault(); teclas.add(k);
  });
  window.addEventListener('keyup', e => teclas.delete(NORMAL(e.key)));
  window.addEventListener('blur', () => teclas.clear());
  window.addEventListener('resize', () => { if (cv && cv.isConnected) medir(); });
  function soltar() { palanca.activa = false; palanca.x = palanca.y = 0; const b = document.querySelector('#palanca i'); if (b) b.style.transform = ''; }
  function conectarPalanca(el) {
    const bola = el.querySelector('i');
    const mover = e => {
      const r = el.getBoundingClientRect(), m = r.width / 2;
      let x = (e.clientX - r.left - m) / m, y = (e.clientY - r.top - m) / m; const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      palanca.x = x; palanca.y = y; palanca.activa = true; bola.style.transform = `translate(${x * m * .6}px, ${y * m * .6}px)`;
    };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); mover(e); e.preventDefault(); });
    el.addEventListener('pointermove', e => { if (palanca.activa) mover(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => el.addEventListener(ev, soltar));
  }

  return {
    // lienzo, minimapa, palanca y avisos (llegar, ficha, tocado, librado, piloto, sonido)
    abrir({ lienzo, minimapa, palanca: pal, avisos }) {
      cv = lienzo; cx = cv.getContext('2d'); mini = minimapa; mx = mini ? mini.getContext('2d') : null; cb = avisos;
      if (!fondo) pintarFondo();
      if (!carro) { carro = { x: X(3), y: Y(3), a: -Math.PI / 2, v: 0 }; nuevoTrafico(); nuevasFichas(); trafico.forEach(o => moverTrafico(o, 0)); }
      ruta = null; teclas.clear(); soltar(); if (pal) conectarPalanca(pal);
      medir(); corre = true; antes = performance.now();
      if (!raf) raf = requestAnimationFrame(cuadro);
    },
    marcas(lista) { marcas = lista.map(m => { const p = pos(m.lugar); return { ...m, ...p, lejos: Math.hypot(p.x - carro.x, p.y - carro.y) < 60 }; }); ruta = null; },
    pausa(si) { corre = !si; teclas.clear(); soltar(); antes = performance.now(); },
    piloto(id) {
      const m = marcas.find(q => q.id === id) || cercana();
      if (!m) return false;
      m.lejos = false; ruta = camino(carro, m); drones.forEach(o => { o.vida = Math.min(o.vida, 6); });
      return true;
    },
    cancelarPiloto() { ruta = null; },
    drones: soltarDrones,
    hayDrones: () => drones.length > 0,
    estado: () => ({ x: carro.x, y: carro.y, v: carro.v, drones: drones.length, marcas: marcas.map(m => m.id), piloto: !!ruta, libre: libre(carro.x, carro.y) }),
    reiniciar() { carro = null; drones = []; ruta = null; },
  };
})();
