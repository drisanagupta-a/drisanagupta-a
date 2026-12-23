(() => {
  const stage = document.getElementById('stage');
  const raysCanvas = document.getElementById('rays-canvas');
  const particlesCanvas = document.getElementById('particles-canvas');
  const particleWrap = document.getElementById('particle-wrap');
  const replayBtn = document.getElementById('replay-btn');
  const toggleBtn = document.getElementById('toggle-btn');

  const raysCtx = raysCanvas.getContext('2d');
  const pCtx = particlesCanvas.getContext('2d');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isPaused = prefersReducedMotion;
  if (isPaused && toggleBtn) {
    toggleBtn.textContent = 'Play';
  }

  // Color palette: White foreground + Electric Blue, Violet, and Coral accents
  const RAY_PALETTE = [
    { r: 59, g: 130, b: 246 },   // Electric Blue
    { r: 96, g: 165, b: 250 },   // Sky Blue
    { r: 139, g: 92, b: 246 },   // Violet
    { r: 167, g: 139, b: 250 },  // Soft Violet
    { r: 251, g: 113, b: 133 }   // Occasional Coral
  ];

  const PARTICLE_ACCENTS = [
    { r: 96, g: 165, b: 250 },   // Electric Blue
    { r: 139, g: 92, b: 246 },   // Violet
    { r: 251, g: 113, b: 133 }   // Coral
  ];

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let stageW = 0;
  let stageH = 0;
  let pW = 0;
  let pH = 0;

  let rays = [];
  let motes = [];
  let particles = [];
  let entranceStart = performance.now();

  const pointer = { x: -9999, y: -9999, active: false };

  // Deterministic pseudo-random helper for clean, balanced distribution
  function seeded(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  // ---------------------------------------------------------------------------
  // 1. FALLING LIGHT RAYS BACKGROUND
  // ---------------------------------------------------------------------------
  function initRays() {
    const count = stageW < 640 ? 15 : 26;
    rays = [];
    for (let i = 0; i < count; i++) {
      // Weighted color pick: mostly blue & violet, occasional coral
      const roll = seeded(i * 3.7 + 1);
      let colorIdx = 0;
      if (roll > 0.85) colorIdx = 4;       // ~15% coral
      else if (roll > 0.56) colorIdx = 2;  // violet
      else if (roll > 0.35) colorIdx = 3;  // soft violet
      else if (roll > 0.16) colorIdx = 1;  // sky blue

      const depth = 0.35 + seeded(i * 5.1) * 0.65;
      const rayLength = stageH * (0.34 + seeded(i * 2.3) * 0.38);
      rays.push({
        x: ((i + 0.5) / count) * stageW + (seeded(i * 7.9) - 0.5) * (stageW / count) * 0.85,
        y: seeded(i * 11.3) * (stageH + rayLength) - rayLength,
        width: (1.6 + depth * 3.8) * (stageW < 640 ? 0.85 : 1),
        glowWidth: 16 + depth * 32,
        length: rayLength,
        speed: (36 + depth * 72) * 0.68, // px / sec
        alpha: 0.055 + depth * 0.095,
        tilt: (seeded(i * 13.1) - 0.5) * 0.05,
        phase: seeded(i * 17.3) * Math.PI * 2,
        color: RAY_PALETTE[colorIdx]
      });
    }

    const moteCount = stageW < 640 ? 22 : 42;
    motes = [];
    for (let i = 0; i < moteCount; i++) {
      const cRoll = seeded(i * 9.7 + 4);
      const color =
        cRoll > 0.84 ? RAY_PALETTE[4] : cRoll > 0.48 ? RAY_PALETTE[2] : RAY_PALETTE[1];
      motes.push({
        x: seeded(i * 19.1) * stageW,
        y: seeded(i * 23.7) * stageH,
        r: 0.7 + seeded(i * 29.3) * 1.1,
        speed: 18 + seeded(i * 31.7) * 34,
        alpha: 0.14 + seeded(i * 37.1) * 0.28,
        drift: seeded(i * 41.9) * Math.PI * 2,
        color
      });
    }
  }

  function updateAndDrawRays(dt, nowSec) {
    raysCtx.clearRect(0, 0, stageW, stageH);
    raysCtx.save();
    raysCtx.globalCompositeOperation = 'lighter';

    for (const ray of rays) {
      if (!isPaused) {
        ray.y += ray.speed * dt;
        if (ray.y - ray.length > stageH + 60) {
          ray.y = -40;
        }
      }

      const topY = ray.y - ray.length;
      const botY = ray.y;
      const dx = Math.sin(ray.tilt) * ray.length;
      const pulse = 0.86 + 0.14 * Math.sin(nowSec * 1.1 + ray.phase);
      const { r, g, b } = ray.color;

      // Outer soft atmospheric feather
      const outerGrad = raysCtx.createLinearGradient(ray.x - dx, topY, ray.x, botY);
      outerGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
      outerGrad.addColorStop(0.55, `rgba(${r},${g},${b},${(ray.alpha * 0.16 * pulse).toFixed(4)})`);
      outerGrad.addColorStop(0.90, `rgba(${r},${g},${b},${(ray.alpha * 0.28 * pulse).toFixed(4)})`);
      outerGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);

      raysCtx.strokeStyle = outerGrad;
      raysCtx.lineWidth = ray.glowWidth * 1.85;
      raysCtx.lineCap = 'round';
      raysCtx.beginPath();
      raysCtx.moveTo(ray.x - dx, topY);
      raysCtx.lineTo(ray.x, botY);
      raysCtx.stroke();

      // Mid volumetric ambient halo
      const haloGrad = raysCtx.createLinearGradient(ray.x - dx, topY, ray.x, botY);
      haloGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
      haloGrad.addColorStop(0.55, `rgba(${r},${g},${b},${(ray.alpha * 0.34 * pulse).toFixed(4)})`);
      haloGrad.addColorStop(0.92, `rgba(${r},${g},${b},${(ray.alpha * 0.58 * pulse).toFixed(4)})`);
      haloGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);

      raysCtx.strokeStyle = haloGrad;
      raysCtx.lineWidth = ray.glowWidth;
      raysCtx.beginPath();
      raysCtx.moveTo(ray.x - dx, topY);
      raysCtx.lineTo(ray.x, botY);
      raysCtx.stroke();

      // Crisp inner light filament
      const coreGrad = raysCtx.createLinearGradient(ray.x - dx, topY, ray.x, botY);
      coreGrad.addColorStop(0, `rgba(${r},${g},${b},0)`);
      coreGrad.addColorStop(0.65, `rgba(${r},${g},${b},${(ray.alpha * 0.7 * pulse).toFixed(4)})`);
      coreGrad.addColorStop(0.93, `rgba(248,250,252,${(ray.alpha * 0.95 * pulse).toFixed(4)})`);
      coreGrad.addColorStop(1, `rgba(${r},${g},${b},0)`);

      raysCtx.strokeStyle = coreGrad;
      raysCtx.lineWidth = ray.width;
      raysCtx.beginPath();
      raysCtx.moveTo(ray.x - dx, topY);
      raysCtx.lineTo(ray.x, botY);
      raysCtx.stroke();
    }

    // Subtle descending atmospheric motes
    for (const m of motes) {
      if (!isPaused) {
        m.y += m.speed * dt;
        if (m.y > stageH + 10) {
          m.y = -10;
        }
      }
      const xOff = Math.sin(nowSec * 0.9 + m.drift) * 4;
      const { r, g, b } = m.color;
      raysCtx.fillStyle = `rgba(${r},${g},${b},${m.alpha})`;
      raysCtx.beginPath();
      raysCtx.arc(m.x + xOff, m.y, m.r, 0, Math.PI * 2);
      raysCtx.fill();
    }

    raysCtx.restore();
  }

  // ---------------------------------------------------------------------------
  // 2. PARTICLE TEXT ("DRISANA GUPTA")
  // ---------------------------------------------------------------------------
  function buildTextParticles() {
    if (pW <= 0 || pH <= 0) return;

    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.floor(pW));
    off.height = Math.max(1, Math.floor(pH));
    const oCtx = off.getContext('2d', { willReadFrequently: true });

    const isMobile = pW < 560;
    oCtx.clearRect(0, 0, pW, pH);
    oCtx.fillStyle = '#ffffff';
    oCtx.textAlign = 'center';
    oCtx.textBaseline = 'middle';

    if (isMobile) {
      // Crisp 2-line layout on narrow screens so particles stay dense and legible
      const fontSize = Math.max(38, Math.min(62, Math.floor(pW * 0.145)));
      oCtx.font = `800 ${fontSize}px 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`;
      const gap = fontSize * 1.06;
      oCtx.fillText('DRISANA', pW / 2, pH / 2 - gap * 0.48);
      oCtx.fillText('GUPTA', pW / 2, pH / 2 + gap * 0.52);
    } else {
      // Single bold panoramic line on tablet & desktop
      let fontSize = Math.min(104, Math.floor(pW * 0.095));
      oCtx.font = `800 ${fontSize}px 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`;
      const targetMaxW = pW * 0.88;
      const measured = oCtx.measureText('DRISANA GUPTA').width;
      if (measured > targetMaxW) {
        fontSize = Math.floor(fontSize * (targetMaxW / measured));
        oCtx.font = `800 ${fontSize}px 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif`;
      }
      oCtx.fillText('DRISANA GUPTA', pW / 2, pH / 2);
    }

    const imgData = oCtx.getImageData(0, 0, off.width, off.height).data;
    const step = isMobile ? 2 : pW < 820 ? 3 : 3;
    const nextParticles = [];
    let seedIdx = 1;

    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        const idx = (y * off.width + x) * 4;
        const alpha = imgData[idx + 3];
        if (alpha > 135) {
          seedIdx++;
          const normX = x / off.width;
          const jitterX = (seeded(seedIdx * 1.3) - 0.5) * 0.9;
          const jitterY = (seeded(seedIdx * 2.1) - 0.5) * 0.9;
          const tx = x + jitterX;
          const ty = y + jitterY;

          // ~78% bright crisp white core particles, ~22% blue/violet/coral accents
          const colorRoll = seeded(seedIdx * 4.3);
          let color = { r: 248, g: 250, b: 252 }; // White
          let isAccent = false;
          if (colorRoll > 0.945) {
            color = PARTICLE_ACCENTS[2]; // Coral (~5.5%)
            isAccent = true;
          } else if (colorRoll > 0.865) {
            color = PARTICLE_ACCENTS[1]; // Violet (~8%)
            isAccent = true;
          } else if (colorRoll > 0.78) {
            color = PARTICLE_ACCENTS[0]; // Electric Blue (~8.5%)
            isAccent = true;
          }

          // Start dispersed slightly upward & outward for falling-ray coalescence feel
          const spreadAngle = seeded(seedIdx * 6.7) * Math.PI * 2;
          const spreadDist = 44 + seeded(seedIdx * 8.3) * 120;
          const sx = tx + Math.cos(spreadAngle) * spreadDist * 0.85;
          const sy = ty - 54 - seeded(seedIdx * 9.9) * 115;

          const baseRadius = isMobile
            ? 0.92 + seeded(seedIdx * 5.7) * 0.35
            : 1.15 + seeded(seedIdx * 5.7) * 0.52;

          nextParticles.push({
            tx,
            ty,
            x: prefersReducedMotion ? tx : sx,
            y: prefersReducedMotion ? ty : sy,
            vx: 0,
            vy: 0,
            sx,
            sy,
            radius: isAccent ? baseRadius * 1.08 : baseRadius,
            color,
            isAccent,
            delayMs: normX * 520 + seeded(seedIdx * 3.1) * 240,
            phase: seeded(seedIdx * 11.1) * Math.PI * 2,
            shimmerSpeed: 1.4 + seeded(seedIdx * 14.3) * 1.8,
            baseAlpha: isAccent ? 0.92 : 0.88 + (alpha / 255) * 0.12
          });
        }
      }
    }

    particles = nextParticles;
    entranceStart = performance.now();
  }

  function triggerEntrance() {
    for (const p of particles) {
      p.x = p.sx;
      p.y = p.sy;
      p.vx = 0;
      p.vy = 0;
    }
    entranceStart = performance.now();
    if (isPaused) {
      isPaused = false;
      if (toggleBtn) toggleBtn.textContent = 'Pause';
    }
  }

  function updateAndDrawParticles(nowMs, nowSec) {
    pCtx.clearRect(0, 0, pW, pH);
    const elapsed = nowMs - entranceStart;
    const interactRadius = pW < 560 ? 52 : 76;

    for (const p of particles) {
      if (!isPaused) {
        const localT = Math.max(0, elapsed - p.delayMs);
        // Smooth organic breathing around exact target once settled
        const settleFactor = Math.min(1, localT / 950);
        const breathX = Math.cos(nowSec * 1.1 + p.phase) * 0.42 * settleFactor;
        const breathY = Math.sin(nowSec * 1.3 + p.phase * 1.3) * 0.42 * settleFactor;
        const goalX = p.tx + breathX;
        const goalY = p.ty + breathY;

        if (localT > 0) {
          // Spring pull toward target
          const spring = 0.056;
          p.vx += (goalX - p.x) * spring;
          p.vy += (goalY - p.y) * spring;
        }

        // Subtle cursor repulsion
        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < interactRadius * interactRadius && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / interactRadius) * 4.4;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        // Fluid damping
        p.vx *= 0.84;
        p.vy *= 0.84;
        p.x += p.vx;
        p.y += p.vy;
      }

      // Subtle living shimmer on accent particles
      const shimmer = p.isAccent
        ? 0.72 + 0.28 * Math.sin(nowSec * p.shimmerSpeed + p.phase)
        : 0.92 + 0.08 * Math.sin(nowSec * 0.9 + p.phase);

      const { r, g, b } = p.color;
      pCtx.fillStyle = `rgba(${r},${g},${b},${(p.baseAlpha * shimmer).toFixed(3)})`;
      pCtx.beginPath();
      pCtx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      pCtx.fill();
    }
  }

  // ---------------------------------------------------------------------------
  // 3. RESIZE, INTERACTION & MAIN LOOP
  // ---------------------------------------------------------------------------
  function resizeAll() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    const sRect = stage.getBoundingClientRect();
    stageW = sRect.width;
    stageH = sRect.height;
    raysCanvas.width = Math.max(1, Math.floor(stageW * dpr));
    raysCanvas.height = Math.max(1, Math.floor(stageH * dpr));
    raysCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pRect = particleWrap.getBoundingClientRect();
    pW = pRect.width;
    pH = pRect.height;
    particlesCanvas.width = Math.max(1, Math.floor(pW * dpr));
    particlesCanvas.height = Math.max(1, Math.floor(pH * dpr));
    pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initRays();
    buildTextParticles();
  }

  function updatePointer(clientX, clientY) {
    const rect = particlesCanvas.getBoundingClientRect();
    pointer.x = clientX - rect.left;
    pointer.y = clientY - rect.top;
    pointer.active = true;
  }

  particlesCanvas.addEventListener('pointermove', (e) => {
    updatePointer(e.clientX, e.clientY);
  });

  particlesCanvas.addEventListener('pointerdown', (e) => {
    updatePointer(e.clientX, e.clientY);
  });

  particlesCanvas.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  if (replayBtn) {
    replayBtn.addEventListener('click', triggerEntrance);
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      isPaused = !isPaused;
      toggleBtn.textContent = isPaused ? 'Play' : 'Pause';
    });
  }

  let lastMs = performance.now();
  function frame(nowMs) {
    const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
    lastMs = nowMs;
    const nowSec = nowMs / 1000;

    updateAndDrawRays(dt, nowSec);
    updateAndDrawParticles(nowMs, nowSec);
    requestAnimationFrame(frame);
  }

  // Wait for Outfit font before sampling particle text so glyphs are bold and crisp
  document.fonts.ready.then(() => {
    resizeAll();
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resizeAll, 120);
    });
    requestAnimationFrame(frame);
  });
})();
