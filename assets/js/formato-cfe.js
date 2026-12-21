/* ============================================================
   Solicitud CFE (Formato 1): formulario en línea
   - Muestra u oculta secciones según las respuestas (data-show)
   - Guarda un borrador en este navegador (localStorage)
   - Valida lo indispensable y genera el PDF con jsPDF
   ============================================================ */
(function () {
    'use strict';

    var form = document.getElementById('f1Form');
    if (!form) return;

    var KEY = 'mmc-formato1-v1';
    var JSPDF_SRC = '/assets/vendor/jspdf.umd.min.js';
    var MMC = {
        des_nombre: 'MMC Sistemas Eléctricos de Potencia S.A. de C.V.',
        des_tel: '55 6906 7198',
        des_correo: 'mccsistemaselectricos@outlook.com'
    };

    var status = document.getElementById('f1Status');
    var btnPdf = document.getElementById('f1Pdf');
    var btnBlank = document.getElementById('f1Blank');
    var btnClear = document.getElementById('f1Clear');
    var notifMismo = document.getElementById('notif_mismo');
    var notifFields = document.getElementById('notifFields');
    var nombreLabel = document.getElementById('nombreLabel');
    var index = document.getElementById('f1Index');

    // ---------- lectura de datos ----------
    function data() {
        var d = {};
        Array.prototype.forEach.call(form.elements, function (el) {
            if (!el.name) return;
            if (el.type === 'radio') { if (el.checked) d[el.name] = el.value; else if (!(el.name in d)) d[el.name] = ''; }
            else if (el.type === 'checkbox') d[el.name] = el.checked ? 'on' : '';
            else d[el.name] = el.value.trim();
        });
        return d;
    }

    function forPdf() {
        var d = data();
        if (d.notif_mismo === 'on') {
            d.dom_notif = [d.dom_servicio, d.colonia, d.cp ? 'C.P. ' + d.cp : ''].filter(Boolean).join(', ');
            d.notif_municipio = d.municipio;
            d.notif_estado = d.estado;
            d.notif_telefono = d.telefono;
            d.notif_fax = d.fax;
        }
        d.designada = d.designada === 'on';
        return d;
    }

    // ---------- secciones condicionales ----------
    function matches(rule, d) {
        var p = rule.split('='), key = p[0], vals = p[1].split('|');
        return vals.indexOf(d[key] || '') !== -1;
    }

    function refresh() {
        var d = data();
        form.querySelectorAll('[data-show]').forEach(function (el) {
            el.hidden = !matches(el.getAttribute('data-show'), d);
        });
        notifFields.hidden = notifMismo.checked;
        nombreLabel.textContent = d.persona === 'moral' ? 'Denominación o razón social' : 'Nombre completo';
        buildIndex();
    }

    // Índice de pasos visibles en el panel lateral
    function buildIndex() {
        var secs = form.querySelectorAll('.f1-sec');
        var html = '', n = 0;
        secs.forEach(function (s) {
            if (s.hidden) return;
            n++;
            s.querySelector('.f1-num').textContent = n;
            var title = s.querySelector('legend').lastChild.textContent.trim();
            html += '<li><a href="#' + s.id + '">' + title + '</a></li>';
        });
        index.innerHTML = html;
    }

    // ---------- borrador ----------
    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(data())); } catch (e) { /* sin almacenamiento */ }
    }

    function restore() {
        var d = null;
        try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
        if (!d) return false;
        Array.prototype.forEach.call(form.elements, function (el) {
            if (!el.name || !(el.name in d)) return;
            if (el.type === 'radio') el.checked = d[el.name] === el.value;
            else if (el.type === 'checkbox') el.checked = d[el.name] === 'on';
            else el.value = d[el.name];
        });
        return true;
    }

    // ---------- validación ----------
    function setError(name, msg) {
        var p = form.querySelector('[data-error="' + name + '"]');
        if (p) p.textContent = msg || '';
        var el = form.elements[name];
        if (el && el.tagName) {
            if (msg) el.setAttribute('aria-invalid', 'true');
            else el.removeAttribute('aria-invalid');
        }
    }

    function visible(el) {
        return el && !el.closest('[hidden]');
    }

    function validate() {
        var d = data(), errs = [];
        form.querySelectorAll('[data-error]').forEach(function (p) { setError(p.getAttribute('data-error'), ''); });

        function need(name, msg) {
            var el = form.querySelector('[data-error="' + name + '"]');
            if (!visible(el)) return;
            if (!d[name]) { setError(name, msg); errs.push(name); }
        }
        need('proposito', 'Elige qué necesitas solicitar.');
        need('nombre', d.persona === 'moral' ? 'Escribe la razón social.' : 'Escribe tu nombre.');
        need('dom_servicio', 'Escribe el domicilio del servicio.');
        need('colonia', 'Escribe la colonia.');
        need('municipio', 'Escribe la alcaldía o municipio.');
        need('estado', 'Escribe el estado.');
        need('tipo', 'Elige el tipo de servicio.');
        need('tension', 'Elige la tensión.');
        need('fases', 'Elige el número de fases.');
        need('clase', 'Elige la clase de servicio.');
        need('clase_otro', 'Especifica la clase de servicio.');
        need('meses', 'Indica cuántos meses.');
        need('nuevo_carga', 'Indica la carga por contratar.');
        need('act_carga', 'Indica la carga contratada.');
        need('por_carga', 'Indica la carga que necesitas.');
        need('se_capacidad', 'Indica la capacidad de la subestación.');
        need('pm_nombre', 'Escribe el nombre del representante.');
        if (!notifMismo.checked) need('dom_notif', 'Escribe el domicilio para notificaciones.');

        if (d.cp && !/^\d{5}$/.test(d.cp)) { setError('cp', 'El código postal lleva 5 dígitos.'); errs.push('cp'); }
        else need('cp', 'Escribe el código postal.');
        var tel = (d.telefono || '').replace(/\D/g, '');
        if (d.telefono && tel.length < 10) { setError('telefono', 'Escribe el teléfono a 10 dígitos.'); errs.push('telefono'); }
        else need('telefono', 'Escribe un teléfono de contacto.');

        if (d.proposito === 'modificacion') {
            var any = ['mod_postes', 'mod_lineas', 'mod_acometida', 'mod_medicion', 'mod_subestacion', 'mod_otro']
                .some(function (k) { return d[k] === 'on'; });
            if (!any) { setError('mod', 'Marca al menos una instalación.'); errs.push('mod'); }
        }
        return errs;
    }

    function focusError(name) {
        var el = form.elements[name];
        if (el && el.length && !el.tagName) el = el[0];
        if (!el || !el.focus) el = form.querySelector('[data-error="' + name + '"]');
        var box = el.closest('.field') || el.closest('.f1-sec') || el;
        box.scrollIntoView({ block: 'center' });
        if (el.focus) el.focus({ preventScroll: true });
    }

    function say(msg, kind) {
        status.textContent = msg;
        status.className = 'form-status' + (kind ? ' is-' + kind : '');
    }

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

    function slug(t) {
        return (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
    }

    function download(d, name, btn) {
        var label = btn.textContent;
        btn.disabled = true;
        btn.textContent = 'Generando PDF…';
        return loadJsPDF().then(function (jsPDF) {
            window.MMCFormato1.build(jsPDF, d).save(name);
        }).catch(function () {
            say('No se pudo generar el PDF. Revisa tu conexión e intenta de nuevo.', 'error');
            throw new Error('pdf');
        }).finally(function () {
            btn.disabled = false;
            btn.textContent = label;
        });
    }

    btnPdf.addEventListener('click', function () {
        var errs = validate();
        if (errs.length) {
            say(errs.length === 1 ? 'Falta 1 dato. Lo marcamos en rojo.' : 'Faltan ' + errs.length + ' datos. Los marcamos en rojo.', 'error');
            focusError(errs[0]);
            return;
        }
        var d = forPdf();
        download(d, 'Solicitud-CFE' + (d.nombre ? '-' + slug(d.nombre) : '') + '.pdf', btnPdf).then(function () {
            say('Listo. Imprime las dos hojas (solicitud y requisitos), firma y entrégala en CFE con los documentos que se piden.', 'ok');
        }).catch(function () { });
    });

    btnBlank.addEventListener('click', function () {
        download({}, 'Solicitud-CFE-en-blanco.pdf', btnBlank).catch(function () { });
    });

    // Borrar en dos toques, sin ventanas emergentes
    var clearTimer = null;
    btnClear.addEventListener('click', function () {
        if (!btnClear.classList.contains('is-confirm')) {
            btnClear.classList.add('is-confirm');
            btnClear.textContent = 'Toca otra vez para borrar todo';
            clearTimer = setTimeout(function () {
                btnClear.classList.remove('is-confirm');
                btnClear.textContent = 'Borrar mis datos';
            }, 4000);
            return;
        }
        clearTimeout(clearTimer);
        try { localStorage.removeItem(KEY); } catch (e) { }
        form.reset();
        setToday();
        form.querySelectorAll('[data-error]').forEach(function (p) { setError(p.getAttribute('data-error'), ''); });
        btnClear.classList.remove('is-confirm');
        btnClear.textContent = 'Borrar mis datos';
        say('Datos borrados.', '');
        refresh();
    });

    document.getElementById('f1Mmc').addEventListener('click', function () {
        Object.keys(MMC).forEach(function (k) { form.elements[k].value = MMC[k]; });
        save();
    });

    // ---------- eventos ----------
    function setToday() {
        var f = form.elements.fecha;
        if (f.value) return;
        var t = new Date();
        f.value = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
    }

    form.addEventListener('input', function (e) {
        if (e.target.name === 'cp') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5);
        if (e.target.name) setError(e.target.name, '');
        save();
    });
    form.addEventListener('change', function (e) {
        if (e.target.name) setError(e.target.name, '');
        if (/^mod_/.test(e.target.name)) setError('mod', '');
        refresh();
        save();
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });

    // Requisitos del reverso, desde la misma fuente que el PDF
    function fillList(id, items) {
        var ol = document.getElementById(id);
        if (!ol) return;
        ol.innerHTML = '';
        items.forEach(function (it) {
            var li = document.createElement('li');
            it.forEach(function (par) {
                var pp = document.createElement('p');
                pp.textContent = par;
                li.appendChild(pp);
            });
            ol.appendChild(li);
        });
    }
    if (window.MMCFormato1 && window.MMCFormato1.reverso) {
        fillList('f1Requisitos', window.MMCFormato1.reverso.requisitos);
        fillList('f1Recomendaciones', window.MMCFormato1.reverso.recomendaciones);
    }

    restore();
    setToday();
    refresh();
})();
