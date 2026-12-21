/* ============================================================
   Formato 1 · Solicitud de servicio de energía eléctrica
   bajo el régimen de aportaciones.
   Dibuja el formato en PDF (carta, vectorial) con jsPDF y
   escribe los datos capturados. Sin datos genera el formato
   en blanco para llenarse a mano.
   Uso: MMCFormato1.build(jsPDF, datos) -> documento jsPDF
   ============================================================ */
(function (root) {
    'use strict';

    var INK = [20, 20, 20];        // líneas y textos del formato
    var GRIS = [110, 110, 110];
    var BANDA = [228, 231, 229];
    var DATO = [12, 40, 120];      // color de lo capturado (azul tinta)

    var X0 = 10, X1 = 205.9, W = X1 - X0;

    // Reverso del formato. Se escribe en mayúsculas en el PDF y tal cual en la página.
    var REVERSO = {
        requisitos: [
            ['Tramitar la presente solicitud.'],
            ['El solicitante deberá entregar la documentación e información adicional necesaria para la elaboración del proyecto y presupuesto correspondientes, una vez que el suministrador le notifique que no existe impedimento técnico.',
                'Los tiempos de respuesta del suministrador, previstos en el artículo 34 del Reglamento de la Ley del Servicio Público de Energía Eléctrica en materia de aportaciones, serán en días hábiles y empezarán a contar a partir del día siguiente a la fecha en que el suministrador acuse recibo de la documentación e información solicitada.'],
            ['Para servicios en alta tensión, a partir del ingreso de esta solicitud, se establecerá una adecuada coordinación entre el solicitante y el suministrador, para precisar los requerimientos necesarios de información.'],
            ['En su caso, cubrir la aportación que resulte a su cargo.'],
            ['Cuando sea requerida, estar terminada la obra específica y/o la modificación de las instalaciones.'],
            ['Cuando el caso lo amerite, entregar al suministrador el original del certificado expedido por la unidad verificadora.'],
            ['Celebrar el contrato de suministro correspondiente.']
        ],
        recomendaciones: [
            ['Anexar una relación de cargas que ampare la carga por contratar, considerando la capacidad expresada en watt de: motores, lámparas, contactos y cargas especiales tales como soldadoras, hornos y aparatos de rayos X, entre otros.'],
            ['Para facilitar la ubicación del lugar donde se solicita el servicio, debe anexar a esta solicitud un croquis de localización.'],
            ['Cuando se trate de servicios en media y alta tensión, el suministrador proporcionará el nivel de corto circuito en el punto de suministro y, en su oportunidad, el solicitante deberá proporcionar marca, tipo y capacidad interruptiva del medio de protección y desconexión a instalar en la subestación de su propiedad, con el fin de asegurar la correcta coordinación de protecciones entre sus equipos y los del suministrador.'],
            ['En su caso, contar con las autorizaciones y permisos expedidos por las autoridades competentes, tales como: licencias de construcción, planos de lotificación, acuerdos publicados en la gaceta oficial de las entidades federativas para la autorización de fraccionamientos habitacionales y parques industriales, entre otros.']
        ]
    };

    function reverso(doc) {
        doc.addPage('letter', 'portrait');
        doc.setDrawColor(INK[0], INK[1], INK[2]);
        doc.setLineWidth(0.45);
        doc.roundedRect(X0, 8, W, 263, 6, 6, 'S');
        ink(INK);
        var y = 22, L = 24, R = 196, size = 8.2, lh = 3.9;
        function titulo(t) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(9);
            doc.text(t, 108, y, { align: 'center' });
            y += 9;
        }
        function lista(items) {
            items.forEach(function (it, i) {
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(size);
                doc.text((i + 1) + '.-', L - 8, y);
                it.forEach(function (par, j) {
                    var lines = doc.splitTextToSize(par.toUpperCase(), R - L);
                    doc.text(lines, L, y);
                    y += lines.length * lh + (j < it.length - 1 ? 3 : 0);
                });
                y += 4.2;
            });
        }
        function ink(c) { doc.setTextColor(c[0], c[1], c[2]); }
        titulo('REQUISITOS PARA OBTENER EL SERVICIO');
        lista(REVERSO.requisitos);
        y += 2;
        titulo('RECOMENDACIONES GENERALES');
        lista(REVERSO.recomendaciones);
        y = Math.max(y + 10, 245);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text('A T E N T A M E N T E', 108, y, { align: 'center' });
        doc.setFontSize(8.5);
        doc.text('COMISIÓN FEDERAL DE ELECTRICIDAD', 108, y + 11, { align: 'center' });
    }

    function build(jsPDF, d) {
        d = d || {};
        var doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait' });
        doc.setProperties({
            title: 'Solicitud de servicio de energía eléctrica bajo el régimen de aportaciones',
            subject: 'Formato 1',
            creator: 'www.mccsep.com.mx'
        });
        doc.setLineJoin('round');

        // ---------- utilidades ----------
        function v(k) {
            var x = d[k];
            return x == null ? '' : String(x).trim();
        }
        function ink(c) { doc.setTextColor(c[0], c[1], c[2]); }
        function lbl(x, y, t, size, bold) {
            doc.setFont('helvetica', bold === false ? 'normal' : 'bold');
            doc.setFontSize(size || 6.6);
            ink(INK);
            doc.text(t, x, y);
            return doc.getTextWidth(t);
        }
        function tw(t, size, bold) {
            doc.setFont('helvetica', bold === false ? 'normal' : 'bold');
            doc.setFontSize(size || 6.6);
            return doc.getTextWidth(t);
        }
        // Escribe un dato ajustándolo al ancho disponible
        function val(x, y, w, t, align, size) {
            if (!t) return;
            doc.setFont('helvetica', 'normal');
            var s = size || 9;
            doc.setFontSize(s);
            while (doc.getTextWidth(t) > w && s > 5.5) {
                s -= 0.25;
                doc.setFontSize(s);
            }
            if (doc.getTextWidth(t) > w) {
                while (t.length > 1 && doc.getTextWidth(t + '...') > w) t = t.slice(0, -1);
                t += '...';
            }
            ink(DATO);
            if (align === 'center') doc.text(t, x + w / 2, y - 0.7, { align: 'center' });
            else doc.text(t, x + 0.8, y - 0.7);
        }
        function hline(x1, x2, y) {
            doc.setDrawColor(INK[0], INK[1], INK[2]);
            doc.setLineWidth(0.2);
            doc.line(x1, y, x2, y);
        }
        // Etiqueta + línea + dato. Devuelve la x final.
        function field(x, y, label, x2, value, unit, size) {
            var lw = label ? lbl(x, y, label) + 1.2 : 0;
            var uw = unit ? tw(unit) + 1.2 : 0;
            hline(x + lw, x2 - uw, y + 0.4);
            if (unit) lbl(x2 - uw + 1.2, y, unit);
            val(x + lw, y, x2 - uw - x - lw - 0.5, value, null, size);
            return x2;
        }
        function check(x, y, on, label, opts) {
            opts = opts || {};
            var s = 3.3;
            doc.setDrawColor(INK[0], INK[1], INK[2]);
            doc.setLineWidth(0.25);
            doc.rect(x, y - s + 0.5, s, s);
            if (on) {
                doc.setDrawColor(DATO[0], DATO[1], DATO[2]);
                doc.setLineWidth(0.55);
                doc.line(x + 0.6, y - s + 1.1, x + s - 0.6, y - 0.1);
                doc.line(x + s - 0.6, y - s + 1.1, x + 0.6, y - 0.1);
            }
            if (label) lbl(x + s + 2, y, label, opts.size, opts.bold);
        }
        function frame(y, h, title) {
            doc.setDrawColor(INK[0], INK[1], INK[2]);
            doc.setLineWidth(0.45);
            doc.roundedRect(X0, y, W, h, 2.2, 2.2, 'S');
            if (title) {
                doc.setFillColor(BANDA[0], BANDA[1], BANDA[2]);
                doc.setFont('helvetica', 'bold');
                doc.setFontSize(7.4);
                var w = doc.getTextWidth(title) + 6;
                doc.rect(X0 + 0.25, y - 6.2, w, 5.2, 'F');
                ink(INK);
                doc.text(title, X0 + 3, y - 2.6);
            }
        }
        var is = function (k, x) { return v(k) === x; };
        var on = function (k) { return d[k] === true || d[k] === 'on' || d[k] === 'si'; };

        var y;

        // ================= ENCABEZADO =================
        doc.setDrawColor(INK[0], INK[1], INK[2]);
        doc.setLineWidth(0.45);
        doc.roundedRect(X0, 8, W, 26, 2.2, 2.2, 'S');
        doc.setLineWidth(0.25);
        doc.line(52, 8, 52, 34);
        doc.line(140, 8, 140, 34);
        lbl(16, 19, 'LOGOTIPO DEL', 6.8);
        lbl(16, 23.5, 'SUMINISTRADOR', 6.8);

        ink(GRIS);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11.5);
        doc.text('NOMBRE DEL SUMINISTRADOR', 96, 15.5, { align: 'center' });
        doc.setFontSize(6.6);
        doc.text('SOLICITUD DE SERVICIO DE ENERGÍA ELÉCTRICA', 96, 21.5, { align: 'center' });
        doc.text('BAJO EL RÉGIMEN DE APORTACIONES', 96, 26, { align: 'center' });

        field(143, 14, 'SOLICITUD No.', 203, '');
        field(143, 20.5, 'ÁREA RECEPTORA:', 203, '');
        lbl(143, 27, 'FECHA:');
        var f = v('fecha').split('-'); // aaaa-mm-dd
        hline(160, 174, 27.4); hline(177, 189, 27.4); hline(192, 203, 27.4);
        if (f.length === 3) {
            val(160, 27, 14, f[2], 'center');
            val(177, 27, 12, f[1], 'center');
            val(192, 27, 11, f[0], 'center');
        }
        lbl(164.5, 30.6, 'DÍA', 4.8, false);
        lbl(180.5, 30.6, 'MES', 4.8, false);
        lbl(195, 30.6, 'AÑO', 4.8, false);

        // ================= PROPÓSITO =================
        y = 37;
        frame(y, 16);
        lbl(X0 + 3, y + 4.6, 'POR MEDIO DE LA PRESENTE, SOLICITO QUE SE REALICE EL ESTUDIO TÉCNICO-ECONÓMICO PARA:', 7.2);
        check(X0 + 10, y + 9.4, is('proposito', 'obtener'), 'OBTENER EL SERVICIO DE ENERGÍA ELÉCTRICA', { bold: false, size: 6.8 });
        check(108, y + 9.4, is('proposito', 'modificacion'), 'MODIFICACIÓN DE INSTALACIONES DEL SUMINISTRADOR', { bold: false, size: 6.8 });
        lbl(X0 + 3, y + 13.6, 'EN EL DOMICILIO Y CON LOS DATOS QUE SE INDICAN', 6.8, false);

        // ================= DATOS DEL SOLICITANTE =================
        y = 61;
        frame(y, 39, 'DATOS DEL SOLICITANTE:');
        var r = y + 5.4, g = 5.0;
        field(X0 + 3, r, 'NOMBRE, DENOMINACIÓN O RAZÓN SOCIAL:', 203, v('nombre'));
        r += g;
        field(X0 + 3, r, 'DOMICILIO DEL SERVICIO SOLICITADO:', 136, v('dom_servicio'));
        field(138, r, 'COLONIA:', 203, v('colonia'));
        r += g;
        field(X0 + 3, r, 'ENTRE CALLES', 62, v('entre1'));
        field(63, r, 'Y', 108, v('entre2'));
        field(110, r, 'DELEG. O MUNICIPIO:', 170, v('municipio'));
        field(172, r, 'C.P.', 203, v('cp'));
        r += g;
        field(X0 + 3, r, 'ESTADO:', 72, v('estado'));
        field(74, r, 'TELÉFONO:', 140, v('telefono'));
        field(142, r, 'FAX:', 203, v('fax'));
        r += g;
        field(X0 + 3, r, 'REFERENCIAS COMPLEMENTARIAS PARA LA LOCALIZACIÓN DEL SERVICIO:', 203, v('referencias'));
        r += g;
        field(X0 + 3, r, 'DOMICILIO PARA RECIBIR NOTIFICACIONES:', 203, v('dom_notif'));
        r += g;
        field(X0 + 3, r, 'DELEG. O MUNICIPIO:', 80, v('notif_municipio'));
        field(82, r, 'ESTADO:', 130, v('notif_estado'));
        field(132, r, 'TELÉFONO:', 172, v('notif_telefono'));
        field(174, r, 'FAX:', 203, v('notif_fax'));

        // ================= CARACTERÍSTICAS =================
        y = 108;
        frame(y, 51, 'CARACTERÍSTICAS DEL SERVICIO SOLICITADO:');
        r = y + 4.8;
        lbl(20, r, 'TIPO*:');
        lbl(70, r, 'TENSIÓN:');
        lbl(98, r, 'FASES:');
        lbl(148, r, 'CLASE DE SERVICIO');
        hline(148, 148 + tw('CLASE DE SERVICIO'), r + 0.5);
        var rr = r + 4.8, gg = 4.8;
        check(14, rr, is('tipo', 'nuevo'), 'NUEVO', { bold: false });
        check(14, rr + gg, is('tipo', 'modificacion'), 'MODIFICACIÓN DE CARGA', { bold: false });
        check(14, rr + 2 * gg, is('tipo', 'provisional'), 'PROVISIONAL', { bold: false });
        hline(37, 45, rr + 2 * gg + 0.4);
        val(37, rr + 2 * gg, 8, is('tipo', 'provisional') ? v('meses') : '', 'center');
        lbl(46, rr + 2 * gg, 'MESES', 6.6, false);

        check(64, rr, is('tension', 'baja'), 'BAJA', { bold: false });
        check(64, rr + gg, is('tension', 'media'), 'MEDIA', { bold: false });
        check(64, rr + 2 * gg, is('tension', 'alta'), 'ALTA', { bold: false });

        check(96, rr, is('fases', '1'), '1', { bold: false });
        check(96, rr + gg, is('fases', '2'), '2', { bold: false });
        check(96, rr + 2 * gg, is('fases', '3'), '3', { bold: false });

        var c1 = [['domestico', 'DOMÉSTICO'], ['comercial', 'COMERCIAL'], ['industrial', 'INDUSTRIAL'],
            ['col_pueblo', 'COL. O PUEBLO'], ['bombeo', 'BOMBEO DE AGUA'], ['mercado', 'MERCADO'],
            ['parque_ind', 'PARQUE INDUSTRIAL']];
        var c2 = [['alumbrado', 'ALUMBRADO PÚBLICO'], ['centro_com', 'CENTRO COMERCIAL'],
            ['fracc', 'FRACC. O UNID. HAB.'], ['escuela', 'ESCUELA'], ['edificio', 'EDIF. OFNAS. O DEPTOS.'],
            ['des_turistico', 'DESARROLLO TURÍSTICO']];
        c1.forEach(function (c, i) { check(120, rr + i * gg, is('clase', c[0]), c[1], { bold: false }); });
        c2.forEach(function (c, i) { check(163, rr + i * gg, is('clase', c[0]), c[1], { bold: false }); });
        check(163, rr + 6 * gg, is('clase', 'otro'), 'OTRO', { bold: false });
        hline(175, 203, rr + 6 * gg + 0.4);
        val(175, rr + 6 * gg, 28, is('clase', 'otro') ? v('clase_otro') : '');
        lbl(181, rr + 6 * gg + 2.7, 'ESPECIFIQUE', 4.8, false);

        field(14, rr + 4 * gg, 'NÚMERO DE SERVICIOS:', 110, v('num_servicios'));
        var fr = v('fecha_requerida').split('-');
        field(14, rr + 5 * gg, 'FECHA EN QUE SE REQUIERE EL SERVICIO:', 110,
            fr.length === 3 ? fr[2] + '/' + fr[1] + '/' + fr[0] : '');

        r = rr + 7 * gg + 1.2;
        lbl(14, r, '* PARA SERVICIOS EN BAJA TENSIÓN, EN CASO DE CONOCERSE, INDICAR LA DISTANCIA ENTRE EL POSTE O REGISTRO DE BAJA TENSIÓN MÁS CERCANO DE', 6.1, false);
        var dx = 14 + lbl(14, r + 3.4, 'CFE Y LAS INSTALACIONES DEL SOLICITANTE:', 6.1, false) + 1.5;
        hline(dx, dx + 20, r + 3.8);
        val(dx, r + 3.4, 20, is('tension', 'baja') ? v('distancia') : '', 'center');
        lbl(dx + 21.5, r + 3.4, 'METROS.', 6.1, false);

        // ================= CARGA Y DEMANDA =================
        y = 167;
        frame(y, 30, 'DATOS DE LA CARGA Y DEMANDA DEL SERVICIO:');
        var nuevo = is('tipo', 'nuevo') || is('tipo', 'provisional');
        var modif = is('tipo', 'modificacion');
        r = y + 5.2;
        lbl(14, r, 'SERVICIO NUEVO O PROVISIONAL:');
        field(66, r, 'CARGA POR CONTRATAR:', 132, nuevo ? v('nuevo_carga') : '', 'kW');
        field(136, r, 'DEMANDA SOLICITADA:', 203, nuevo ? v('nuevo_demanda') : '', 'kW');
        r += 5;
        lbl(14, r, 'SERVICIO EXISTENTE CON NECESIDADES DE MODIFICACIÓN DE CARGA Y DEMANDA:');
        r += 4.4;
        lbl(44, r, 'ACTUAL:', 6.6, false);
        lbl(140, r, 'POR CONTRATAR:', 6.6, false);
        r += 4.2;
        field(14, r, 'CARGA CONTRATADA:', 98, modif ? v('act_carga') : '', 'kW');
        field(116, r, 'CARGA:', 178, modif ? v('por_carga') : '', 'kW');
        r += 4.2;
        field(14, r, 'DEMANDA CONTRATADA:', 98, modif ? v('act_demanda') : '', 'kW');
        field(116, r, 'DEMANDA:', 178, modif ? v('por_demanda') : '', 'kW');
        r += 4.2;
        field(14, r, 'NÚMERO DE FASES:', 98, modif ? v('act_fases') : '');

        // ================= MEDIA Y ALTA TENSIÓN =================
        y = 205;
        frame(y, 21, 'DATOS ADICIONALES PARA SERVICIOS EN MEDIA Y ALTA TENSIÓN:');
        var mt = is('tension', 'media') || is('tension', 'alta');
        var m = function (k) { return mt ? v(k) : ''; };
        var mis = function (k, x) { return mt && is(k, x); };
        r = y + 5;
        field(14, r, 'CAPACIDAD DE LA SUBESTACIÓN PARTICULAR:', 98, m('se_capacidad'), 'kVA');
        field(101, r, 'TENSIÓN PRIMARIA*:', 150, m('tension_primaria'), 'kV');
        field(153, r, 'TENSIÓN SECUNDARIA:', 203, m('tension_secundaria'), 'kV');
        r += 5;
        lbl(14, r, 'UBICACIÓN PROPUESTA DE LA S.E. DEL SOLICITANTE:');
        check(80, r, mis('se_ubicacion', 'planta_baja'), 'PLANTA BAJA', { bold: false });
        check(112, r, mis('se_ubicacion', 'sotano'), '1er SÓTANO', { bold: false });
        check(142, r, mis('se_ubicacion', 'otro'), 'OTRO', { bold: false });
        hline(154, 203, r + 0.4);
        val(154, r, 49, mis('se_ubicacion', 'otro') ? v('se_ubicacion_otro') : '');
        r += 4.6;
        lbl(14, r, 'USO DE LA SUBESTACIÓN:');
        check(52, r, mis('se_uso', 'individual'), 'INDIVIDUAL', { bold: false });
        check(80, r, mis('se_uso', 'compartida'), 'COMPARTIDA', { bold: false });
        r += 4.6;
        lbl(14, r, 'TIPO DE SUBESTACIÓN:');
        var ts = [['encapsulada', 'ENCAPSULADA (SF6)', 46], ['blindada', 'BLINDADA', 80], ['intemperie', 'INTEMPERIE', 103],
            ['poste', 'POSTE', 128], ['pedestal', 'PEDESTAL', 146], ['otro', 'OTRO', 168]];
        ts.forEach(function (t) { check(t[2], r, mis('se_tipo', t[0]), t[1], { bold: false }); });
        hline(179, 203, r + 0.4);
        val(179, r, 24, mis('se_tipo', 'otro') ? v('se_tipo_otro') : '');

        // ================= MODIFICACIÓN DE INSTALACIONES =================
        y = 234;
        frame(y, 12, 'MODIFICACIÓN DE INSTALACIONES:');
        var mo = is('proposito', 'modificacion');
        var mc = function (k) { return mo && on(k); };
        r = y + 4.8;
        check(16, r, mc('mod_postes'), 'POSTES', { bold: false });
        check(62, r, mc('mod_acometida'), 'ACOMETIDA(S)', { bold: false });
        check(120, r, mc('mod_subestacion'), 'SUBESTACIÓN DEL SUMINISTRADOR', { bold: false });
        r += 4.8;
        check(16, r, mc('mod_lineas'), 'LÍNEAS', { bold: false });
        check(62, r, mc('mod_medicion'), 'EQUIPO DE MEDICIÓN', { bold: false });
        check(120, r, mc('mod_otro'), 'OTRO', { bold: false });
        hline(132, 203, r + 0.4);
        val(132, r, 71, mc('mod_otro') ? v('mod_otro_txt') : '');

        // ================= FIRMA Y PERSONA DESIGNADA =================
        y = 250;
        doc.setDrawColor(INK[0], INK[1], INK[2]);
        doc.setLineWidth(0.45);
        doc.roundedRect(X0, y, W, 23, 2.2, 2.2, 'S');
        doc.setLineWidth(0.25);
        doc.line(122, y, 122, y + 23);
        var moral = is('persona', 'moral');
        var pm = function (k) { return moral ? v(k) : ''; };
        lbl(13, y + 3.4, 'DECLARO BAJO PROTESTA DE DECIR VERDAD, QUE LOS DATOS ASENTADOS SON CIERTOS.', 5.7, false);
        lbl(13, y + 6.8, 'EN CASO DE PERSONA MORAL:', 5.7, false);
        field(49, y + 7.4, 'NOMBRE:', 119, pm('pm_nombre'), null, 7.5);
        field(49, y + 11.3, 'CARGO:', 119, pm('pm_cargo'), null, 7.5);
        field(49, y + 15.2, 'TEL/FAX:', 119, pm('pm_tel'), null, 7.5);
        field(49, y + 19.1, 'CORREO ELECTRÓNICO:', 119, pm('pm_correo'), null, 7.5);
        hline(13, 46, y + 17.6);
        lbl(15, y + 20.6, 'FIRMA DEL SOLICITANTE', 6.2, true);

        lbl(125, y + 3.4, 'EN SU CASO, PERSONA DESIGNADA PARA REALIZAR LOS TRÁMITES', 5.7, false);
        var des = on('designada');
        var dd = function (k) { return des ? v(k) : ''; };
        field(125, y + 9, 'NOMBRE:', 203, dd('des_nombre'), null, 8);
        field(125, y + 14, 'TELÉFONO Y FAX:', 203, dd('des_tel'), null, 8);
        field(125, y + 19, 'CORREO ELECTRÓNICO:', 203, dd('des_correo'), null, 8);

        lbl(X0 + 3, 276.6, 'IMPORTANTE:', 7);
        lbl(40, 276.6, 'FAVOR DE VERIFICAR LOS REQUISITOS Y RECOMENDACIONES LISTADOS AL REVERSO.', 6.6, false);

        reverso(doc);
        return doc;
    }

    root.MMCFormato1 = { build: build, reverso: REVERSO };
})(typeof window !== 'undefined' ? window : globalThis);
