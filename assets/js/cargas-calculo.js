/* ============================================================
   Cálculos compartidos del cuadro de cargas y del diagrama
   unifilar (NOM-001-SEDE-2012, cobre 75 °C). Funciones puras.
   ============================================================ */
(function (root) {
    'use strict';

    var KEY = 'mmc-cuadro-cargas-v1';

    var SISTEMAS = {
        '1f': { nombre: 'Monofásico 127 V (1F-2H)', corto: '1F-2H, 127 V', vfn: 127, vff: 127, fases: ['A'] },
        '2f': { nombre: 'Bifásico 220/127 V (2F-3H)', corto: '2F-3H, 220/127 V', vfn: 127, vff: 220, fases: ['A', 'B'] },
        '3f': { nombre: 'Trifásico 220/127 V (3F-4H)', corto: '3F-4H, 220/127 V', vfn: 127, vff: 220, fases: ['A', 'B', 'C'] },
        '3f480': { nombre: 'Trifásico 480/277 V (3F-4H)', corto: '3F-4H, 480/277 V', vfn: 277, vff: 480, fases: ['A', 'B', 'C'] }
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

    // Conductor de puesta a tierra de equipos, tabla 250-122 (cobre)
    var TIERRA = [[15, '14 AWG'], [20, '12 AWG'], [60, '10 AWG'], [100, '8 AWG'], [200, '6 AWG'],
        [300, '4 AWG'], [400, '3 AWG'], [500, '2 AWG'], [600, '1 AWG'], [800, '1/0 AWG']];

    function cfgDe(c) {
        c = c || {};
        var fp = parseFloat(c.fp), fd = parseFloat(c.fd);
        return {
            sistema: SISTEMAS[c.sistema] ? c.sistema : '2f',
            s: SISTEMAS[c.sistema] || SISTEMAS['2f'],
            fp: fp >= 0.5 && fp <= 1 ? fp : 0.9,
            fd: fd >= 10 && fd <= 100 ? fd / 100 : 1
        };
    }

    function corriente(w, polos, cfg) {
        var s = cfg.s, p = cfg.fp;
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

    function siguienteItm(a) {
        for (var k = 0; k < ITM.length; k++) if (ITM[k] >= a) return ITM[k];
        return Infinity;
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

    function tierraPara(itm) {
        if (!itm) return null;
        for (var k = 0; k < TIERRA.length; k++) if (itm <= TIERRA[k][0]) return TIERRA[k][1];
        return null;
    }

    function circuito(r, cfg) {
        var w = (r.cant || 0) * (r.w || 0);
        var i = corriente(w, r.polos, cfg);
        var itm = itmPara(i);
        var cal = calibrePara(itm, i, r.tipo === 'contactos' ? 1 : 0);
        return { w: w, i: i, itm: itm, cal: cal, tierra: tierraPara(itm) };
    }

    function porFase(rows, cfg) {
        var res = {};
        cfg.s.fases.forEach(function (f) { res[f] = 0; });
        rows.forEach(function (r) {
            var w = circuito(r, cfg).w;
            var fs = (r.fase || '').split('').filter(function (f) { return f in res; });
            if (!fs.length) return;
            fs.forEach(function (f) { res[f] += w / fs.length; });
        });
        return res;
    }

    function resumen(rows, cfg) {
        var total = 0;
        rows.forEach(function (r) { total += circuito(r, cfg).w; });
        var pf = porFase(rows, cfg), fs = Object.keys(pf);
        var vals = fs.map(function (f) { return pf[f]; });
        var max = Math.max.apply(null, vals), min = Math.min.apply(null, vals);
        var iAl = max ? (max * cfg.fd) / (cfg.s.vfn * cfg.fp) : 0;
        var itm = itmPara(iAl);
        return {
            total: total, porFase: pf, max: max, min: min,
            desbalance: fs.length > 1 && max > 0 ? (max - min) / max * 100 : null,
            demanda: total * cfg.fd,
            iAl: iAl, itm: itm, cal: calibrePara(itm, iAl, 0), tierra: tierraPara(itm)
        };
    }

    function leerGuardado() {
        try {
            var d = JSON.parse(localStorage.getItem(KEY) || 'null');
            return d && d.rows ? d : null;
        } catch (e) { return null; }
    }

    root.MMCCargas = {
        KEY: KEY, SISTEMAS: SISTEMAS, TIPOS: TIPOS, ITM: ITM, CAL: CAL,
        cfg: cfgDe, corriente: corriente, itmPara: itmPara, calibrePara: calibrePara, tierraPara: tierraPara,
        circuito: circuito, porFase: porFase, resumen: resumen, leerGuardado: leerGuardado
    };
})(typeof window !== 'undefined' ? window : globalThis);
