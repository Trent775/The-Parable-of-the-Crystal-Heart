window.Theatre = window.Theatre || {};

/**
 * Canvas Atmosphere Engine (v2):
 * - Feathered multi-layer volumetric oculus beam anchored to the active visual stage
 * - Dynamic dust-mote density honoring per-chapter moteCount
 * - Chapter-reactive Reaper mist (low left-edge fog in IV–VI)
 * - Subtle crimson / warm golden light washes
 */
class AtmosphereEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.mouseX = 0.5;
    this.mouseY = 0.5;
    this.time = 0;

    this.beamAnchorX = 0.5;
    this.targetBeamAnchorX = 0.5;

    this.state = {
      beamIntensity: 0.42,
      moteCount: 42,
      moteSpeed: 0.22,
      mistLeft: 0.0,
      crimsonGlow: 0.1,
      warmGlow: 0.08,
    };
    this.target = { ...this.state };

    this.maxMotes = 72;
    this.motes = [];
    this.mistPuffs = [];
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.rafId = null;
    this.isPaused = false;

    this._resize();
    this._seedParticles();
    this._bindEvents();
    this._start();
  }

  _start() {
    if (this.rafId !== null || this.isPaused) return;
    if (this.reducedMotion) {
      this._renderFrame();
      return;
    }
    const tick = () => {
      if (this.isPaused) {
        this.rafId = null;
        return;
      }
      this._renderFrame();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  pause() {
    this.isPaused = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resume() {
    if (!this.isPaused) return;
    this.isPaused = false;
    this._start();
  }

  setPreset(preset) {
    if (!preset) return;
    this.target = {
      beamIntensity: preset.beamIntensity ?? 0.4,
      moteCount: Math.max(8, Math.min(this.maxMotes, preset.moteCount ?? 48)),
      moteSpeed: preset.moteSpeed ?? 0.2,
      mistLeft: preset.mistLeft ?? 0.0,
      crimsonGlow: preset.crimsonGlow ?? 0.08,
      warmGlow: preset.warmGlow ?? 0.08,
    };
  }

  setBeamAnchor(normX) {
    if (typeof normX === 'number' && isFinite(normX)) {
      this.targetBeamAnchorX = Math.max(0.18, Math.min(0.82, normX));
    }
  }

  _resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  _seedParticles() {
    this.motes = Array.from({ length: this.maxMotes }, (_, i) => ({
      id: i,
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 0.65 + Math.random() * 1.85,
      vx: (Math.random() - 0.5) * 0.16,
      vy: 0.05 + Math.random() * 0.20,
      phase: Math.random() * Math.PI * 2,
      depth: 0.3 + Math.random() * 0.7,
      visibility: i < this.state.moteCount ? 1 : 0,
    }));

    this.mistPuffs = Array.from({ length: 14 }, (_, i) => ({
      x: (i / 14) * this.width * 0.65 - 120,
      y: this.height * (0.72 + Math.random() * 0.28),
      r: 140 + Math.random() * 210,
      speed: 0.12 + Math.random() * 0.22,
      alpha: 0.028 + Math.random() * 0.045,
    }));
  }

  _bindEvents() {
    window.addEventListener('resize', () => this._resize());
    window.addEventListener('mousemove', (e) => {
      this.mouseX = e.clientX / Math.max(1, this.width);
      this.mouseY = e.clientY / Math.max(1, this.height);
    }, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
      else this.resume();
    });
  }

  _lerp(a, b, t) {
    return a + (b - a) * t;
  }

  _drawFeatheredBeam(ctx, beamX, intensity) {
    // 3 concentric feathered shafts eliminate hard vector trapezoid edges
    const layers = [
      { topScale: 0.20, botScale: 0.52, alphaMult: 0.38 },
      { topScale: 0.13, botScale: 0.36, alphaMult: 0.52 },
      { topScale: 0.07, botScale: 0.20, alphaMult: 0.48 },
    ];
    const baseW = Math.min(this.width, 1440);
    const beamH = this.height * 0.88;
    const baseA = 0.048 * intensity;

    for (const l of layers) {
      const topW = baseW * l.topScale;
      const botW = baseW * l.botScale;
      const grad = ctx.createLinearGradient(beamX, 0, beamX, beamH);
      const a = baseA * l.alphaMult;
      grad.addColorStop(0, `rgba(240, 232, 214, ${a * 1.45})`);
      grad.addColorStop(0.42, `rgba(214, 196, 165, ${a * 0.62})`);
      grad.addColorStop(1, 'rgba(214, 196, 165, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(beamX - topW, 0);
      ctx.lineTo(beamX + topW, 0);
      ctx.lineTo(beamX + botW, beamH);
      ctx.lineTo(beamX - botW, beamH);
      ctx.closePath();
      ctx.fill();
    }
  }

  _renderFrame() {
    this.time += 0.012;

    const k = 0.036;
    this.state.beamIntensity = this._lerp(this.state.beamIntensity, this.target.beamIntensity, k);
    this.state.moteCount = this._lerp(this.state.moteCount, this.target.moteCount, k);
    this.state.moteSpeed = this._lerp(this.state.moteSpeed, this.target.moteSpeed, k);
    this.state.mistLeft = this._lerp(this.state.mistLeft, this.target.mistLeft, k);
    this.state.crimsonGlow = this._lerp(this.state.crimsonGlow, this.target.crimsonGlow, k);
    this.state.warmGlow = this._lerp(this.state.warmGlow, this.target.warmGlow, k);
    this.beamAnchorX = this._lerp(this.beamAnchorX, this.targetBeamAnchorX, 0.05);

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const px = (this.mouseX - 0.5) * 24;
    const py = (this.mouseY - 0.5) * 16;
    const anchorPx = this.width * this.beamAnchorX;

    // 1. Feathered Oculus Volumetric Light Beam
    if (this.state.beamIntensity > 0.01) {
      this._drawFeatheredBeam(ctx, anchorPx + px * 0.4, this.state.beamIntensity);
    }

    // 2. Crimson lower shimmer (Chapters III / VI)
    if (this.state.crimsonGlow > 0.01) {
      const g = ctx.createRadialGradient(
        anchorPx, this.height * 0.88, 10,
        anchorPx, this.height * 0.88, Math.min(this.width, 1300) * 0.44
      );
      g.addColorStop(0, `rgba(148, 26, 36, ${0.20 * this.state.crimsonGlow})`);
      g.addColorStop(1, 'rgba(148, 26, 36, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 3. Warm Hope / Synthesis light (Chapters VII–VIII)
    if (this.state.warmGlow > 0.01) {
      const g = ctx.createRadialGradient(
        this.width * 0.58, this.height * 0.44, 20,
        this.width * 0.58, this.height * 0.44, Math.min(this.width, 1440) * 0.50
      );
      g.addColorStop(0, `rgba(226, 198, 146, ${0.14 * this.state.warmGlow})`);
      g.addColorStop(1, 'rgba(226, 198, 146, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // 4. Low Reaper Mist (Chapters IV–VI)
    if (this.state.mistLeft > 0.02) {
      for (const puff of this.mistPuffs) {
        puff.x += puff.speed * (0.4 + this.state.moteSpeed);
        if (puff.x > this.width * 0.62) {
          puff.x = -puff.r;
        }
        const mg = ctx.createRadialGradient(puff.x, puff.y, 10, puff.x, puff.y, puff.r);
        const alpha = puff.alpha * this.state.mistLeft;
        mg.addColorStop(0, `rgba(170, 184, 200, ${alpha})`);
        mg.addColorStop(1, 'rgba(170, 184, 200, 0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Dust Motes ("Пылинки в нём казались планетами")
    const speedFactor = this.state.moteSpeed * 2.15;
    const activeCount = this.state.moteCount;
    for (const m of this.motes) {
      const targetVis = m.id < activeCount ? 1 : 0;
      m.visibility = this._lerp(m.visibility, targetVis, 0.04);
      if (m.visibility < 0.015) continue;

      m.x += m.vx * speedFactor + Math.sin(this.time + m.phase) * 0.08 * speedFactor;
      m.y += m.vy * speedFactor;

      if (m.y > this.height + 12) {
        m.y = -10;
        m.x = Math.random() * this.width;
      }
      if (m.x < -12) m.x = this.width + 10;
      if (m.x > this.width + 12) m.x = -10;

      const shimmer = 0.45 + 0.55 * Math.sin(this.time * 1.4 + m.phase);
      const alpha = (0.14 + 0.34 * this.state.beamIntensity) * shimmer * m.depth * m.visibility;
      const drawX = m.x + px * m.depth * 0.42;
      const drawY = m.y + py * m.depth * 0.42;

      ctx.fillStyle = `rgba(235, 218, 186, ${alpha})`;
      ctx.beginPath();
      ctx.arc(drawX, drawY, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

window.Theatre.AtmosphereEngine = AtmosphereEngine;
