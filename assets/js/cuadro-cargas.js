/* ============================================================
   Cuadro de cargas
   - Tabla editable de circuitos con cálculo en vivo
   - Corriente, interruptor y calibre por circuito (NOM-001-SEDE)
   - Carga por fase, desbalance, demanda y alimentador
   - Balanceo automático, borrador en el navegador y PDF
   ============================================================ */
(function () {
    'use strict';

    var form = document.getElementById('ccForm');
    if (!form) return;

    var KEY = 'mmc-cuadro-cargas-v1';
    var JSPDF_SRC = '/assets/vendor/jspdf.umd.min.js';

    var SISTEMAS = {
        '1f': { nombre: 'Monofásico 127 V (1F-2H)', vfn: 127, vff: 127, fases: ['A'] },
        '2f': { nombre: 'Bifásico 220/127 V (2F-3H)', vfn: 127, vff: 220, fases: ['A', 'B'] },
        '3f': { nombre: 'Trifásico 220/127 V (3F-4H)', vfn: 127, vff: 220, fases: ['A', 'B', 'C'] },
        '3f480': { nombre: 'Trifásico 480/277 V (3F-4H)', vfn: 277, vff: 480, fases: ['A', 'B', 'C'] }
    };

    var TIPOS = {
        alumbrado: 'Alumbrado',
        contactos: 'Contactos',
        motor: 'Motor o bomba',
        clima: 'Aire acondicionado',
        otro: 'Otro'
    };

    // Interruptores termomagnéticos comerciales (A)
    var ITM = [15, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500, 600, 700, 800];

    // Cobre 75 °C, tabla 310-15(b)(16); "lim" = protección máxima (240-4(d))
    var CAL = [
        { c: '14 AWG', a: 20, lim: 15 }, { c: '12 AWG', a: 25, lim: 20 }, { c: '10 AWG', a: 35, lim: 30 },
        { c: '8 AWG', a: 50 }, { c: '6 AWG', a: 65 }, { c: '4 AWG', a: 85 }, { c: '3 AWG', a: 100 },
        { c: '2 AWG', a: 115 }, { c: '1 AWG', a: 130 }, { c: '1/0 AWG', a: 150 }, { c: '2/0 AWG', a: 175 },
        { c: '3/0 AWG', a: 200 }, { c: '4/0 AWG', a: 230 }, { c: '250 kcmil', a: 255 }, { c: '300 kcmil', a: 285 },
        { c: '350 kcmil', a: 310 }, { c: '400 kcmil', a: 335 }, { c: '500 kcmil', a: 380 }
    ];

    var EJEMPLO = [
        { desc: 'Alumbrado LED', tipo: 'alumbrado', cant: 12, w: 10, polos: 1 },
        { desc: 'Contactos recámaras', tipo: 'contactos', cant: 8, w: 180, polos: 1 },
        { desc: 'Contactos cocina', tipo: 'contactos', cant: 6, w: 180, polos: 1 },
        { desc: 'Aire acondicionado 1.5 ton', tipo: 'clima', cant: 1, w: 1800, polos: 2 }
    ];

    var body = document.getElementById('ccBody');
    var sistemaEl = document.getElementById('ccSistema');
    var fpEl = document.getElementById('ccFp');
    var fdEl = document.getElementById('ccFd');
    var status = document.getElementById('ccStatus');

    var rows = [];
    var uid = 0;

    // ---------- formato ----------
    var nf0 = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });
    var nf1 = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    var nf2 = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    function fmtA(x) { return x >= 100 ? nf1.format(x) : nf2.format(x); }

    // ---------- cálculos ----------
    function sys() { return SISTEMAS[sistemaEl.value] || SISTEMAS['2f']; }
    function fp() {
        var v = parseFloat(fpEl.value);
        return v >= 0.5 && v <= 1 ? v : 0.9;
    }
    function fd() {
        var v = parseFloat(fdEl.value);
        return v >= 10 && v <= 100 ? v / 100 : 1;
    }

    function maxPolos() { return sys().fases.length === 1 ? 1 : sys().fases.length; }

    function faseOptions(polos) {
        var f = sys().fases;
        if (polos === 1) return f.slice();
        if (polos === 2) return f.length === 3 ? ['AB', 'BC', 'CA'] : ['AB'];
        return ['ABC'];
    }

    function corriente(w, polos) {
        var s = sys(), p = fp();
        if (!w) return 0;
        if (polos === 1) return w / (s.vfn * p);
        if (polos === 2) return w / (s.vff * p);
        return w / (Math.sqrt(3) * s.vff * p);
    }

    function itmPara(i) {
        if (!i) return null;
        var need = i * 1.25;
        for (var k = 0; k < ITM.length; k++) if (ITM[k] >= need) return ITM[k];
        return null;
    }

    // Calibre que protege el interruptor: ampacidad >= interruptor, o bien la regla 240-4(b)
    // (hasta 800 A se admite el interruptor comercial siguiente a la ampacidad del conductor)
    function calibrePara(itm, i, minIdx) {
        if (!itm) return null;
        for (var k = minIdx || 0; k < CAL.length; k++) {
            var c = CAL[k];
            if (c.lim && itm > c.lim) continue;
            if (c.a >= itm) return c.c;
            if (itm <= 800 && c.a >= i * 1.25 && siguienteItm(c.a) >= itm) return c.c;
        }
        return null;
    }
    function siguienteItm(a) {
        for (var k = 0; k < ITM.length; k++) if (ITM[k] >= a) return ITM[k];
        return Infinity;
    }

    function calc(r) {
        var w = (r.cant || 0) * (r.w || 0);
        var i = corriente(w, r.polos);
        var itm = itmPara(i);
        var cal = calibrePara(itm, i, r.tipo === 'contactos' ? 1 : 0);
        return { w: w, i: i, itm: itm, cal: cal };
    }

    function porFase() {
        var res = {};
        sys().fases.forEach(function (f) { res[f] = 0; });
        rows.forEach(function (r) {
            var w = calc(r).w;
            var fs = (r.fase || '').split('').filter(function (f) { return f in res; });
            if (!fs.length) return;
            fs.forEach(function (f) { res[f] += w / fs.length; });
        });
        return res;
    }

    // ---------- filas ----------
    function normalize(r) {
        r.polos = Math.min(r.polos || 1, maxPolos());
        var ops = faseOptions(r.polos);
        if (ops.indexOf(r.fase) === -1) r.fase = ops[0];
        return r;
    }

    function addRow(r) {
        r = r || {};
        var row = normalize({
            id: ++uid,
            desc: r.desc || '',
            tipo: r.tipo || 'contactos',
            cant: r.cant == null ? 1 : r.cant,
            w: r.w == null ? '' : r.w,
            polos: r.polos || 1,
            fase: r.fase || ''
        });
        rows.push(row);
        return row;
    }

    function optionList(values, sel, labels) {
        return values.map(function (v) {
            return '<option value="' + v + '"' + (String(v) === String(sel) ? ' selected' : '') + '>' + (labels ? labels[v] : v) + '</option>';
        }).join('');
    }

    function esc(t) {
        return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
    }

    function render() {
        var polos = [];
        for (var p = 1; p <= maxPolos(); p++) polos.push(p);
        body.innerHTML = rows.map(function (r, idx) {
            return '<tr data-id="' + r.id + '">' +
                '<td class="cc-num">' + (idx + 1) + '</td>' +
                '<td class="cc-col-desc" data-label="Descripción"><input class="input" type="text" data-k="desc" list="ccCatalogo" value="' + esc(r.desc) + '" aria-label="Descripción del circuito ' + (idx + 1) + '" placeholder="Descripción"></td>' +
                '<td class="cc-c-tipo" data-label="Tipo"><select class="input" data-k="tipo" aria-label="Tipo de carga">' + optionList(Object.keys(TIPOS), r.tipo, TIPOS) + '</select></td>' +
                '<td data-label="Cantidad"><input class="input cc-short" type="number" data-k="cant" min="0" step="1" inputmode="numeric" value="' + r.cant + '" aria-label="Cantidad"></td>' +
                '<td data-label="W c/u"><input class="input cc-mid" type="number" data-k="w" min="0" step="any" inputmode="decimal" value="' + r.w + '" aria-label="Watts por unidad"></td>' +
                '<td data-label="Polos"><select class="input cc-short" data-k="polos" aria-label="Polos">' + optionList(polos, r.polos) + '</select></td>' +
                '<td data-label="Fase"><select class="input cc-short" data-k="fase" aria-label="Fase">' + optionList(faseOptions(r.polos), r.fase) + '</select></td>' +
                '<td class="num" data-label="W total" data-out="w"></td>' +
                '<td class="num" data-label="Corriente" data-out="i"></td>' +
                '<td class="num cc-c-itm" data-label="Interruptor" data-out="itm"></td>' +
                '<td class="num cc-c-cal" data-label="Calibre" data-out="cal"></td>' +
                '<td class="cc-c-del"><button type="button" class="cc-del" data-del aria-label="Quitar circuito ' + (idx + 1) + '">×</button></td>' +
                '</tr>';
        }).join('');
        update();
    }

    function update() {
        var total = 0;
        rows.forEach(function (r) {
            var tr = body.querySelector('tr[data-id="' + r.id + '"]');
            var c = calc(r);
            total += c.w;
            if (!tr) return;
            tr.querySelector('[data-out="w"]').textContent = c.w ? nf0.format(c.w) : '—';
            tr.querySelector('[data-out="i"]').textContent = c.w ? fmtA(c.i) + ' A' : '—';
            tr.querySelector('[data-out="itm"]').textContent = c.itm ? r.polos + '×' + c.itm + ' A' : (c.w ? 'Mayor a 800 A' : '—');
            tr.querySelector('[data-out="cal"]').textContent = c.cal || (c.w ? 'Consultar' : '—');
        });

        document.getElementById('ccTotalW').textContent = nf0.format(total);
        document.getElementById('ccTotalKw').textContent = total ? nf2.format(total / 1000) + ' kW en ' + rows.length + (rows.length === 1 ? ' circuito' : ' circuitos') : 'Agrega tus circuitos para ver el resultado.';

        var pf = porFase(), fs = Object.keys(pf);
        var vals = fs.map(function (f) { return pf[f]; });
        var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
        document.getElementById('ccPhases').innerHTML = fs.map(function (f) {
            var pct = max ? pf[f] / max * 100 : 0;
            return '<div class="cc-bar"><span class="cc-bar-label">Fase ' + f + '</span>' +
                '<span class="cc-bar-track"><span class="cc-bar-fill" style="width:' + pct.toFixed(1) + '%"></span></span>' +
                '<span class="cc-bar-value">' + nf0.format(pf[f]) + ' W</span></div>';
        }).join('');

        var unb = document.getElementById('ccUnbalance');
        if (fs.length > 1 && max > 0) {
            var d = (max - min) / max * 100;
            unb.textContent = 'Desbalance: ' + nf1.format(d) + ' %' + (d <= 5 ? '. Dentro de lo recomendado.' : '. Mayor a 5 %: prueba "Balancear fases" o divide las cargas grandes en más circuitos.');
            unb.className = 'cc-unbalance ' + (d <= 5 ? 'is-ok' : 'is-warn');
        } else {
            unb.textContent = fs.length === 1 ? 'Sistema de una fase: no aplica desbalance.' : '';
            unb.className = 'cc-unbalance';
        }

        // Alimentador: fase más cargada × factor de demanda
        var s = sys(), fdv = fd();
        var dem = total * fdv;
        var iAl = max ? (max * fdv) / (s.vfn * fp()) : 0;
        var itm = itmPara(iAl);
        var cal = calibrePara(itm, iAl, 0);
        document.getElementById('ccDem').textContent = total ? nf2.format(dem / 1000) + ' kW' : '—';
        document.getElementById('ccIal').textContent = total ? fmtA(iAl) + ' A por fase' : '—';
        document.getElementById('ccItm').textContent = itm ? s.fases.length + '×' + itm + ' A' : (total ? 'Mayor a 800 A' : '—');
        document.getElementById('ccCal').textContent = cal || (total ? 'Consultar' : '—');

        save();
    }

    // ---------- balanceo automático ----------
    function balance() {
        var f = sys().fases;
        if (f.length === 1) { say('Un sistema monofásico tiene una sola fase.', ''); return; }
        var load = {};
        f.forEach(function (x) { load[x] = 0; });
        var order = rows.slice().sort(function (a, b) { return calc(b).w - calc(a).w; });
        // primero los de 3 y 2 polos, luego los de 1 polo
        order.sort(function (a, b) { return b.polos - a.polos; });
        order.forEach(function (r) {
            var w = calc(r).w, best = null, bestMax = Infinity;
            faseOptions(r.polos).forEach(function (op) {
                var tmp = {};
                f.forEach(function (x) { tmp[x] = load[x]; });
                op.split('').forEach(function (x) { tmp[x] += w / op.length; });
                var m = Math.max.apply(null, f.map(function (x) { return tmp[x]; }));
                var sum = op.split('').reduce(function (a, x) { return a + load[x]; }, 0);
                if (m < bestMax - 1e-9 || (Math.abs(m - bestMax) < 1e-9 && sum < best.sum)) { bestMax = m; best = { op: op, sum: sum }; }
            });
            r.fase = best.op;
            best.op.split('').forEach(function (x) { load[x] += w / best.op.length; });
        });
        render();
        say('Fases balanceadas.', 'ok');
    }

    // ---------- borrador ----------
    function save() {
        try {
            localStorage.setItem(KEY, JSON.stringify({
                proyecto: form.elements.proyecto.value, tablero: form.elements.tablero.value,
                sistema: sistemaEl.value, fp: fpEl.value, fd: fdEl.value,
                rows: rows.map(function (r) { return { desc: r.desc, tipo: r.tipo, cant: r.cant, w: r.w, polos: r.polos, fase: r.fase }; })
            }));
        } catch (e) { /* sin almacenamiento */ }
    }

    function restore() {
        var d = null;
        try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
        if (!d || !d.rows) return false;
        form.elements.proyecto.value = d.proyecto || '';
        form.elements.tablero.value = d.tablero || '';
        if (SISTEMAS[d.sistema]) sistemaEl.value = d.sistema;
        if (d.fp) fpEl.value = d.fp;
        if (d.fd) fdEl.value = d.fd;
        d.rows.forEach(addRow);
        return true;
    }

    function say(msg, kind) {
        status.textContent = msg;
        status.className = 'form-status' + (kind ? ' is-' + kind : '');
    }

    // ---------- eventos ----------
    body.addEventListener('input', function (e) {
        var tr = e.target.closest('tr'), k = e.target.getAttribute('data-k');
        if (!tr || !k) return;
        var r = rows.find(function (x) { return x.id === +tr.getAttribute('data-id'); });
        var v = e.target.value;
        if (k === 'cant' || k === 'w') v = v === '' ? '' : Math.max(0, parseFloat(v) || 0);
        if (k === 'polos') v = +v;
        r[k] = v;
        if (k === 'polos') { normalize(r); render(); return; }
        update();
    });
    body.addEventListener('change', function (e) {
        if (e.target.getAttribute('data-k') === 'polos') return;
        update();
    });
    body.addEventListener('click', function (e) {
        var b = e.target.closest('[data-del]');
        if (!b) return;
        var id = +b.closest('tr').getAttribute('data-id');
        rows = rows.filter(function (r) { return r.id !== id; });
        render();
    });

    document.getElementById('ccAdd').addEventListener('click', function () {
        addRow();
        render();
        var inputs = body.querySelectorAll('tr:last-child input[data-k="desc"]');
        if (inputs.length) inputs[0].focus();
    });
    document.getElementById('ccBalance').addEventListener('click', balance);

    sistemaEl.addEventListener('change', function () { rows.forEach(normalize); render(); });
    [fpEl, fdEl].forEach(function (el) { el.addEventListener('input', update); });
    ['proyecto', 'tablero'].forEach(function (k) { form.elements[k].addEventListener('input', save); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });

    var btnClear = document.getElementById('ccClear'), clearTimer = null;
    btnClear.addEventListener('click', function () {
        if (!btnClear.classList.contains('is-confirm')) {
            btnClear.classList.add('is-confirm');
            btnClear.textContent = 'Toca otra vez para borrar todo';
            clearTimer = setTimeout(function () {
                btnClear.classList.remove('is-confirm');
                btnClear.textContent = 'Borrar todo';
            }, 4000);
            return;
        }
        clearTimeout(clearTimer);
        btnClear.classList.remove('is-confirm');
        btnClear.textContent = 'Borrar todo';
        rows = [];
        form.elements.proyecto.value = '';
        form.elements.tablero.value = '';
        addRow();
        render();
        say('Cuadro borrado.', '');
    });

    // ---------- PDF ----------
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

    function buildPdf(jsPDF) {
        var doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape' });
        var W = 279.4, X0 = 12, X1 = W - 12;
        var s = sys();
        var verde = [14, 77, 36], gris = [90, 90, 90];
        var proyecto = form.elements.proyecto.value.trim(), tablero = form.elements.tablero.value.trim();
        doc.setProperties({ title: 'Cuadro de cargas' + (proyecto ? ' - ' + proyecto : ''), creator: 'www.mccsep.com.mx' });

        var cols = [
            { h: 'Cto.', w: 12, a: 'center' }, { h: 'Descripción', w: 66 }, { h: 'Tipo', w: 30 },
            { h: 'Cant.', w: 14, a: 'right' }, { h: 'W c/u', w: 18, a: 'right' }, { h: 'Polos', w: 13, a: 'center' },
            { h: 'Fase', w: 13, a: 'center' }, { h: 'W total', w: 22, a: 'right' }, { h: 'Corriente (A)', w: 24, a: 'right' },
            { h: 'Interruptor', w: 22, a: 'center' }, { h: 'Calibre', w: 21.4, a: 'center' }
        ];

        function header(page) {
            doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(verde[0], verde[1], verde[2]);
            doc.text('CUADRO DE CARGAS', X0, 18);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(gris[0], gris[1], gris[2]);
            var meta = [proyecto ? 'Proyecto: ' + proyecto : '', tablero ? 'Tablero: ' + tablero : '', 'Sistema: ' + s.nombre,
                'FP: ' + nf2.format(fp()), 'Factor de demanda: ' + Math.round(fd() * 100) + ' %'].filter(Boolean).join('     ');
            doc.text(meta, X0, 24);
            var hoy = new Date();
            doc.text('Fecha: ' + hoy.toLocaleDateString('es-MX'), X1, 18, { align: 'right' });
            if (page > 1) doc.text('Hoja ' + page, X1, 24, { align: 'right' });
        }
        function thead(y) {
            doc.setFillColor(verde[0], verde[1], verde[2]);
            doc.rect(X0, y - 4.6, X1 - X0, 6.6, 'F');
            doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(255, 255, 255);
            var x = X0;
            cols.forEach(function (c) { cellText(c, x, y, c.h); x += c.w; });
        }
        function cellText(c, x, y, t) {
            if (c.a === 'right') doc.text(t, x + c.w - 2, y, { align: 'right' });
            else if (c.a === 'center') doc.text(t, x + c.w / 2, y, { align: 'center' });
            else doc.text(t, x + 2, y);
        }
        function fit(t, w) {
            t = String(t);
            while (t.length > 1 && doc.getTextWidth(t) > w - 4) t = t.slice(0, -1);
            return t;
        }

        var page = 1, y = 36;
        header(page); thead(y); y += 7;
        doc.setDrawColor(215, 220, 216); doc.setLineWidth(0.2);
        rows.forEach(function (r, idx) {
            if (y > 188) { doc.addPage('letter', 'landscape'); page++; header(page); y = 36; thead(y); y += 7; }
            var c = calc(r);
            if (idx % 2) { doc.setFillColor(244, 247, 245); doc.rect(X0, y - 4.4, X1 - X0, 6.4, 'F'); }
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.3); doc.setTextColor(25, 25, 25);
            var vals = [String(idx + 1), r.desc || '—', TIPOS[r.tipo] || '', r.cant === '' ? '' : nf0.format(r.cant || 0),
                r.w === '' ? '' : nf0.format(r.w || 0), String(r.polos), r.fase, c.w ? nf0.format(c.w) : '—',
                c.w ? fmtA(c.i) : '—', c.itm ? r.polos + 'x' + c.itm + ' A' : (c.w ? '>800 A' : '—'), c.cal || (c.w ? 'Consultar' : '—')];
            var x = X0;
            cols.forEach(function (col, k) { cellText(col, x, y, fit(vals[k], col.w)); x += col.w; });
            doc.line(X0, y + 2, X1, y + 2);
            y += 6.4;
        });

        // Resumen
        if (y > 160) { doc.addPage('letter', 'landscape'); page++; header(page); y = 36; }
        y += 6;
        var pf = porFase(), fs = Object.keys(pf), total = 0;
        rows.forEach(function (r) { total += calc(r).w; });
        var max = Math.max.apply(null, fs.map(function (f) { return pf[f]; }));
        var min = Math.min.apply(null, fs.map(function (f) { return pf[f]; }));
        var fdv = fd(), iAl = max ? max * fdv / (s.vfn * fp()) : 0, itm = itmPara(iAl), cal = calibrePara(itm, iAl, 0);
        var items = [['Carga instalada', nf0.format(total) + ' W (' + nf2.format(total / 1000) + ' kW)']];
        fs.forEach(function (f) { items.push(['Fase ' + f, nf0.format(pf[f]) + ' W']); });
        if (fs.length > 1 && max > 0) items.push(['Desbalance', nf1.format((max - min) / max * 100) + ' %']);
        items.push(['Demanda máxima', nf2.format(total * fdv / 1000) + ' kW']);
        items.push(['Corriente del alimentador', fmtA(iAl) + ' A por fase']);
        items.push(['Interruptor principal sugerido', itm ? s.fases.length + 'x' + itm + ' A' : '—']);
        items.push(['Calibre del alimentador', cal || '—']);
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(verde[0], verde[1], verde[2]);
        doc.text('RESUMEN', X0, y); y += 5;
        items.forEach(function (it, k) {
            var col = k < Math.ceil(items.length / 2) ? 0 : 1;
            var yy = y + (col ? k - Math.ceil(items.length / 2) : k) * 5.4;
            var xx = X0 + col * 130;
            doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8); doc.setTextColor(gris[0], gris[1], gris[2]);
            doc.text(it[0] + ':', xx, yy);
            doc.setFont('helvetica', 'bold'); doc.setTextColor(25, 25, 25);
            doc.text(it[1], xx + 52, yy);
        });

        // Pie en todas las hojas
        var n = doc.getNumberOfPages();
        for (var p = 1; p <= n; p++) {
            doc.setPage(p);
            doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor(gris[0], gris[1], gris[2]);
            doc.text('Cálculo de referencia (NOM-001-SEDE-2012, cobre 75 °C). No incluye caída de tensión, temperatura ni agrupamiento; debe validarlo un profesional.', X0, 206);
            doc.text('Hecho con la herramienta gratuita de MMC Sistemas Eléctricos de Potencia · www.mccsep.com.mx · 55 6906 7198', X1, 210.5, { align: 'right' });
        }
        return doc;
    }

    document.getElementById('ccPdf').addEventListener('click', function () {
        var con = rows.filter(function (r) { return calc(r).w > 0; });
        if (!con.length) { say('Agrega al menos un circuito con cantidad y watts.', 'error'); return; }
        var btn = this, label = btn.textContent;
        btn.disabled = true; btn.textContent = 'Generando PDF…';
        loadJsPDF().then(function (jsPDF) {
            var p = form.elements.proyecto.value.trim();
            var slug = p.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
            buildPdf(jsPDF).save('Cuadro-de-cargas' + (slug ? '-' + slug : '') + '.pdf');
            say('Listo. Tu cuadro de cargas se descargó en PDF.', 'ok');
        }).catch(function () {
            say('No se pudo generar el PDF. Revisa tu conexión e intenta de nuevo.', 'error');
        }).finally(function () {
            btn.disabled = false; btn.textContent = label;
        });
    });

    // ---------- inicio ----------
    var nuevo = !restore();
    if (nuevo) EJEMPLO.forEach(addRow);
    rows.forEach(normalize);
    render();
    if (nuevo) { balance(); say('', ''); }
})();
