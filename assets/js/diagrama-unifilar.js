/* ============================================================
   Diagrama unifilar a partir del cuadro de cargas
   Un solo dibujo (lista de figuras en mm) que se pinta en
   pantalla como SVG y se exporta a PDF vectorial con jsPDF.
   ============================================================ */
(function () {
    'use strict';

    var M = window.MMCCargas;
    var root = document.getElementById('duApp');
    if (!M || !root) return;

    var JSPDF_SRC = '/assets/vendor/jspdf.umd.min.js';
    var PW = 215.9, PH = 279.4;               // carta vertical, mm
    var INK = '#1b1f1c', MUTED = '#5c665f', GREEN = '#0e4d24', LINE = '#c9d1cb';

    var EJEMPLO = {
        proyecto: 'Ejemplo: casa habitación', tablero: 'Tablero A', sistema: '2f', fp: 0.9, fd: 100,
        rows: [
            { desc: 'Alumbrado LED', tipo: 'alumbrado', cant: 12, w: 10, polos: 1, fase: 'B' },
            { desc: 'Contactos recámaras', tipo: 'contactos', cant: 8, w: 180, polos: 1, fase: 'A' },
            { desc: 'Contactos cocina', tipo: 'contactos', cant: 6, w: 180, polos: 1, fase: 'B' },
            { desc: 'Aire acondicionado 1.5 ton', tipo: 'clima', cant: 1, w: 1800, polos: 2, fase: 'AB' }
        ]
    };

    var nf0 = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });
    var nf1 = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    var nf2 = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function fmtA(x) { return x >= 100 ? nf1.format(x) : nf2.format(x); }

    // ---------- dibujo ----------
    function Page() { this.items = []; }
    Page.prototype.line = function (x1, y1, x2, y2, w, c) { this.items.push({ t: 'line', x1: x1, y1: y1, x2: x2, y2: y2, w: w || 0.35, c: c || INK }); };
    Page.prototype.poly = function (pts, w, c) { this.items.push({ t: 'poly', pts: pts, w: w || 0.35, c: c || INK }); };
    Page.prototype.rect = function (x, y, w, h, o) { o = o || {}; this.items.push({ t: 'rect', x: x, y: y, w: w, h: h, lw: o.lw || 0.35, c: o.c || INK, fill: o.fill || null, r: o.r || 0 }); };
    Page.prototype.circle = function (cx, cy, r, o) { o = o || {}; this.items.push({ t: 'circle', cx: cx, cy: cy, r: r, lw: o.lw || 0.35, c: o.c || INK, fill: o.fill || null }); };
    Page.prototype.text = function (x, y, s, txt, o) { o = o || {}; this.items.push({ t: 'text', x: x, y: y, s: s, txt: String(txt), bold: !!o.bold, anchor: o.anchor || 'start', c: o.c || INK }); };

    function arcPts(cx, cy, r, a0, a1, n) {
        var pts = [];
        for (var k = 0; k <= n; k++) {
            var a = a0 + (a1 - a0) * k / n;
            pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        }
        return pts;
    }

    // Interruptor termomagnético (arco) vertical u horizontal
    function breakerV(p, x, y, len) {
        var r = len / 2;
        p.circle(x, y, 0.6, { fill: INK });
        p.circle(x, y + len, 0.6, { fill: INK });
        p.poly(arcPts(x, y + r, r, -Math.PI / 2, Math.PI / 2, 16), 0.45);
    }
    function breakerH(p, x, y, len) {
        var r = len / 2;
        p.circle(x, y, 0.55, { fill: INK });
        p.circle(x + len, y, 0.55, { fill: INK });
        p.poly(arcPts(x + r, y, r, Math.PI, 2 * Math.PI, 16), 0.45);
    }
    function ground(p, x, y) {
        p.line(x, y, x, y + 3);
        p.line(x - 3, y + 3, x + 3, y + 3, 0.45);
        p.line(x - 2, y + 4.2, x + 2, y + 4.2, 0.45);
        p.line(x - 1, y + 5.4, x + 1, y + 5.4, 0.45);
    }
    function load(p, tipo, x, y) {
        var r = 3.4;
        if (tipo === 'alumbrado') {
            p.circle(x, y, r);
            var d = r * 0.7;
            p.line(x - d, y - d, x + d, y + d); p.line(x - d, y + d, x + d, y - d);
        } else if (tipo === 'contactos') {
            p.circle(x, y, r);
            p.line(x - 1.2, y - 1.6, x - 1.2, y + 1.6, 0.5); p.line(x + 1.2, y - 1.6, x + 1.2, y + 1.6, 0.5);
        } else if (tipo === 'motor') {
            p.circle(x, y, r);
            p.text(x, y + 1.3, 3.6, 'M', { bold: true, anchor: 'middle' });
        } else if (tipo === 'clima') {
            p.rect(x - r, y - r, 2 * r, 2 * r);
            p.text(x, y + 1.1, 2.9, 'AA', { bold: true, anchor: 'middle' });
        } else {
            p.rect(x - r, y - r, 2 * r, 2 * r);
            p.text(x, y + 1.2, 3.2, 'C', { bold: true, anchor: 'middle' });
        }
    }

    function conductores(n, cal, neutro, tierra) {
        var s = n + '-' + cal;
        if (neutro) s += ' + 1-' + cal + ' N';
        if (tierra) s += ' + 1-' + tierra + ' d';
        return s;
    }

    function build(data, opts) {
        var cfg = M.cfg(data);
        var s = cfg.s;
        var rows = (data.rows || []).filter(function (r) { return (r.cant || 0) * (r.w || 0) > 0 || (r.desc || '').trim(); });
        var R = M.resumen(rows, cfg);
        var pages = [], p;
        var X = 34;                 // eje del bus
        var proyecto = (data.proyecto || '').trim(), tablero = (data.tablero || '').trim() || 'Tablero';

        function newPage(first) {
            p = new Page();
            pages.push(p);
            p.text(12, 16, 6, 'DIAGRAMA UNIFILAR', { bold: true, c: GREEN });
            var meta = [proyecto, tablero, s.nombre].filter(Boolean).join('   ·   ');
            p.text(12, 22, 3.3, meta, { c: MUTED });
            p.text(PW - 12, 16, 3.3, 'Fecha: ' + new Date().toLocaleDateString('es-MX'), { anchor: 'end', c: MUTED });
            if (!first) p.text(PW - 12, 22, 3.3, 'Hoja ' + pages.length + ' (continuación)', { anchor: 'end', c: MUTED });
            p.line(12, 25.5, PW - 12, 25.5, 0.3, LINE);
            return p;
        }

        newPage(true);
        // --- Acometida, medidor e interruptor principal ---
        var y = 36;
        p.line(X - 10, y, X + 10, y, 0.7);
        p.text(X + 13, y + 1.2, 3.4, 'Red de distribución CFE', { bold: true });
        p.text(X + 13, y + 5.4, 3, 'Acometida ' + (opts.acometida === 'subterranea' ? 'subterránea' : 'aérea') + ', ' + s.corto, { c: MUTED });
        p.line(X, y, X, y + 9);
        y += 9;
        if (opts.medidor) {
            p.circle(X, y + 5, 5, { lw: 0.45 });
            p.text(X, y + 6.4, 4, 'M', { bold: true, anchor: 'middle' });
            p.text(X + 13, y + 6.2, 3.4, 'Medidor de CFE (kWh)', { bold: true });
            y += 10;
            p.line(X, y, X, y + 6);
            y += 6;
        }
        breakerV(p, X, y, 9);
        p.text(X + 13, y + 4.2, 3.4, 'Interruptor principal ' + (R.itm ? s.fases.length + 'P × ' + R.itm + ' A' : '—'), { bold: true });
        p.text(X + 13, y + 8.4, 3, 'Corriente del alimentador: ' + fmtA(R.iAl) + ' A por fase', { c: MUTED });
        y += 9;
        p.line(X, y, X, y + 12);
        p.text(X + 13, y + 5.8, 3.2, 'Alimentador: ' + (R.cal ? conductores(s.fases.length, R.cal, true, R.tierra) : 'consultar') + ', cobre THW-LS', {});
        y += 12;

        // --- Tablero ---
        p.rect(X - 7, y, 14, 5, { fill: '#e7efe9', c: GREEN, lw: 0.45 });
        p.text(X + 13, y + 3.6, 3.6, tablero + ' · ' + rows.length + (rows.length === 1 ? ' circuito' : ' circuitos'), { bold: true, c: GREEN });
        p.line(X - 7, y + 2.5, X - 14, y + 2.5);
        ground(p, X - 14, y + 2.5);
        p.text(X - 14, y + 12.5, 2.6, 'Tierra', { anchor: 'middle', c: MUTED });
        y += 5;

        // --- Circuitos derivados ---
        var ROW = 11.5, busTop = y, top = y + 11;
        var yy = top;
        rows.forEach(function (r, idx) {
            if (yy > PH - 30) {
                p.line(X, busTop, X, yy - ROW + 2, 1.2, GREEN);
                p.text(X + 3, yy - 2, 2.8, 'Continúa en la hoja siguiente', { c: MUTED });
                newPage(false);
                busTop = 32; yy = 40;
                p.text(X + 3, 31, 2.8, 'Viene de la hoja anterior', { c: MUTED });
            }
            var c = M.circuito(r, cfg);
            p.circle(X, yy, 0.9, { fill: GREEN, c: GREEN });
            p.line(X, yy, X + 12, yy);
            breakerH(p, X + 12, yy, 9);
            p.text(X + 16.5, yy - 5.6, 2.8, c.itm ? r.polos + 'P × ' + c.itm + ' A' : '—', { bold: true, anchor: 'middle' });
            p.line(X + 21, yy, X + 78, yy);
            p.text(X + 49.5, yy - 1.6, 2.5, c.cal ? conductores(r.polos, c.cal, r.polos === 1, c.tierra) : 'consultar', { anchor: 'middle', c: MUTED });
            load(p, r.tipo, X + 82, yy);
            p.text(X + 89, yy - 0.6, 3.3, 'C' + (idx + 1) + '  ' + ((r.desc || '').trim() || M.TIPOS[r.tipo] || 'Circuito'), { bold: true });
            p.text(X + 89, yy + 3.6, 2.8, [nf0.format(c.w) + ' W', fmtA(c.i) + ' A', 'Fase ' + (r.fase || '—'), (r.cant || 0) + ' × ' + nf0.format(r.w || 0) + ' W'].join('   ·   '), { c: MUTED });
            yy += ROW;
        });
        p.line(X, busTop, X, Math.max(busTop + 4, yy - ROW), 1.2, GREEN);

        // --- Resumen y simbología ---
        var boxH = 44;
        if (yy + boxH > PH - 16) { newPage(false); yy = 34; } else yy += 4;
        p.rect(12, yy, PW - 24, boxH, { lw: 0.3, c: LINE, r: 2 });
        p.text(17, yy + 7, 3.6, 'RESUMEN', { bold: true, c: GREEN });
        var lines = [['Carga instalada', nf0.format(R.total) + ' W (' + nf2.format(R.total / 1000) + ' kW)'],
            ['Demanda máxima', nf2.format(R.demanda / 1000) + ' kW (factor ' + Math.round(cfg.fd * 100) + ' %)']];
        Object.keys(R.porFase).forEach(function (f) { lines.push(['Fase ' + f, nf0.format(R.porFase[f]) + ' W']); });
        if (R.desbalance != null) lines.push(['Desbalance', nf1.format(R.desbalance) + ' %']);
        lines.forEach(function (l, k) {
            p.text(17, yy + 13 + k * 4.6, 3, l[0] + ':', { c: MUTED });
            p.text(52, yy + 13 + k * 4.6, 3, l[1], { bold: true });
        });
        var sx = 112;
        p.text(sx, yy + 7, 3.6, 'SIMBOLOGÍA', { bold: true, c: GREEN });
        var sym = [['breaker', 'Interruptor (ITM)'], ['alumbrado', 'Alumbrado'], ['contactos', 'Contactos'],
            ['motor', 'Motor o bomba'], ['clima', 'Aire acondicionado'], ['otro', 'Otra carga'], ['ground', 'Puesta a tierra']];
        sym.forEach(function (it, k) {
            var col = k < 4 ? 0 : 1, row = col ? k - 4 : k;
            var x0 = sx + 2 + col * 46, y0 = yy + 14 + row * 7.2;
            if (it[0] === 'breaker') breakerH(p, x0 - 3, y0, 6);
            else if (it[0] === 'ground') { p.line(x0 - 4, y0 - 2, x0, y0 - 2); ground(p, x0, y0 - 2); }
            else load(p, it[0], x0, y0);
            p.text(x0 + 6, y0 + 1, 2.8, it[1], {});
        });

        // pie en todas las hojas
        pages.forEach(function (pg) {
            pg.line(12, PH - 14, PW - 12, PH - 14, 0.3, LINE);
            pg.text(12, PH - 9.5, 2.5, 'Diagrama de referencia generado del cuadro de cargas (NOM-001-SEDE-2012, cobre 75 °C). Conductores: fases + neutro (N) + tierra (d).', { c: MUTED });
            pg.text(12, PH - 6, 2.5, 'No incluye caída de tensión, temperatura ni agrupamiento; debe validarlo un profesional.', { c: MUTED });
            pg.text(PW - 12, PH - 6, 2.5, 'MMC Sistemas Eléctricos de Potencia · www.mccsep.com.mx · 55 6906 7198', { anchor: 'end', c: MUTED });
        });
        return { pages: pages, rows: rows, resumen: R, cfg: cfg };
    }

    // ---------- SVG ----------
    function esc(t) { return t.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
    function toSVG(page, n) {
        var out = ['<svg class="du-page" viewBox="0 0 ' + PW + ' ' + PH + '" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama unifilar, hoja ' + n + '">',
            '<rect width="' + PW + '" height="' + PH + '" fill="#fff"/>'];
        page.items.forEach(function (it) {
            if (it.t === 'line') out.push('<line x1="' + it.x1 + '" y1="' + it.y1 + '" x2="' + it.x2 + '" y2="' + it.y2 + '" stroke="' + it.c + '" stroke-width="' + it.w + '" stroke-linecap="round"/>');
            else if (it.t === 'poly') out.push('<polyline points="' + it.pts.map(function (q) { return q[0].toFixed(2) + ',' + q[1].toFixed(2); }).join(' ') + '" fill="none" stroke="' + it.c + '" stroke-width="' + it.w + '" stroke-linecap="round"/>');
            else if (it.t === 'rect') out.push('<rect x="' + it.x + '" y="' + it.y + '" width="' + it.w + '" height="' + it.h + '" rx="' + it.r + '" fill="' + (it.fill || 'none') + '" stroke="' + it.c + '" stroke-width="' + it.lw + '"/>');
            else if (it.t === 'circle') out.push('<circle cx="' + it.cx + '" cy="' + it.cy + '" r="' + it.r + '" fill="' + (it.fill || '#fff') + '" stroke="' + it.c + '" stroke-width="' + it.lw + '"/>');
            else if (it.t === 'text') out.push('<text x="' + it.x + '" y="' + it.y + '" font-size="' + it.s + '" font-family="Helvetica, Arial, sans-serif"' + (it.bold ? ' font-weight="700"' : '') + ' text-anchor="' + it.anchor + '" fill="' + it.c + '">' + esc(it.txt) + '</text>');
        });
        out.push('</svg>');
        return out.join('');
    }

    // ---------- PDF ----------
    function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
    var PT = 2.8346; // mm por punto: tamaño de letra en mm → puntos
    function toPDF(jsPDF, d) {
        var doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
        doc.setProperties({ title: 'Diagrama unifilar', creator: 'www.mccsep.com.mx' });
        d.pages.forEach(function (page, k) {
            if (k) doc.addPage('letter', 'portrait');
            page.items.forEach(function (it) {
                var c;
                if (it.t === 'line') { c = hex(it.c); doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(it.w); doc.line(it.x1, it.y1, it.x2, it.y2); }
                else if (it.t === 'poly') { c = hex(it.c); doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(it.w); for (var i = 1; i < it.pts.length; i++) doc.line(it.pts[i - 1][0], it.pts[i - 1][1], it.pts[i][0], it.pts[i][1]); }
                else if (it.t === 'rect') {
                    c = hex(it.c); doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(it.lw);
                    if (it.fill) { var f = hex(it.fill); doc.setFillColor(f[0], f[1], f[2]); }
                    if (it.r) doc.roundedRect(it.x, it.y, it.w, it.h, it.r, it.r, it.fill ? 'FD' : 'S');
                    else doc.rect(it.x, it.y, it.w, it.h, it.fill ? 'FD' : 'S');
                }
                else if (it.t === 'circle') {
                    c = hex(it.c); doc.setDrawColor(c[0], c[1], c[2]); doc.setLineWidth(it.lw);
                    var fc = hex(it.fill || '#ffffff'); doc.setFillColor(fc[0], fc[1], fc[2]);
                    doc.circle(it.cx, it.cy, it.r, 'FD');
                }
                else if (it.t === 'text') {
                    c = hex(it.c); doc.setTextColor(c[0], c[1], c[2]);
                    doc.setFont('helvetica', it.bold ? 'bold' : 'normal');
                    doc.setFontSize(it.s * PT);
                    var o = it.anchor === 'middle' ? { align: 'center' } : it.anchor === 'end' ? { align: 'right' } : undefined;
                    doc.text(it.txt, it.x, it.y, o);
                }
            });
        });
        return doc;
    }

    var loading = null;
    function loadJsPDF() {
        if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
        if (loading) return loading;
        loading = new Promise(function (ok, fail) {
            var s = document.createElement('script');
            s.src = JSPDF_SRC;
            s.onload = function () { ok(window.jspdf.jsPDF); };
            s.onerror = function () { loading = null; fail(new Error('jsPDF')); };
            document.head.appendChild(s);
        });
        return loading;
    }

    // ---------- página ----------
    var empty = document.getElementById('duEmpty');
    var ready = document.getElementById('duReady');
    var view = document.getElementById('duView');
    var info = document.getElementById('duInfo');
    var status = document.getElementById('duStatus');
    var acometida = document.getElementById('duAcometida');
    var medidor = document.getElementById('duMedidor');
    var data = null, isExample = false, current = null;

    function opts() { return { acometida: acometida.value, medidor: medidor.checked }; }

    function draw() {
        current = build(data, opts());
        view.innerHTML = current.pages.map(function (pg, k) { return toSVG(pg, k + 1); }).join('');
        var n = current.rows.length;
        info.textContent = (isExample ? 'Ejemplo con 4 circuitos. ' : 'Basado en tu cuadro de cargas: ') +
            (isExample ? '' : [(data.proyecto || '').trim(), n + (n === 1 ? ' circuito' : ' circuitos'), current.cfg.s.nombre].filter(Boolean).join(' · ') + '.');
    }

    function show(d, example) {
        data = d; isExample = !!example;
        empty.hidden = true;
        ready.hidden = false;
        draw();
    }

    function init() {
        var d = M.leerGuardado();
        var con = d && d.rows.some(function (r) { return (r.cant || 0) * (r.w || 0) > 0; });
        if (con) show(d, false);
        else { empty.hidden = false; ready.hidden = true; }
    }

    document.getElementById('duExample').addEventListener('click', function () { show(EJEMPLO, true); });
    [acometida, medidor].forEach(function (el) { el.addEventListener('change', function () { if (data) draw(); }); });

    document.getElementById('duPdf').addEventListener('click', function () {
        if (!current) return;
        var btn = this, label = btn.textContent;
        btn.disabled = true; btn.textContent = 'Generando PDF…';
        loadJsPDF().then(function (jsPDF) {
            var p = isExample ? 'ejemplo' : (data.proyecto || '').trim();
            var slug = p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
            toPDF(jsPDF, current).save('Diagrama-unifilar' + (slug ? '-' + slug : '') + '.pdf');
            status.textContent = 'Listo. Tu diagrama unifilar se descargó en PDF.';
            status.className = 'form-status is-ok';
        }).catch(function () {
            status.textContent = 'No se pudo generar el PDF. Revisa tu conexión e intenta de nuevo.';
            status.className = 'form-status is-error';
        }).finally(function () { btn.disabled = false; btn.textContent = label; });
    });

    // Si el cuadro se edita en otra pestaña, se actualiza el diagrama
    window.addEventListener('storage', function (e) { if (e.key === M.KEY && !isExample) init(); });

    init();
})();
