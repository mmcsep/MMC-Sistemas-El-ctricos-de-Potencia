/**
 * MMC SISTEMAS ELÉCTRICOS DE POTENCIA
 * Comportamiento del sitio (la Normateca vive en normateca.js).
 *
 *  1. Tema claro / oscuro
 *  2. Encabezado compacto al desplazarse
 *  3. Menú móvil
 *  4. Sección activa en el menú
 *  5. Formulario de cotización (WhatsApp)
 *  6. Procedimientos CFE (cerrados hasta "Ver procedimiento")
 *  7. Ventanas de detalle de servicios
 *  8. Galería de proyectos (desplazamiento manual)
 */

const CONFIG = {
    // Número en formato internacional: 52 (México) + 10 dígitos
    whatsappNumber: '525569067198',
    phoneDisplay: '55 6906 7198'
};

// ===== 1. TEMA CLARO / OSCURO =====
// El tema inicial lo aplica un script en <head> para evitar parpadeo.
function initTheme() {
    const root = document.documentElement;
    const btn = document.getElementById('themeToggle');
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const stored = () => {
        try { return localStorage.getItem('mmc-tema'); } catch (e) { return null; }
    };

    function apply(theme, save) {
        if (theme) {
            root.setAttribute('data-theme', theme);
        } else {
            root.removeAttribute('data-theme');
        }
        const active = theme || (media.matches ? 'dark' : 'light');
        root.setAttribute('data-theme-active', active);
        if (btn) {
            btn.setAttribute('aria-label', active === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
        }
        if (save) {
            try { localStorage.setItem('mmc-tema', theme); } catch (e) { /* sin almacenamiento */ }
        }
    }

    apply(stored(), false);

    btn?.addEventListener('click', () => {
        const next = root.getAttribute('data-theme-active') === 'dark' ? 'light' : 'dark';
        apply(next, true);
    });

    // Si la persona no eligió tema, seguir los cambios del dispositivo
    media.addEventListener?.('change', () => {
        if (!stored()) apply(null, false);
    });
}

// ===== 2. ENCABEZADO COMPACTO =====
function initHeader() {
    const header = document.getElementById('header');
    if (!header) return;
    let ticking = false;

    const update = () => {
        header.classList.toggle('is-scrolled', window.scrollY > 40);
        ticking = false;
    };

    window.addEventListener('scroll', () => {
        if (!ticking) {
            requestAnimationFrame(update);
            ticking = true;
        }
    }, { passive: true });

    update();
}

// ===== 3. MENÚ MÓVIL =====
function initMobileMenu() {
    const toggle = document.getElementById('menuToggle');
    const nav = document.getElementById('navLinks');
    if (!toggle || !nav) return;

    function setOpen(open) {
        nav.classList.toggle('active', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', open ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');
        document.body.classList.toggle('no-scroll', open);
    }

    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('active')));

    nav.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => setOpen(false));
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && nav.classList.contains('active')) {
            setOpen(false);
            toggle.focus();
        }
    });

    // Al pasar a pantalla ancha, cerrar el menú
    window.matchMedia('(min-width: 1281px)').addEventListener?.('change', (e) => {
        if (e.matches) setOpen(false);
    });
}

// ===== 4. SECCIÓN ACTIVA EN EL MENÚ =====
function initScrollSpy() {
    if (!('IntersectionObserver' in window)) return;
    const links = Array.from(document.querySelectorAll('.nav-link[href^="#"]'));
    const map = new Map();

    links.forEach(link => {
        const target = document.querySelector(link.getAttribute('href'));
        if (!target) return;
        // "Contacto" apunta a un bloque dentro de la sección de cotización
        const section = target.closest('section') || target;
        map.set(section, link);
    });

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            links.forEach(l => l.removeAttribute('aria-current'));
            map.get(entry.target)?.setAttribute('aria-current', 'true');
        });
    }, { rootMargin: '-45% 0px -50% 0px' });

    // Secciones sin enlace (portada, mantenimiento…) limpian la marca al pasar por ellas
    document.querySelectorAll('main section, body > section').forEach(sec => {
        if (!map.has(sec)) map.set(sec, null);
    });

    map.forEach((_, section) => observer.observe(section));
}

// ===== 5. FORMULARIO DE COTIZACIÓN =====
function initQuoteForm() {
    const form = document.getElementById('quoteForm');
    const status = document.getElementById('formStatus');
    if (!form) return;

    const servicios = {
        instalacion: 'Instalación Eléctrica',
        mantenimiento: 'Mantenimiento Preventivo/Correctivo/Predictivo',
        proyecto: 'Diseño de Proyecto',
        cfe: 'Gestoría y trámites ante CFE',
        pruebas: 'Pruebas Eléctricas',
        termografia: 'Termografía Infrarroja',
        otro: 'Otro'
    };

    function showStatus(type, text) {
        if (!status) return;
        status.className = 'form-status ' + (type === 'ok' ? 'is-ok' : 'is-error');
        status.textContent = text;
    }

    // Quitar la marca de error al corregir un campo
    form.addEventListener('input', (e) => {
        if (e.target.matches('.input')) e.target.removeAttribute('aria-invalid');
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        const required = Array.from(form.querySelectorAll('[required]'));
        const invalid = required.filter(el => !el.value.trim() || (el.type === 'email' && !el.checkValidity()));

        required.forEach(el => el.removeAttribute('aria-invalid'));
        if (invalid.length) {
            invalid.forEach(el => el.setAttribute('aria-invalid', 'true'));
            const names = invalid.map(el => form.querySelector(`label[for="${el.id}"]`)?.childNodes[0].textContent.trim() || el.name);
            showStatus('error', `Revisa estos campos: ${names.join(', ')}.`);
            invalid[0].focus();
            return;
        }

        const v = (id) => document.getElementById(id).value.trim();
        let msg = '*Solicitud de Cotización*\n\n';
        msg += `👤 *Nombre:* ${v('nombre')}\n`;
        if (v('empresa')) msg += `🏢 *Empresa:* ${v('empresa')}\n`;
        msg += `📧 *Email:* ${v('email')}\n`;
        msg += `📱 *Teléfono:* ${v('telefono')}\n`;
        msg += `⚡ *Servicio:* ${servicios[v('servicio')] || v('servicio')}\n\n`;
        msg += `📝 *Descripción:*\n${v('mensaje')}`;

        const url = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(msg)}`;
        window.open(url, '_blank', 'noopener');

        showStatus('ok', `Abrimos WhatsApp con tu solicitud lista para enviar. Si no se abrió, escríbenos al ${CONFIG.phoneDisplay}.`);
        form.reset();
    });
}

// ===== 6. PROCEDIMIENTOS CFE (cerrados hasta "Ver procedimiento") =====
function initProcTabs() {
    const tabs = Array.from(document.querySelectorAll('.proc-tab'));
    const area = document.getElementById('proc-area');
    const links = Array.from(document.querySelectorAll('.sum-link[data-tab]'));
    const closeBtn = document.getElementById('proc-close');
    if (!tabs.length || !area) return;

    let current = tabs[0];

    function updateLinks() {
        links.forEach(btn => {
            const open = !area.hidden && btn.dataset.tab === current.id;
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            btn.textContent = open ? 'Ocultar procedimiento' : 'Ver procedimiento';
        });
    }

    function select(tab, focus) {
        current = tab;
        tabs.forEach(t => {
            const on = t === tab;
            t.setAttribute('aria-selected', on ? 'true' : 'false');
            t.tabIndex = on ? 0 : -1;
            const panel = document.getElementById(t.getAttribute('aria-controls'));
            if (panel) panel.hidden = !on;
        });
        if (focus) tab.focus();
        updateLinks();
    }

    function openArea(tab) {
        area.hidden = false;
        select(tab, false);
        area.scrollIntoView({ block: 'start' });
    }

    function closeArea(returnTo) {
        area.hidden = true;
        updateLinks();
        if (returnTo) returnTo.focus({ preventScroll: true });
    }

    tabs.forEach((tab, i) => {
        tab.addEventListener('click', () => select(tab, false));
        tab.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
                select(next, true);
            }
        });
    });

    links.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = document.getElementById(btn.dataset.tab);
            if (!tab) return;
            if (!area.hidden && current === tab) {
                closeArea();
            } else {
                openArea(tab);
            }
        });
    });

    closeBtn?.addEventListener('click', () => {
        const link = links.find(l => l.dataset.tab === current.id);
        closeArea(link);
        document.querySelector('.cfe-summary')?.scrollIntoView({ block: 'start' });
    });

    // Estado inicial: procedimientos cerrados
    select(tabs[0], false);
    area.hidden = true;
    updateLinks();
}

// ===== 7. VENTANAS DE DETALLE DE SERVICIOS =====
// Comportamiento común de las ventanas <dialog> (también lo usa la Normateca)
function wireDialog(dlg, opener) {
    dlg.addEventListener('close', () => {
        document.body.classList.remove('no-scroll');
        opener?.focus({ preventScroll: true });
    });
    // Cerrar al hacer clic fuera del contenido
    dlg.addEventListener('click', (e) => {
        if (e.target === dlg) dlg.close();
    });
    // Botón cerrar y enlaces internos marcados con data-close
    dlg.addEventListener('click', (e) => {
        if (e.target.closest('[data-close]')) dlg.close();
    });
}

function openDialog(dlg) {
    if (typeof dlg.showModal !== 'function') return false;
    dlg.showModal();
    document.body.classList.add('no-scroll');
    return true;
}

function initServiceDialogs() {
    document.querySelectorAll('.svc-open[data-dialog]').forEach(btn => {
        const dlg = document.getElementById(btn.dataset.dialog);
        if (!dlg) return;
        wireDialog(dlg, btn);
        btn.addEventListener('click', () => openDialog(dlg));
    });
}

// ===== 8. GALERÍA DE PROYECTOS (una fila, desplazamiento manual) =====
// Para agregar fotos basta con añadir otro <figure class="gallery-item"> en index.html.
function initGallery() {
    const row = document.getElementById('galleryRow');
    const prev = document.getElementById('galleryPrev');
    const next = document.getElementById('galleryNext');
    if (!row) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const step = () => {
        const item = row.querySelector('.gallery-item');
        const gap = parseFloat(getComputedStyle(row.querySelector('.gallery-track')).columnGap) || 16;
        return item ? item.offsetWidth + gap : row.clientWidth * 0.8;
    };

    function updateArrows() {
        const max = row.scrollWidth - row.clientWidth - 2;
        if (prev) prev.disabled = row.scrollLeft <= 2;
        if (next) next.disabled = row.scrollLeft >= max;
    }

    function go(dir) {
        row.scrollBy({ left: dir * step(), behavior: reduce.matches ? 'auto' : 'smooth' });
    }

    prev?.addEventListener('click', () => go(-1));
    next?.addEventListener('click', () => go(1));
    row.addEventListener('scroll', () => requestAnimationFrame(updateArrows), { passive: true });
    window.addEventListener('resize', updateArrows, { passive: true });
    updateArrows();

    // Arrastrar con el mouse (en pantallas táctiles se desliza con el dedo de forma nativa)
    let startX = 0, startLeft = 0, dragging = false;
    row.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        dragging = true;
        startX = e.clientX;
        startLeft = row.scrollLeft;
        row.setPointerCapture(e.pointerId);
    });
    row.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 3) row.classList.add('is-dragging');
        row.scrollLeft = startLeft - dx;
    });
    const end = (e) => {
        if (!dragging) return;
        dragging = false;
        row.classList.remove('is-dragging');
        if (row.hasPointerCapture?.(e.pointerId)) row.releasePointerCapture(e.pointerId);
        // ajustar a la foto más cercana
        const s = step();
        row.scrollTo({ left: Math.round(row.scrollLeft / s) * s, behavior: reduce.matches ? 'auto' : 'smooth' });
    };
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
}

// ===== MASCOTA: entra una sola vez cuando aparece en pantalla =====
function initMascots() {
    const items = document.querySelectorAll('.mascot');
    if (!items.length || !('IntersectionObserver' in window)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
            if (!e.isIntersecting) return;
            e.target.classList.remove('is-waiting');
            e.target.classList.add('is-in');
            io.unobserve(e.target);
        });
    }, { threshold: 0.35 });
    items.forEach((m) => {
        m.classList.add('is-waiting');
        io.observe(m);
        // Brinca al pasar el cursor o al tocarlo
        const body = m.querySelector('.mascot-body');
        if (!body) return;
        const jump = () => {
            if (!m.classList.contains('is-in') || m.classList.contains('is-jump')) return;
            m.classList.add('is-jump');
            body.addEventListener('animationend', () => m.classList.remove('is-jump'), { once: true });
        };
        body.addEventListener('pointerenter', jump);
        body.addEventListener('click', jump);
    });
}

// ===== INICIALIZACIÓN =====
function init() {
    initTheme();
    initHeader();
    initMobileMenu();
    initScrollSpy();
    initQuoteForm();
    initProcTabs();
    initServiceDialogs();
    initGallery();
    initMascots();
    if (typeof initNormateca === 'function') initNormateca();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
