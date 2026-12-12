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
 *  8. Galería de proyectos en movimiento
 *  9. Visor de fotos en grande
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
    window.matchMedia('(min-width: 1181px)').addEventListener?.('change', (e) => {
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

// ===== 8. GALERÍA DE PROYECTOS EN MOVIMIENTO =====
// Para agregar fotos basta con añadir otro <figure class="gallery-item"> en index.html.
function initGallery() {
    const gallery = document.getElementById('gallery');
    const toggle = document.getElementById('galleryToggle');
    if (!gallery) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduce.matches) {
        // Sin movimiento automático: filas que se deslizan manualmente
        gallery.classList.add('is-static');
        if (toggle) toggle.hidden = true;
        return;
    }

    const SPEED = 40; // píxeles por segundo

    gallery.querySelectorAll('.gallery-track').forEach(track => {
        // Duplicar las fotos para un giro continuo; las copias se ocultan a lectores de pantalla
        Array.from(track.children).forEach(item => {
            const clone = item.cloneNode(true);
            clone.setAttribute('aria-hidden', 'true');
            clone.querySelectorAll('img').forEach(img => { img.loading = 'lazy'; });
            track.appendChild(clone);
        });
        const setDuration = () => {
            const half = track.scrollWidth / 2;
            track.style.setProperty('--gallery-dur', Math.max(20, half / SPEED) + 's');
        };
        setDuration();
        window.addEventListener('resize', setDuration, { passive: true });
    });

    toggle?.addEventListener('click', () => {
        const paused = gallery.classList.toggle('is-paused');
        toggle.setAttribute('aria-pressed', paused ? 'true' : 'false');
        toggle.querySelector('span').textContent = paused ? 'Reanudar' : 'Pausar';
    });
}

// ===== 9. VISOR DE FOTOS EN GRANDE =====
function initLightbox() {
    const gallery = document.getElementById('gallery');
    const dlg = document.getElementById('lightbox');
    if (!gallery || !dlg || typeof dlg.showModal !== 'function') return;

    const img = document.getElementById('lightboxImg');
    const caption = document.getElementById('lightboxCaption');
    const count = document.getElementById('lightboxCount');

    // Fotos originales (sin las copias que hacen girar la galería)
    const items = Array.from(gallery.querySelectorAll('.gallery-item:not([aria-hidden])')).map(fig => {
        const pic = fig.querySelector('img');
        const large = pic.getAttribute('srcset')?.split(',').pop().trim().split(' ')[0] || pic.src;
        return { src: large, text: fig.querySelector('figcaption').textContent.trim() };
    });
    let index = 0;
    let opener = null;

    function show(i) {
        index = (i + items.length) % items.length;
        img.src = items[index].src;
        img.alt = items[index].text;
        caption.textContent = items[index].text;
        count.textContent = `${index + 1} / ${items.length}`;
    }

    gallery.addEventListener('click', (e) => {
        const btn = e.target.closest('.gallery-open');
        if (!btn) return;
        const text = btn.closest('.gallery-item').querySelector('figcaption').textContent.trim();
        opener = btn;
        show(Math.max(0, items.findIndex(it => it.text === text)));
        openDialog(dlg);
        gallery.classList.add('is-viewing');
    });

    document.getElementById('lightboxPrev').addEventListener('click', () => show(index - 1));
    document.getElementById('lightboxNext').addEventListener('click', () => show(index + 1));

    dlg.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
        if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
    });

    wireDialog(dlg, null);
    dlg.addEventListener('close', () => {
        gallery.classList.remove('is-viewing');
        opener?.focus({ preventScroll: true });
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
    initLightbox();
    if (typeof initNormateca === 'function') initNormateca();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
