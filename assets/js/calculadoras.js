/**
 * MMC SISTEMAS ELÉCTRICOS DE POTENCIA
 * Herramientas de cálculo eléctrico — Corriente y potencia
 *
 * Fórmulas
 *   Monofásico (fase-neutro) y bifásico (fase-fase):  S = V · I
 *   Trifásico (V entre fases):                         S = √3 · V · I
 *   Potencia activa:   P = S · FP
 *   Potencia reactiva: Q = √(S² − P²)
 *   Motor:             P_eléctrica = HP · 0.746 / η   (1 HP = 0.746 kW mecánicos)
 */

(function () {
    const HP_KW = 0.746;

    const form = document.getElementById('calcForm');
    if (!form) return;

    const $ = (id) => document.getElementById(id);
    const el = {
        tension: $('tension'),
        tensionOtra: $('tensionOtra'),
        tensionOtraField: $('tensionOtraField'),
        valor: $('valor'),
        valorLabel: $('valorLabel'),
        valorUnit: $('valorUnit'),
        valorError: $('valorError'),
        fp: $('fp'),
        eficiencia: $('eficiencia'),
        sistemaHint: $('sistemaHint'),
        mainLabel: $('mainLabel'),
        mainValue: $('mainValue'),
        mainUnit: $('mainUnit'),
        explain: $('explain'),
        formula: $('formula'),
        out: { A: $('rA'), kW: $('rKW'), kVA: $('rKVA'), kVAR: $('rKVAR'), HP: $('rHP') }
    };

    const SISTEMAS = {
        mono: { k: 1, nombre: 'monofásica', hint: 'Una fase y neutro, por ejemplo 127 V.', tensionTipica: '127' },
        bi: { k: 1, nombre: 'bifásica', hint: 'Dos fases; usa la tensión entre fases, por ejemplo 220 V.', tensionTipica: '220' },
        tri: { k: Math.sqrt(3), nombre: 'trifásica', hint: 'Tres fases; usa la tensión entre fases, por ejemplo 220, 440 o 480 V.', tensionTipica: '220' }
    };

    const DATOS = {
        A: { label: 'Corriente', unit: 'A', ejemplo: 30 },
        kW: { label: 'Potencia activa', unit: 'kW', ejemplo: 10 },
        kVA: { label: 'Potencia aparente', unit: 'kVA', ejemplo: 15 },
        HP: { label: 'Potencia del motor', unit: 'HP', ejemplo: 10 }
    };

    const nf = (n) => {
        if (!isFinite(n)) return '—';
        const abs = Math.abs(n);
        const dec = abs >= 1000 ? 0 : abs >= 100 ? 1 : 2;
        return n.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: dec });
    };

    const radio = (name) => form.querySelector(`input[name="${name}"]:checked`).value;

    function getTension() {
        if (el.tension.value === 'otra') return parseFloat(el.tensionOtra.value);
        return parseFloat(el.tension.value);
    }

    function tensionTexto(v) {
        return v >= 1000 ? `${nf(v / 1000)} kV` : `${nf(v)} V`;
    }

    function setError(msg) {
        el.valorError.textContent = msg || '';
        el.valor.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }

    function clear() {
        Object.values(el.out).forEach(o => { o.textContent = '—'; });
        el.mainValue.textContent = '—';
        el.explain.textContent = '';
        el.formula.textContent = '';
    }

    function calcular() {
        const sis = SISTEMAS[radio('sistema')];
        const dato = radio('dato');
        const V = getTension();
        const x = parseFloat(el.valor.value);
        const fp = Math.min(1, Math.max(0.1, parseFloat(el.fp.value) || 0.9));
        const eta = Math.min(100, Math.max(1, parseFloat(el.eficiencia.value) || 90)) / 100;

        if (!(V > 0)) {
            clear();
            setError('Escribe una tensión mayor que cero.');
            return;
        }
        if (!(x > 0)) {
            clear();
            setError(`Escribe ${DATOS[dato].label.toLowerCase()} mayor que cero.`);
            return;
        }
        setError('');

        const kV = sis.k * V / 1000; // kVA por ampere
        let I, P, S;

        switch (dato) {
            case 'A':
                I = x; S = kV * I; P = S * fp; break;
            case 'kW':
                P = x; S = P / fp; I = S / kV; break;
            case 'kVA':
                S = x; P = S * fp; I = S / kV; break;
            case 'HP':
                P = x * HP_KW / eta; S = P / fp; I = S / kV; break;
        }
        const Q = Math.sqrt(Math.max(0, S * S - P * P));
        const HP = P * eta / HP_KW;

        // Resultados
        el.out.A.textContent = nf(I);
        el.out.kW.textContent = nf(P);
        el.out.kVA.textContent = nf(S);
        el.out.kVAR.textContent = nf(Q);
        el.out.HP.textContent = nf(HP);
        document.querySelectorAll('.result-list div').forEach(d => d.classList.remove('is-input'));
        const inputRow = { A: el.out.A, kW: el.out.kW, kVA: el.out.kVA, HP: el.out.HP }[dato];
        inputRow.closest('div').classList.add('is-input');

        // Resultado principal: corriente si se conoce la potencia; potencia si se conoce la corriente
        if (dato === 'A') {
            el.mainLabel.textContent = 'Potencia activa';
            el.mainValue.textContent = nf(P);
            el.mainUnit.textContent = 'kW';
        } else {
            el.mainLabel.textContent = 'Corriente';
            el.mainValue.textContent = nf(I);
            el.mainUnit.textContent = 'A';
        }

        // Explicación en palabras
        const vt = tensionTexto(V);
        const fpt = nf(fp);
        let txt;
        if (dato === 'A') {
            txt = `Una carga ${sis.nombre} de ${nf(I)} A a ${vt} consume aproximadamente ${nf(P)} kW (${nf(S)} kVA) con un factor de potencia de ${fpt}.`;
        } else if (dato === 'HP') {
            txt = `Un motor de ${nf(x)} HP con eficiencia de ${nf(eta * 100)} % y factor de potencia de ${fpt}, conectado en ${vt} ${sis.nombre}, toma aproximadamente ${nf(I)} A de la red.`;
        } else {
            txt = `Una carga ${sis.nombre} de ${nf(x)} ${dato} a ${vt} toma aproximadamente ${nf(I)} A con un factor de potencia de ${fpt}.`;
        }
        el.explain.textContent = txt;

        // Fórmulas con los valores
        const raiz = sis.k === 1 ? '' : '√3 × ';
        const lines = [
            `S = ${raiz}V × I = ${raiz}${nf(V)} V × ${nf(I)} A = ${nf(S)} kVA`,
            `P = S × FP = ${nf(S)} × ${fpt} = ${nf(P)} kW`,
            `Q = √(S² − P²) = ${nf(Q)} kVAR`,
            dato === 'HP'
                ? `P = HP × 0.746 ÷ η = ${nf(x)} × 0.746 ÷ ${nf(eta)} = ${nf(P)} kW`
                : `HP = P × η ÷ 0.746 = ${nf(P)} × ${nf(eta)} ÷ 0.746 = ${nf(HP)} HP`
        ];
        el.formula.innerHTML = lines.map(l => l.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))).join('<br>');
    }

    // Al cambiar de sistema, sugerir la tensión típica si se usa una de la lista
    form.querySelectorAll('input[name="sistema"]').forEach(r => r.addEventListener('change', () => {
        const key = radio('sistema');
        el.sistemaHint.textContent = SISTEMAS[key].hint;
        const v = el.tension.value;
        if (key === 'mono' && v !== '127' && v !== 'otra') el.tension.value = '127';
        if (key !== 'mono' && v === '127') el.tension.value = SISTEMAS[key].tensionTipica;
        calcular();
    }));

    // Al cambiar el dato conocido, actualizar etiqueta, unidad y un valor de ejemplo
    form.querySelectorAll('input[name="dato"]').forEach(r => r.addEventListener('change', () => {
        const d = DATOS[radio('dato')];
        el.valorLabel.textContent = d.label;
        el.valorUnit.textContent = d.unit;
        el.valor.value = d.ejemplo;
        calcular();
    }));

    el.tension.addEventListener('change', () => {
        const otra = el.tension.value === 'otra';
        el.tensionOtraField.hidden = !otra;
        if (otra) el.tensionOtra.focus();
        calcular();
    });

    form.addEventListener('input', calcular);
    form.addEventListener('submit', (e) => { e.preventDefault(); calcular(); });

    calcular();
})();
