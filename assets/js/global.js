/* ============================================================================
   CC Dental Design — global JS
   Single file for all 5 pages. Each behavior is selector-gated, so it no-ops
   on pages where its target elements don't exist.

   Layout-equivalent to the previous components.js + per-page JS pair.

   Order matters:
     1. DOM prep (button labels / link masks / badge arrows) — runs before
        the GSAP guard so CSS-only fallbacks survive a CDN miss.
     2. Floating nav: dynamic theme switching — pure DOM, no GSAP needed.
     3. GSAP-gated behaviors (return early if gsap or its plugins are missing):
        - .heading SplitText reveal (generic)
        - .scrub-fill grey→solid scrub fill
        - #countup stat count-up
        - .s-work__grid + .marquee + .s-rev__row marquees
        - .lserv bespoke heading + sticky stack recede (Leistungen)
        - .lwork__item workflow bullet stagger (Leistungen)
        - .udlbio__stats stagger (Über das Labor)
        - .abh-steps step + line reveal (Abholservice)
     4. Accordion (Digitale Zahntechnik) — non-GSAP DOM behavior.
   ============================================================================ */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- 1. DOM prep (runs even if GSAP CDN fails) ---------------------- */

  // Buttons: slide-up label mask
  Array.prototype.forEach.call(document.querySelectorAll('.btn'), function (btn) {
    if (btn.querySelector('.btn__label')) return; // idempotent
    Array.prototype.slice.call(btn.childNodes).forEach(function (n) {
      if (n.nodeType === 3 && n.nodeValue.trim()) {
        var txt  = n.nodeValue.trim();
        var wrap = document.createElement('span'); wrap.className = 'btn__label';
        var base = document.createElement('span'); base.className = 'btn__label-in btn__label-base'; base.textContent = txt;
        var dup  = document.createElement('span'); dup.className  = 'btn__label-in btn__label-dup';
        dup.setAttribute('aria-hidden', 'true'); dup.textContent = txt;
        wrap.appendChild(base); wrap.appendChild(dup);
        btn.replaceChild(wrap, n);
      }
    });
  });

  // Card badges: dual −45° arrows for masked diagonal swap
  Array.prototype.forEach.call(
    document.querySelectorAll('.scard__badge, .wcard__badge'),
    function (b) {
      if (b.querySelector('.badge-ic')) return; // idempotent
      var img = b.querySelector('img');
      if (!img) return;
      var ic  = document.createElement('span'); ic.className  = 'badge-ic';
      var out = document.createElement('span'); out.className = 'badge-arrow badge-arrow--out';
      var inn = document.createElement('span'); inn.className = 'badge-arrow badge-arrow--in';
      var dup = img.cloneNode(true); dup.setAttribute('aria-hidden', 'true');
      out.appendChild(img); inn.appendChild(dup);
      ic.appendChild(out); ic.appendChild(inn);
      b.appendChild(ic);
    }
  );

  // Nav + footer text links: slide-up reveal-mask DOM
  ['.nav__link', '.s-foot__col li', '.s-foot__legal span'].forEach(function (sel) {
    Array.prototype.forEach.call(document.querySelectorAll(sel), function (link) {
      if (link.querySelector('.lmask')) return; // idempotent
      // If host has an anchor child, target the anchor so href + click survive
      var inner = link.matches('a') ? null : link.querySelector('a');
      if (inner) link = inner;
      if (link.querySelector('.lmask')) return;
      var node = null, i;
      for (i = 0; i < link.childNodes.length; i++) {
        var c = link.childNodes[i];
        if (c.nodeType === 3 && c.nodeValue.trim()) { node = c; break; }
      }
      if (!node) return;
      var txt = node.nodeValue.trim();
      var m = document.createElement('span'); m.className = 'lmask';
      var a = document.createElement('span'); a.className = 'lmask__in lmask__base'; a.textContent = txt;
      var d = document.createElement('span'); d.className = 'lmask__in lmask__dup';
      d.setAttribute('aria-hidden', 'true'); d.textContent = txt;
      m.appendChild(a); m.appendChild(d);
      link.replaceChild(m, node);
    });
  });

  /* ---- 2. Floating nav: dynamic theme based on section under nav ------ */
  (function setupNavThemeSwitcher() {
    var nav = document.querySelector('.nav');
    var sections = document.querySelectorAll('[data-nav-theme]');
    if (!nav || !sections.length) return;
    var rootFontPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    var lineY = 1.5 * rootFontPx + (3.8125 * rootFontPx) / 2;
    var currentTheme = '';
    function apply(theme) {
      if (theme === currentTheme) return;
      currentTheme = theme;
      nav.classList.toggle('is-over-light', theme === 'light');
      nav.classList.toggle('is-over-dark',  theme === 'dark');
    }
    function update() {
      for (var i = 0; i < sections.length; i++) {
        var r = sections[i].getBoundingClientRect();
        if (r.top <= lineY && r.bottom > lineY) {
          apply(sections[i].getAttribute('data-nav-theme'));
          return;
        }
      }
      // Fallback: if no section straddles the line (e.g. above the first
      // section at scroll=0), apply the first section's theme.
      apply(sections[0].getAttribute('data-nav-theme'));
    }
    var raf = 0;
    function onScroll() {
      if (raf) return;
      raf = requestAnimationFrame(function () { update(); raf = 0; });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      rootFontPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      lineY = 1.5 * rootFontPx + (3.8125 * rootFontPx) / 2;
      update();
    });
    update();
  }());

  /* ---- 3. Floating nav: hide on scroll-down, reveal on scroll-up ------ */
  (function setupNavAutoHide() {
    var nav = document.querySelector('.nav');
    if (!nav) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    var REVEAL_THRESHOLD = 120;   // never hide while still near the top
    var DELTA_HIDE = 6;            // pixels of downward motion before hiding
    var DELTA_SHOW = 4;            // pixels of upward motion before revealing
    var lastY = window.scrollY || 0;
    var hidden = false;
    var raf = 0;

    function update() {
      var y = window.scrollY || 0;
      var dy = y - lastY;
      if (y <= REVEAL_THRESHOLD) {
        if (hidden) { nav.classList.remove('is-hidden'); hidden = false; }
      } else if (dy > DELTA_HIDE && !hidden) {
        nav.classList.add('is-hidden'); hidden = true;
      } else if (dy < -DELTA_SHOW && hidden) {
        nav.classList.remove('is-hidden'); hidden = false;
      }
      lastY = y;
    }
    window.addEventListener('scroll', function () {
      if (raf) return;
      raf = requestAnimationFrame(function () { update(); raf = 0; });
    }, { passive: true });
  }());

  /* ---- 4. Accordion (Digitale Zahntechnik) — non-GSAP ----------------- */
  (function () {
    var items = document.querySelectorAll('[data-acc-item]');
    if (!items.length) return;
    items.forEach(function (item) {
      item.addEventListener('click', function (e) {
        if (e.target.closest('.dzacc__panel')) return;
        var wasOpen = item.classList.contains('is-open');
        items.forEach(function (it) { it.classList.remove('is-open'); });
        if (!wasOpen) item.classList.add('is-open');
        if (window.ScrollTrigger) {
          setTimeout(function () { window.ScrollTrigger.refresh(); }, 600);
        }
      });
    });
  }());

  /* ---- Mobile hamburger menu — inject button + toggle ---------------- */
  (function setupHamburger() {
    var navs = document.querySelectorAll('.nav');
    if (!navs.length) return;

    navs.forEach(function (nav) {
      if (nav.querySelector('.nav__burger')) return;

      var burger = document.createElement('button');
      burger.type = 'button';
      burger.className = 'nav__burger';
      burger.setAttribute('aria-label', 'Menu öffnen');
      burger.setAttribute('aria-expanded', 'false');
      burger.innerHTML =
        '<span class="nav__burger-line"></span>' +
        '<span class="nav__burger-line"></span>' +
        '<span class="nav__burger-line"></span>';

      var cta = nav.querySelector('.nav__cta');
      if (cta) {
        var next = cta.nextSibling;
        nav.insertBefore(burger, next);
      } else {
        nav.appendChild(burger);
      }
      nav.classList.add('has-burger');

      function close() {
        nav.classList.remove('is-open');
        burger.setAttribute('aria-expanded', 'false');
        burger.setAttribute('aria-label', 'Menu öffnen');
        document.body.classList.remove('nav-open');
      }
      function open() {
        nav.classList.add('is-open');
        burger.setAttribute('aria-expanded', 'true');
        burger.setAttribute('aria-label', 'Menu schließen');
        document.body.classList.add('nav-open');
      }

      burger.addEventListener('click', function () {
        nav.classList.contains('is-open') ? close() : open();
      });

      nav.querySelectorAll('.nav__links .nav__link').forEach(function (link) {
        link.addEventListener('click', close);
      });

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('is-open')) close();
      });

      window.addEventListener('resize', function () {
        if (window.innerWidth >= 992 && nav.classList.contains('is-open')) close();
      });
    });
  }());

  /* ---- Static fallback for abh-steps if GSAP is missing --------------- */
  if (!window.gsap) {
    document.querySelectorAll('.abh-steps__line').forEach(function (l) { l.classList.add('is-drawn'); });
    return;
  }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  /* ---- 3a. .heading SplitText reveal (generic) ------------------------ */
  if (!reduce && window.SplitText) {
    gsap.utils.toArray('.heading').forEach(function (heading) {
      SplitText.create(heading, {
        type: 'words,lines',
        autoSplit: true,
        linesClass: 'split-line',
        onSplit: function (self) {
          self.lines.forEach(function (line) {
            gsap.set(line, { display: 'block', overflow: 'hidden', paddingBottom: '0.08em' });
          });
          return gsap.from(self.words, {
            yPercent: 110,
            duration: 0.8,
            stagger: 0.1,
            ease: 'expo.out',
            scrollTrigger: { trigger: heading, start: 'top 85%', once: true }
          });
        }
      });
    });
  }

  /* ---- 3b. .scrub-fill — grey→solid scrub ----------------------------- */
  gsap.utils.toArray('.scrub-fill').forEach(function (scrub) {
    if (reduce || !window.SplitText) {
      scrub.style.color = 'rgb(41,45,53)';
      var dd = scrub.querySelector('.dim'); if (dd) dd.style.color = 'rgb(41,45,53)';
      return;
    }
    SplitText.create(scrub, {
      type: 'words',
      autoSplit: true,
      onSplit: function (self) {
        gsap.set(self.words, { color: 'rgba(41,45,53,0.22)' });
        return gsap.to(self.words, {
          color: 'rgb(41,45,53)',
          ease: 'none',
          stagger: 0.4,
          scrollTrigger: { trigger: scrub, start: 'top 80%', end: 'bottom 58%', scrub: 0.6 }
        });
      }
    });
  });

  /* ---- 3c. #countup count-up ------------------------------------------ */
  gsap.utils.toArray('#countup .statcard__num').forEach(function (el) {
    var target = parseFloat(el.getAttribute('data-count')) || 0;
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduce) { el.textContent = target + suffix; return; }
    var obj = { v: 0 };
    gsap.to(obj, {
      v: target,
      duration: 1.6,
      ease: 'power2.out',
      scrollTrigger: { trigger: '#countup', start: 'top 80%', once: true },
      onUpdate: function () { el.textContent = Math.round(obj.v) + suffix; },
      onComplete: function () { el.textContent = target + suffix; }
    });
  });

  /* ---- 3d. .s-work__grid → seamless infinite marquee ------------------ */
  (function () {
    var grid = document.querySelector('.s-work__grid');
    if (!grid || !grid.children.length) return;
    if (reduce) { grid.classList.add('is-static'); return; }
    var cells = Array.prototype.slice.call(grid.children);
    var track = document.createElement('div'); track.className = 's-work__track';
    cells.forEach(function (c) { track.appendChild(c); });
    cells.forEach(function (c) {
      var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); track.appendChild(k);
    });
    grid.appendChild(track);
    var loop = gsap.to(track, {
      xPercent: -50, duration: cells.length * 9, ease: 'none', repeat: -1
    });
    grid.addEventListener('pointerenter', function () {
      gsap.to(loop, { timeScale: 0.25, duration: 0.5, overwrite: true });
    });
    grid.addEventListener('pointerleave', function () {
      gsap.to(loop, { timeScale: 1, duration: 0.5, overwrite: true });
    });
  }());

  /* ---- 3e. .marquee → generic seamless infinite marquee --------------- */
  (function () {
    gsap.utils.toArray('.marquee').forEach(function (mq) {
      if (!mq.children.length) return;
      if (reduce) { mq.classList.add('is-static'); return; }
      var kids = Array.prototype.slice.call(mq.children);
      var track = document.createElement('div'); track.className = 'marquee__track';
      kids.forEach(function (c) { track.appendChild(c); });
      kids.forEach(function (c) {
        var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); track.appendChild(k);
      });
      mq.appendChild(track);
      var speed   = parseFloat(mq.dataset.speed) || 7;
      var reverse = mq.hasAttribute('data-reverse');
      gsap.set(track, { xPercent: reverse ? -50 : 0 });
      var loop = gsap.to(track, {
        xPercent: reverse ? 0 : -50,
        duration: kids.length * speed, ease: 'none', repeat: -1
      });
      mq.addEventListener('pointerenter', function () {
        gsap.to(loop, { timeScale: 0.25, duration: 0.5, overwrite: true });
      });
      mq.addEventListener('pointerleave', function () {
        gsap.to(loop, { timeScale: 1, duration: 0.5, overwrite: true });
      });
    });
  }());

  /* ---- 3f. .s-rev__row → velocity-marquee ----------------------------- */
  (function () {
    if (!window.ScrollTrigger) return;
    gsap.utils.toArray('.s-rev__row').forEach(function (row, i) {
      if (!row.children.length) return;
      if (reduce) { row.classList.add('is-static'); return; }
      var kids = Array.prototype.slice.call(row.children);
      var track = document.createElement('div'); track.className = 's-rev__track';
      kids.forEach(function (c) { track.appendChild(c); });
      kids.forEach(function (c) {
        var k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); track.appendChild(k);
      });
      row.appendChild(track);
      var reverse = (i % 2 === 1);
      gsap.set(track, { xPercent: reverse ? -50 : 0 });
      var loop = gsap.to(track, {
        xPercent: reverse ? 0 : -50,
        duration: kids.length * 7, ease: 'none', repeat: -1
      });
      var idle;
      ScrollTrigger.create({
        trigger: row, start: 'top bottom', end: 'bottom top',
        onUpdate: function (self) {
          var v = self.getVelocity();
          if (!v) return;
          var nd = v < 0 ? -1 : 1;
          var boost = gsap.utils.clamp(1, 2.6, 1 + Math.abs(v) / 1800);
          gsap.to(loop, { timeScale: nd * boost, duration: 0.4, ease: 'power3', overwrite: true });
          clearTimeout(idle);
          idle = setTimeout(function () {
            gsap.to(loop, { timeScale: 1, duration: 0.6, ease: 'power3', overwrite: true });
          }, 260);
        }
      });
    });
  }());

  /* ---- 3g. Leistungen — .lserv heading + sticky stack ----------------- */
  if (!reduce) (function () {
    var h = document.querySelector('.lserv__title');
    if (h && window.SplitText) {
      SplitText.create(h, {
        type: 'words,lines',
        autoSplit: false,
        linesClass: 'split-line',
        onSplit: function (self) {
          self.lines.forEach(function (line) {
            gsap.set(line, { display: 'block', overflow: 'hidden', paddingBottom: '0.08em' });
          });
          return gsap.from(self.words, {
            yPercent: 110,
            duration: 0.8,
            stagger: 0.1,
            ease: 'expo.out',
            scrollTrigger: { trigger: '.lserv', start: 'top 75%', once: true }
          });
        }
      });
    }
    var cards = gsap.utils.toArray('.lcard');
    if (cards.length >= 2) {
      var rootFs = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      var endPx  = Math.round(rootFs * 17);
      cards.forEach(function (card, i) {
        if (i === cards.length - 1) return;
        var next = cards[i + 1];
        gsap.to(card, {
          filter: 'blur(6px)', scale: 0.94, ease: 'none',
          scrollTrigger: { trigger: next, start: 'top bottom', end: 'top ' + endPx + 'px', scrub: 0.4 }
        });
      });
      var lastCard = cards[cards.length - 1];
      gsap.to('.lserv__title', {
        y: '-110%', ease: 'none',
        scrollTrigger: { trigger: lastCard, start: 'top bottom', end: 'top ' + endPx + 'px', scrub: 0.4 }
      });
    }
  }());

  /* ---- 3h. Leistungen — workflow bullet stagger ----------------------- */
  if (!reduce) (function () {
    var items = gsap.utils.toArray('.lwork__item');
    if (!items.length) return;
    gsap.set(items, { opacity: 0, x: -24, y: 12 });
    gsap.to(items, {
      opacity: 1, x: 0, y: 0, duration: 0.7, stagger: 0.12, ease: 'expo.out',
      scrollTrigger: { trigger: '.lwork__list', start: 'top 80%', once: true }
    });
  }());

  /* ---- 3i. Über das Labor — Dr. Keller stat row stagger --------------- */
  if (!reduce) (function () {
    var stats = gsap.utils.toArray('.udlbio__stat');
    if (!stats.length) return;
    gsap.set(stats, { y: 16, opacity: 0 });
    ScrollTrigger.create({
      trigger: '.udlbio__stats', start: 'top 80%', once: true,
      onEnter: function () {
        gsap.to(stats, { y: 0, opacity: 1, duration: 0.7, stagger: 0.1, ease: 'power3.out' });
      }
    });
  }());

  /* ---- 3j. Abholservice — step + line reveal -------------------------- */
  (function () {
    var steps = gsap.utils.toArray('.abh-step');
    var line  = document.querySelector('.abh-steps__line');
    if (!steps.length) return;
    if (reduce) {
      if (line) line.classList.add('is-drawn');
      return;
    }
    gsap.set(steps, { y: 24, opacity: 0 });
    ScrollTrigger.create({
      trigger: '.abh-steps__row', start: 'top 78%', once: true,
      onEnter: function () {
        gsap.to(steps, { y: 0, opacity: 1, duration: 0.65, stagger: 0.18, ease: 'power3.out' });
        if (line) gsap.delayedCall(0.45, function () { line.classList.add('is-drawn'); });
      }
    });
  }());

  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
