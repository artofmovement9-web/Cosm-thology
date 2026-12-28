/* Concern / solution pages — language extras + Before & After center carousel */
document.addEventListener('DOMContentLoaded', () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const enTitle = document.body.getAttribute('data-title-en') || document.title;
    const frTitle = document.body.getAttribute('data-title-fr') || '';

    // Per-page <title> and concern-specific WhatsApp message (runs after main.js)
    const syncLanguageExtras = () => {
        const lang = document.documentElement.lang || 'en';
        document.title = (lang === 'fr' && frTitle) ? frTitle : enTitle;
        document.documentElement.lang = lang;

        const h1 = document.querySelector('main h1');
        const topic = h1 ? h1.textContent.trim().toLowerCase() : '';
        const waIntro = lang === 'fr'
            ? 'Bonjour, je souhaite une consultation pour : '
            : "Hello, I'd like a consultation for: ";
        const href = topic
            ? `https://wa.me/35677418079?text=${encodeURIComponent(waIntro + topic)}`
            : 'https://wa.me/35677418079';
        document.querySelectorAll('[data-wa-concern]').forEach(a => {
            a.href = href;
        });

        document.querySelectorAll('img[data-alt-fr]').forEach(img => {
            const altFr = img.getAttribute('data-alt-fr');
            if (!img.hasAttribute('data-alt-en')) {
                img.setAttribute('data-alt-en', img.getAttribute('alt') || '');
            }
            img.setAttribute('alt', lang === 'fr' && altFr ? altFr : img.getAttribute('data-alt-en'));
        });

        const labels = lang === 'fr'
            ? { track: 'Résultats avant et après', prev: 'Résultats précédents', next: 'Résultats suivants' }
            : { track: 'Before and after results', prev: 'Previous images', next: 'Next images' };
        const trackEl = document.getElementById('results-track');
        const prevEl = document.getElementById('results-prev');
        const nextEl = document.getElementById('results-next');
        if (trackEl) trackEl.setAttribute('aria-label', labels.track);
        if (prevEl) prevEl.setAttribute('aria-label', labels.prev);
        if (nextEl) nextEl.setAttribute('aria-label', labels.next);
    };

    syncLanguageExtras();
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => setTimeout(syncLanguageExtras, 0));
    });

    // Before & After carousel
    const track = document.getElementById('results-track');
    const prev = document.getElementById('results-prev');
    const next = document.getElementById('results-next');
    if (!track || !prev || !next) return;

    const items = Array.from(track.querySelectorAll('.concern-plate'));
    const progress = document.getElementById('resultsProgress');
    const count = document.getElementById('resultsCount');
    if (!items.length) return;

    const pad = (n) => String(n).padStart(2, '0');
    let activeIndex = 0;

    const centerOf = (el) => {
        const r = el.getBoundingClientRect();
        return r.left + r.width / 2;
    };

    const trackCenter = () => {
        const r = track.getBoundingClientRect();
        return r.left + r.width / 2;
    };

    const nearestIndex = () => {
        const c = trackCenter();
        let best = 0;
        let bestDist = Infinity;
        items.forEach((el, i) => {
            const d = Math.abs(centerOf(el) - c);
            if (d < bestDist) {
                bestDist = d;
                best = i;
            }
        });
        return best;
    };

    const applyState = () => {
        items.forEach((el, i) => {
            const active = i === activeIndex;
            el.classList.toggle('is-active', active);
            el.setAttribute('aria-current', active ? 'true' : 'false');
        });
    };

    const update = () => {
        const best = nearestIndex();
        if (best !== activeIndex) {
            activeIndex = best;
            applyState();
        }
        if (count) {
            count.textContent = `${pad(activeIndex + 1)} / ${pad(items.length)}`;
        }
        if (progress) {
            const max = track.scrollWidth - track.clientWidth;
            const ratio = max > 1 ? Math.min(1, Math.max(0, track.scrollLeft / max)) : 1;
            const minScale = 1 / items.length;
            progress.style.transform = `scaleX(${minScale + ratio * (1 - minScale)})`;
        }
        prev.disabled = activeIndex === 0;
        next.disabled = activeIndex === items.length - 1;
    };

    const scrollToIndex = (i) => {
        const clamped = Math.max(0, Math.min(items.length - 1, i));
        const delta = centerOf(items[clamped]) - trackCenter();
        track.scrollTo({
            left: track.scrollLeft + delta,
            behavior: reduceMotion.matches ? 'auto' : 'smooth'
        });
    };

    prev.addEventListener('click', () => scrollToIndex(activeIndex - 1));
    next.addEventListener('click', () => scrollToIndex(activeIndex + 1));

    items.forEach((el, i) => {
        el.addEventListener('click', () => {
            if (i !== activeIndex) scrollToIndex(i);
        });
    });

    track.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowLeft') {
            e.preventDefault();
            scrollToIndex(activeIndex - 1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            scrollToIndex(activeIndex + 1);
        }
    });

    let ticking = false;
    track.addEventListener('scroll', () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            update();
        });
    }, { passive: true });

    window.addEventListener('resize', update);
    window.addEventListener('load', update);

    applyState();
    update();
});
