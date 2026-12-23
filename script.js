(() => {
  const CRYSTAL_CONFIG = {
    'c2-first': {
      0: { variant: 'a', sheenDelay: 1580, glint: { top: '26%', left: '72%', delay: 1680 } }, // D
      3: { variant: 'b', sheenDelay: null, glint: null },                                    // S
      6: { variant: 'c', sheenDelay: 1760, glint: null }                                     // A
    },
    'c2-last': {
      0: { variant: 'b', sheenDelay: 1920, glint: { top: '20%', left: '46%', delay: 2020 } }, // G
      2: { variant: 'a', sheenDelay: null, glint: null },                                     // P
      4: { variant: 'c', sheenDelay: 2080, glint: { top: '22%', left: '50%', delay: 2140 } }  // A
    }
  };

  const params = new URLSearchParams(window.location.search);
  const isExportMode = params.get('mode') === 'export';
  if (isExportMode) {
    document.body.classList.add('export-mode');
  }

  const artboard = document.getElementById('artboard');
  const replayBtn = document.getElementById('replay-btn');
  let activeAnimations = [];

  function createGlintSvg() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '9');
    svg.setAttribute('height', '9');
    svg.setAttribute('class', 'letter-glint');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M8 0 L9.1 6.9 L16 8 L9.1 9.1 L8 16 L6.9 9.1 L0 8 L6.9 6.9 Z');
    path.setAttribute('fill', '#F8F6EF');
    svg.appendChild(path);
    return svg;
  }

  function populateWord(container) {
    const word = container.dataset.word || '';
    const tier = container.dataset.tier || '';
    const row = document.createElement('span');
    row.className = 'word-row';
    row.setAttribute('aria-hidden', 'true');

    const baseOffset = tier === 'c2-last' ? 600 : 160;
    const crystalMap = CRYSTAL_CONFIG[tier] || null;
    const nodes = [];

    [...word].forEach((char, idx) => {
      const slot = document.createElement('span');
      slot.className = 'letter-slot';

      const roller = document.createElement('span');
      roller.className = 'letter-3d';

      const depth2 = document.createElement('span');
      depth2.className = 'letter-face letter-face--depth-2';
      depth2.textContent = char;

      const depth1 = document.createElement('span');
      depth1.className = 'letter-face letter-face--depth-1';
      depth1.textContent = char;

      const front = document.createElement('span');
      front.className = 'letter-face letter-face--front';
      front.textContent = char;

      roller.append(depth2, depth1, front);

      const crystalSpec = crystalMap ? crystalMap[idx] : null;
      let facetEl = null;
      let sheenEl = null;
      let glintEl = null;

      if (crystalSpec) {
        facetEl = document.createElement('span');
        facetEl.className = `letter-crystal-facets letter-crystal-facets--${crystalSpec.variant}`;
        facetEl.textContent = char;
        roller.appendChild(facetEl);

        if (crystalSpec.sheenDelay !== null) {
          sheenEl = document.createElement('span');
          sheenEl.className = 'letter-crystal-sheen';
          sheenEl.textContent = char;
          roller.appendChild(sheenEl);
        }

        if (crystalSpec.glint) {
          glintEl = createGlintSvg();
          glintEl.style.top = crystalSpec.glint.top;
          glintEl.style.left = crystalSpec.glint.left;
          roller.appendChild(glintEl);
        }
      }

      slot.appendChild(roller);
      row.appendChild(slot);

      const delay = baseOffset + idx * 54;
      const duration = 685 + ((idx * 19) % 55);
      const tilt = -57 - ((idx * 3) % 6);
      const p1 = (0.20 + (idx % 3) * 0.015).toFixed(3);

      nodes.push({
        roller,
        facetEl,
        sheenEl,
        glintEl,
        crystalSpec,
        delay,
        duration,
        tilt,
        easing: `cubic-bezier(${p1}, 1, 0.35, 1)`
      });
    });

    container.textContent = '';
    container.appendChild(row);
    return nodes;
  }

  function animateStrokeDraw(el, delay, duration) {
    if (!el) return null;
    const len = typeof el.getTotalLength === 'function' ? el.getTotalLength() : 200;
    const hiddenOffset = len + 2;
    el.style.strokeDasharray = `${len}`;
    el.style.strokeDashoffset = `${hiddenOffset}`;
    return el.animate(
      [
        { strokeDashoffset: `${hiddenOffset}`, visibility: 'hidden', offset: 0 },
        { strokeDashoffset: `${len}`, visibility: 'visible', offset: 0.01 },
        { strokeDashoffset: '0', visibility: 'visible', offset: 1 }
      ],
      { duration, delay, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
    );
  }

  function clearAnimations() {
    activeAnimations.forEach((a) => a.cancel());
    activeAnimations = [];
  }

  function buildTimeline({ paused = false } = {}) {
    clearAnimations();

    artboard.querySelectorAll('[data-word]').forEach((wc) => {
      const nodes = populateWord(wc);
      nodes.forEach((n) => {
        const a = n.roller.animate(
          [{ transform: `rotateX(${n.tilt}deg)` }, { transform: 'rotateX(0deg)' }],
          { duration: n.duration, delay: n.delay, easing: n.easing, fill: 'both' }
        );
        if (paused) a.pause();
        activeAnimations.push(a);

        if (n.facetEl) {
          const fa = n.facetEl.animate(
            [{ opacity: 0 }, { opacity: 1 }],
            {
              duration: Math.round(n.duration * 0.55),
              delay: n.delay + Math.round(n.duration * 0.45),
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both'
            }
          );
          if (paused) fa.pause();
          activeAnimations.push(fa);
        }

        if (n.sheenEl && n.crystalSpec && n.crystalSpec.sheenDelay !== null) {
          const sa = n.sheenEl.animate(
            [
              { backgroundPosition: '140% 0%', opacity: 0, offset: 0 },
              { backgroundPosition: '125% 0%', opacity: 1, offset: 0.08 },
              { backgroundPosition: '-35% 0%', opacity: 1, offset: 0.88 },
              { backgroundPosition: '-50% 0%', opacity: 0, offset: 1 }
            ],
            {
              duration: 540,
              delay: n.crystalSpec.sheenDelay,
              easing: 'cubic-bezier(0.35, 0, 0.25, 1)',
              fill: 'both'
            }
          );
          if (paused) sa.pause();
          activeAnimations.push(sa);
        }

        if (n.glintEl && n.crystalSpec && n.crystalSpec.glint) {
          const ga = n.glintEl.animate(
            [
              { transform: 'translate(-50%, -50%) scale(0) rotate(-18deg)', opacity: 0, offset: 0 },
              { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 0.92, offset: 0.38 },
              { transform: 'translate(-50%, -50%) scale(0.85) rotate(8deg)', opacity: 0.72, offset: 0.58 },
              { transform: 'translate(-50%, -50%) scale(0) rotate(22deg)', opacity: 0, offset: 1 }
            ],
            {
              duration: 520,
              delay: n.crystalSpec.glint.delay,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'both'
            }
          );
          if (paused) ga.pause();
          activeAnimations.push(ga);
        }
      });
    });

    const add = (sel, kf, opt) => {
      const el = artboard.querySelector(sel);
      if (!el) return;
      const a = el.animate(kf, { fill: 'both', ...opt });
      if (paused) a.pause();
      activeAnimations.push(a);
    };

    [
      animateStrokeDraw(artboard.querySelector('.c2-stamp-ring'), 1480, 580),
      animateStrokeDraw(artboard.querySelector('.c2-stamp-dg'), 1560, 420),
      animateStrokeDraw(artboard.querySelector('.c2-stamp-dg-g'), 1640, 460)
    ].forEach((a) => {
      if (a) {
        if (paused) a.pause();
        activeAnimations.push(a);
      }
    });

    add('.c2-stamp', [{ transform: 'rotate(-20deg)' }, { transform: 'rotate(0deg)' }], {
      duration: 620, delay: 1480, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
    add('.c2-stamp-inner-arc', [{ transform: 'scale(0)', transformOrigin: '38px 38px' }, { transform: 'scale(1)', transformOrigin: '38px 38px' }], {
      duration: 460, delay: 1540, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
    add('.c2-stamp-orbit', [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: 260, delay: 1920, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
    add('.c2-bar-orange', [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: 440, delay: 1520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
    add('.c2-bar-lime', [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: 340, delay: 1680, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
    add('.c2-bar-cobalt-dot', [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], {
      duration: 240, delay: 1840, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
    add('.c2-crop', [{ transform: 'scale(0.65)' }, { transform: 'scale(1)' }], {
      duration: 420, delay: 1500, easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
    });
  }

  function play({ ignoreReducedMotion = false } = {}) {
    const prefersReduced =
      !isExportMode &&
      !ignoreReducedMotion &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    buildTimeline({ paused: isExportMode || prefersReduced });
    if (prefersReduced) {
      activeAnimations.forEach((a) => {
        a.currentTime = 3000;
      });
    }
  }

  play();

  if (replayBtn) {
    replayBtn.addEventListener('click', () => play({ ignoreReducedMotion: true }));
  }

  document.addEventListener('keydown', (event) => {
    if (
      !isExportMode &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      event.key.toLowerCase() === 'r'
    ) {
      play({ ignoreReducedMotion: true });
    }
  });

  window.__rollingIntro = {
    seek(ms) {
      if (activeAnimations.length === 0) {
        buildTimeline({ paused: true });
      }
      activeAnimations.forEach((a) => {
        a.pause();
        a.currentTime = ms;
      });
    },
    replay() {
      play({ ignoreReducedMotion: true });
    }
  };
})();
