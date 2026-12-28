/* =========================================================
   Mona Fazaa — Site motion (calm spring set on real pages)
   01 Button press · 02 EN/FR tab indicator · 03 Stats counter
   05 Magnetic main CTAs · 07 Hamburger morph · 09 Review direction
   (12 interruptibility is inherent in the velocity-preserving Spring)

   Vanilla JS, zero dependencies. Loads after main.js / concern.js
   and never replaces their language, menu, or carousel logic —
   it observes their DOM state and springs toward it.
   ========================================================= */
(() => {
    'use strict';

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

    const REDUCED = {
        get active() { return motionQuery.matches; }
    };

    const reducedListeners = [];
    const onReducedChange = (fn) => reducedListeners.push(fn);
    const handleMotionChange = () => reducedListeners.forEach(fn => fn(REDUCED.active));
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', handleMotionChange);
    else if (motionQuery.addListener) motionQuery.addListener(handleMotionChange);

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

    /**
     * Semi-implicit Euler spring integrated with fixed 1/240s substeps.
     * setTarget() NEVER resets velocity -> interrupting mid-flight is seamless.
     */
    class Spring {
        constructor(initial = 0, { stiffness = 320, damping = 28, mass = 1, precision = 0.05 } = {}) {
            this.value = initial;
            this.target = initial;
            this.velocity = 0;
            this.stiffness = stiffness;
            this.damping = damping;
            this.mass = mass;
            this.precision = precision;
            this.raf = null;
            this.lastTime = 0;
            this.onUpdate = null;
            this.onRest = null;
            this._tick = this._tick.bind(this);
        }

        setTarget(target, opts = {}) {
            this.target = target;
            if (opts.stiffness !== undefined) this.stiffness = opts.stiffness;
            if (opts.damping !== undefined) this.damping = opts.damping;
            if (opts.precision !== undefined) this.precision = opts.precision;

            if (REDUCED.active) {
                this.snap(target);
                if (this.onRest) this.onRest();
                return this;
            }
            if (this.raf === null) {
                this.lastTime = performance.now();
                this.raf = requestAnimationFrame(this._tick);
            }
            return this;
        }

        snap(value) {
            this.stop();
            this.value = value;
            this.target = value;
            this.velocity = 0;
            if (this.onUpdate) this.onUpdate(this.value);
            return this;
        }

        stop() {
            if (this.raf !== null) cancelAnimationFrame(this.raf);
            this.raf = null;
        }

        get isRunning() {
            return this.raf !== null;
        }

        _tick(now) {
            this.raf = null;
            let elapsed = (now - this.lastTime) / 1000;
            this.lastTime = now;
            if (elapsed > 0.064) elapsed = 0.064;

            const h = 1 / 240;
            let steps = Math.ceil(elapsed / h);
            if (steps < 1) steps = 1;
            const dt = elapsed / steps;

            for (let i = 0; i < steps; i++) {
                const force = -this.stiffness * (this.value - this.target) - this.damping * this.velocity;
                this.velocity += (force / this.mass) * dt;
                this.value += this.velocity * dt;
            }

            if (Math.abs(this.value - this.target) < this.precision &&
                Math.abs(this.velocity) < this.precision * 8) {
                this.value = this.target;
                this.velocity = 0;
                if (this.onUpdate) this.onUpdate(this.value);
                if (this.onRest) this.onRest();
                return;
            }

            if (this.onUpdate) this.onUpdate(this.value);
            this.raf = requestAnimationFrame(this._tick);
        }
    }

    const ready = (fn) => {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', fn, { once: true });
        } else {
            fn();
        }
    };

    ready(() => {

        /* -----------------------------------------------------
           01 Button press + 05 Magnetic main CTAs
           One shared transform writer per button so press scale
           and magnetic translate never fight over inline style.
           ----------------------------------------------------- */
        (() => {
            const targets = Array.from(document.querySelectorAll('.btn, .press'));
            if (!targets.length) return;

            const states = [];
            const magneticStates = [];

            const render = (st) => {
                const sVal = st.s.value;
                const x = st.mx.value;
                const y = st.my.value;
                const moving = st.pressed || st.s.isRunning || st.mx.isRunning || st.my.isRunning ||
                    Math.abs(sVal - 1) > 0.0005 || Math.abs(x) > 0.03 || Math.abs(y) > 0.03;

                st.el.classList.toggle('sm-animating', moving);
                if (!moving) {
                    if (st.el.style.transform) st.el.style.transform = '';
                    return;
                }
                st.el.style.transform =
                    `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${sVal.toFixed(4)})`;
            };

            const setMagnetic = (st, tx, ty) => {
                tx = Math.abs(tx) < 0.04 ? 0 : clamp(tx, -5, 5);
                ty = Math.abs(ty) < 0.04 ? 0 : clamp(ty, -4, 4);
                if (tx !== st.tx) { st.tx = tx; st.mx.setTarget(tx); }
                if (ty !== st.ty) { st.ty = ty; st.my.setTarget(ty); }
            };

            const resetAllMagnetic = (instant = false) => {
                magneticStates.forEach(st => {
                    st.tx = 0;
                    st.ty = 0;
                    if (instant || REDUCED.active) {
                        st.mx.snap(0);
                        st.my.snap(0);
                    } else {
                        st.mx.setTarget(0);
                        st.my.setTarget(0);
                    }
                });
            };

            const releasePress = (st) => {
                if (!st.pressed) return;
                st.pressed = false;
                if (REDUCED.active) {
                    st.s.snap(1);
                    render(st);
                } else {
                    st.s.setTarget(1);
                }
            };

            targets.forEach(el => {
                const st = {
                    el,
                    s: new Spring(1, { stiffness: 520, damping: 24, precision: 0.001 }),
                    mx: new Spring(0, { stiffness: 230, damping: 18, precision: 0.05 }),
                    my: new Spring(0, { stiffness: 230, damping: 18, precision: 0.05 }),
                    pressed: false,
                    tx: 0,
                    ty: 0,
                    magnetic: el.classList.contains('btn-primary') &&
                        !el.classList.contains('press') &&
                        !el.closest('#mobileMenu')
                };
                st.s.onUpdate = () => render(st);
                st.mx.onUpdate = () => render(st);
                st.my.onUpdate = () => render(st);

                el.addEventListener('pointerdown', (e) => {
                    if (e.button !== 0 || REDUCED.active) return;
                    st.pressed = true;
                    st.s.setTarget(0.94);
                });
                el.addEventListener('pointerleave', () => {
                    releasePress(st);
                    if (st.magnetic) setMagnetic(st, 0, 0);
                });
                el.addEventListener('blur', () => releasePress(st));
                el.addEventListener('keydown', (e) => {
                    if (REDUCED.active || e.repeat) return;
                    const isButton = el.tagName === 'BUTTON';
                    if (e.key === 'Enter' || (isButton && e.key === ' ')) {
                        st.pressed = true;
                        st.s.setTarget(0.94);
                    }
                });
                el.addEventListener('keyup', () => releasePress(st));

                states.push(st);
                if (st.magnetic) magneticStates.push(st);
            });

            // Global release so releasing off-button never leaves a button stuck
            const releaseAllPresses = () => states.forEach(releasePress);
            window.addEventListener('pointerup', releaseAllPresses, { passive: true });
            window.addEventListener('pointercancel', releaseAllPresses, { passive: true });
            window.addEventListener('blur', () => {
                releaseAllPresses();
                resetAllMagnetic();
            });

            // Magnetic field: 14px halo around each primary CTA, max pull 5x4px,
            // and never engages while hovering a different button or link.
            const pointer = { x: 0, y: 0, seen: false, raf: 0, control: null };
            const updateMagnetic = () => {
                pointer.raf = 0;
                if (REDUCED.active || !finePointerQuery.matches || !pointer.seen) {
                    resetAllMagnetic();
                    return;
                }
                const vh = window.innerHeight || document.documentElement.clientHeight;
                const pad = 14;

                magneticStates.forEach(st => {
                    if (pointer.control && pointer.control !== st.el && !st.el.contains(pointer.control)) {
                        setMagnetic(st, 0, 0);
                        return;
                    }
                    const r = st.el.getBoundingClientRect();
                    if (!r.width || !r.height || r.bottom < -pad || r.top > vh + pad ||
                        getComputedStyle(st.el).visibility === 'hidden') {
                        setMagnetic(st, 0, 0);
                        return;
                    }
                    // Center without current translation (scale is symmetric around center)
                    const cx = r.left + r.width / 2 - st.mx.value;
                    const cy = r.top + r.height / 2 - st.my.value;
                    const hw = r.width / 2 + pad;
                    const hh = r.height / 2 + pad;
                    const dxp = pointer.x - cx;
                    const dyp = pointer.y - cy;

                    if (Math.abs(dxp) <= hw && Math.abs(dyp) <= hh) {
                        setMagnetic(st, dxp * 0.075, dyp * 0.12);
                    } else {
                        setMagnetic(st, 0, 0);
                    }
                });
            };

            const scheduleMagnetic = () => {
                if (pointer.raf === 0) pointer.raf = requestAnimationFrame(updateMagnetic);
            };

            if (magneticStates.length) {
                window.addEventListener('pointermove', (e) => {
                    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
                    pointer.x = e.clientX;
                    pointer.y = e.clientY;
                    pointer.seen = true;
                    pointer.control = (e.target && e.target.closest) ? e.target.closest('a, button') : null;
                    scheduleMagnetic();
                }, { passive: true });

                document.addEventListener('mouseleave', () => {
                    pointer.seen = false;
                    pointer.control = null;
                    resetAllMagnetic();
                });
                window.addEventListener('scroll', () => resetAllMagnetic(), { passive: true });
                const onFineChange = () => { if (!finePointerQuery.matches) resetAllMagnetic(true); };
                if (finePointerQuery.addEventListener) finePointerQuery.addEventListener('change', onFineChange);
            }

            onReducedChange((active) => {
                if (active) {
                    states.forEach(st => {
                        st.pressed = false;
                        st.s.snap(1);
                        render(st);
                    });
                    resetAllMagnetic(true);
                }
            });

            document.documentElement.classList.add('sm-press-motion');
        })();

        /* -----------------------------------------------------
           02 Tab indicator — gliding pill behind EN / FR buttons
           Follows .is-active set by main.js (works for clicks,
           saved-language restore, keyboard, and both menus).
           ----------------------------------------------------- */
        (() => {
            const btnSet = new Set(document.querySelectorAll('.lang-btn'));
            const groups = new Map();
            btnSet.forEach(btn => {
                const parent = btn.parentElement;
                if (!parent) return;
                if (!groups.has(parent)) groups.set(parent, []);
                groups.get(parent).push(btn);
            });

            groups.forEach((btns, group) => {
                if (btns.length < 2) return;

                group.classList.add('sm-lang-group');
                const pill = document.createElement('span');
                pill.className = 'sm-lang-pill';
                pill.setAttribute('aria-hidden', 'true');
                group.insertBefore(pill, group.firstChild);

                const sx = new Spring(0, { stiffness: 380, damping: 31, precision: 0.05 });
                const sw = new Spring(0, { stiffness: 380, damping: 31, precision: 0.05 });
                let yPos = 0;
                let parked = false;

                const render = () => {
                    pill.style.transform =
                        `translate3d(${sx.value.toFixed(2)}px, ${yPos.toFixed(2)}px, 0)`;
                    pill.style.width = `${Math.max(1, sw.value).toFixed(2)}px`;
                };
                sx.onUpdate = render;
                sw.onUpdate = render;

                const measureActive = () => {
                    const active = group.querySelector('.lang-btn.is-active') || btns[0];
                    return {
                        x: active.offsetLeft,
                        y: active.offsetTop,
                        w: active.offsetWidth,
                        h: active.offsetHeight
                    };
                };

                const sync = (animate) => {
                    const m = measureActive();
                    if (!m.w || !m.h) {
                        pill.style.opacity = '0';
                        parked = true;
                        return;
                    }
                    pill.style.opacity = '1';
                    pill.style.height = `${m.h}px`;
                    yPos = m.y;

                    if (!animate || parked || REDUCED.active) {
                        sx.snap(m.x);
                        sw.snap(m.w);
                        parked = false;
                        render();
                    } else {
                        parked = false;
                        sx.setTarget(m.x);
                        sw.setTarget(m.w);
                    }
                };

                sync(false);

                const mo = new MutationObserver(() => sync(true));
                btns.forEach(b => mo.observe(b, { attributes: true, attributeFilter: ['class'] }));

                let lastW = group.offsetWidth;
                let lastH = group.offsetHeight;
                if (typeof ResizeObserver !== 'undefined') {
                    const ro = new ResizeObserver(() => {
                        const w = group.offsetWidth;
                        const h = group.offsetHeight;
                        if (w !== lastW || h !== lastH) {
                            lastW = w;
                            lastH = h;
                            sync(false);
                        }
                    });
                    ro.observe(group);
                }

                const hamburger = document.getElementById('hamburger');
                if (hamburger && group.closest('#mobileMenu')) {
                    hamburger.addEventListener('click', () => {
                        requestAnimationFrame(() => sync(false));
                        setTimeout(() => sync(false), 80);
                    });
                }

                window.addEventListener('resize', () => sync(false), { passive: true });
                if (document.fonts && document.fonts.ready) {
                    document.fonts.ready.then(() => sync(false));
                }
                onReducedChange(() => sync(false));
            });
        })();

        /* -----------------------------------------------------
           03 Number counter — homepage stats count-up on scroll
           Ends on the exact authored strings (15+, 4.4, 3,000+, 100%).
           ----------------------------------------------------- */
        (() => {
            const figs = Array.from(document.querySelectorAll('.stat-figure'));
            if (!figs.length) return;

            const items = figs.map(el => {
                const original = el.textContent.trim();
                const m = original.match(/^([^\d]*)([\d.,]+)([^\d]*)$/);
                if (!m) return null;
                const rawNum = m[2];
                const decimals = rawNum.includes('.') ? rawNum.split('.')[1].length : 0;
                const target = parseFloat(rawNum.replace(/,/g, ''));
                if (Number.isNaN(target)) return null;

                const format = (v) => {
                    if (v <= 0.0001) return m[1] + (decimals ? (0).toFixed(decimals) : '0') + m[3];
                    if (Math.abs(v - target) < 0.001) return original;
                    const clamped = clamp(v, 0, target);
                    const body = decimals > 0
                        ? clamped.toFixed(decimals)
                        : Math.round(clamped).toLocaleString('en-US');
                    return m[1] + body + m[3];
                };

                // Keep screen-reader output fixed at the true stat while digits animate
                el.setAttribute('aria-label', original);

                const s = new Spring(0, { stiffness: 70, damping: 20, precision: 0.004 });
                s.onUpdate = (v) => { el.textContent = format(v); };
                s.onRest = () => { el.textContent = original; };

                return { el, original, target, s, done: false };
            }).filter(Boolean);

            const start = () => {
                items.forEach(it => {
                    if (it.done) return;
                    it.done = true;
                    if (REDUCED.active) {
                        it.el.textContent = it.original;
                        return;
                    }
                    it.s.snap(0);
                    it.s.setTarget(it.target);
                });
            };

            if (REDUCED.active) {
                items.forEach(it => { it.done = true; it.el.textContent = it.original; });
                onReducedChange(() => {});
                return;
            }

            const anchor = items[0].el.closest('dl') || items[0].el;
            if (typeof IntersectionObserver !== 'undefined') {
                const io = new IntersectionObserver((entries) => {
                    if (entries.some(e => e.isIntersecting)) {
                        io.disconnect();
                        start();
                    }
                }, { threshold: 0.35 });
                io.observe(anchor);
            } else {
                start();
            }

            onReducedChange((active) => {
                if (active) {
                    items.forEach(it => {
                        it.s.stop();
                        it.done = true;
                        it.el.textContent = it.original;
                    });
                }
            });
        })();

        /* -----------------------------------------------------
           07 Hamburger-to-X morph — spring-driven bars following
           .active toggled by main.js on every page.
           ----------------------------------------------------- */
        (() => {
            const hamburger = document.getElementById('hamburger');
            if (!hamburger) return;
            const bars = Array.from(hamburger.querySelectorAll('.bar'));
            if (bars.length < 3) return;

            const opts = { stiffness: 360, damping: 26, precision: 0.02 };
            const y0 = new Spring(0, opts);
            const r0 = new Spring(0, opts);
            const op = new Spring(1, { stiffness: 360, damping: 30, precision: 0.005 });
            const sc = new Spring(1, { stiffness: 360, damping: 30, precision: 0.005 });
            const y2 = new Spring(0, opts);
            const r2 = new Spring(0, opts);

            const render = () => {
                bars[0].style.transform = `translateY(${y0.value.toFixed(2)}px) rotate(${r0.value.toFixed(2)}deg)`;
                bars[1].style.opacity = String(clamp(op.value, 0, 1).toFixed(3));
                bars[1].style.transform = `scaleX(${clamp(sc.value, 0, 1).toFixed(3)})`;
                bars[2].style.transform = `translateY(${y2.value.toFixed(2)}px) rotate(${r2.value.toFixed(2)}deg)`;
            };
            [y0, r0, op, sc, y2, r2].forEach(s => { s.onUpdate = render; });

            hamburger.setAttribute('aria-controls', 'mobileMenu');

            const sync = (initial = false) => {
                const open = hamburger.classList.contains('active');
                hamburger.setAttribute('aria-expanded', String(open));
                const ty0 = open ? 6.5 : 0;
                const tr0 = open ? 45 : 0;
                const top = open ? 0 : 1;
                const tsc = open ? 0.4 : 1;
                const ty2 = open ? -6.5 : 0;
                const tr2 = open ? -45 : 0;

                if (initial) {
                    y0.snap(ty0); r0.snap(tr0); op.snap(top);
                    sc.snap(tsc); y2.snap(ty2); r2.snap(tr2);
                    render();
                } else {
                    y0.setTarget(ty0); r0.setTarget(tr0); op.setTarget(top);
                    sc.setTarget(tsc); y2.setTarget(ty2); r2.setTarget(tr2);
                }
            };

            sync(true);
            document.documentElement.classList.add('sm-burger-motion');

            const mo = new MutationObserver(() => sync(false));
            mo.observe(hamburger, { attributes: true, attributeFilter: ['class'] });
            onReducedChange(() => sync(false));
        })();

        /* -----------------------------------------------------
           09 Direction-aware review slides (homepage only)
           main.js still owns index, --dir, classes, aria-hidden,
           counter, dots, keyboard, and touch swipe.
           ----------------------------------------------------- */
        (() => {
            const box = document.getElementById('reviewCarousel');
            if (!box) return;
            const stage = box.querySelector('.review-stage');
            const slides = Array.from(box.querySelectorAll('.review-slide'));
            if (!stage || slides.length < 2) return;

            const DIST = 48;
            const list = slides.map(el => {
                const active = el.classList.contains('is-active');
                const st = {
                    el,
                    x: new Spring(0, { stiffness: 290, damping: 29, precision: 0.05 }),
                    o: new Spring(0, { stiffness: 290, damping: 32, precision: 0.004 }),
                    active,
                    hidden: !active
                };
                st.x.onUpdate = () => render(st);
                st.o.onUpdate = () => render(st);
                const checkRest = () => {
                    if (!st.active && !st.x.isRunning && !st.o.isRunning && st.o.value <= 0.004) {
                        st.hidden = true;
                        applyVis(st);
                    }
                };
                st.x.onRest = checkRest;
                st.o.onRest = checkRest;
                return st;
            });

            function applyVis(st) {
                if (st.hidden) {
                    st.el.style.visibility = 'hidden';
                    st.el.style.pointerEvents = 'none';
                } else {
                    st.el.style.visibility = 'visible';
                    st.el.style.pointerEvents = st.active ? 'auto' : 'none';
                }
            }

            function render(st) {
                st.el.style.opacity = clamp(st.o.value, 0, 1).toFixed(3);
                st.el.style.transform = `translate3d(${st.x.value.toFixed(2)}px, 0, 0)`;
            }

            // Park initial state cleanly BEFORE enabling motion overrides
            list.forEach(st => {
                st.x.snap(0);
                st.o.snap(st.active ? 1 : 0);
                st.hidden = !st.active;
                applyVis(st);
            });
            document.documentElement.classList.add('sm-review-motion');

            const sync = () => {
                const raw = parseFloat(box.style.getPropertyValue('--dir'));
                const dir = raw < 0 ? -1 : 1;

                list.forEach(st => {
                    const nowActive = st.el.classList.contains('is-active');
                    const wasHidden = st.hidden;
                    st.active = nowActive;

                    if (REDUCED.active) {
                        st.x.snap(0);
                        st.o.snap(nowActive ? 1 : 0);
                        st.hidden = !nowActive;
                        applyVis(st);
                        return;
                    }

                    if (nowActive) {
                        st.hidden = false;
                        applyVis(st);
                        if (wasHidden) {
                            // Snapping an opacity-0 parked slide is invisible (no visual jump),
                            // and guarantees entry comes from the true navigation direction.
                            st.x.snap(DIST * dir);
                            st.o.snap(0);
                        }
                        st.x.setTarget(0);
                        st.o.setTarget(1);
                    } else if (!wasHidden) {
                        st.hidden = false;
                        applyVis(st);
                        st.x.setTarget(-DIST * dir);
                        st.o.setTarget(0);
                    } else {
                        applyVis(st);
                    }
                });
            };

            let queued = false;
            const scheduleSync = () => {
                if (queued) return;
                queued = true;
                queueMicrotask(() => {
                    queued = false;
                    sync();
                });
            };

            // Observe only what main.js changes — never our own inline opacity/transform/visibility
            const moStyle = new MutationObserver(scheduleSync);
            moStyle.observe(box, { attributes: true, attributeFilter: ['style'] });
            const moClass = new MutationObserver(scheduleSync);
            moClass.observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });

            onReducedChange(scheduleSync);
        })();

    });

    // Test / debug hook (no UI)
    window.__siteMotion = { REDUCED, Spring };
})();
