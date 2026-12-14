import { ParticlePresetConfig, ParticleShape, TintBlendMode, TintPresetKind } from '../types/engine';

interface ActiveParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  sizeStart: number;
  sizeEnd: number;
  alphaStart: number;
  alphaEnd: number;
  c1: [number, number, number];
  c2: [number, number, number];
  c3: [number, number, number];
  gravityX: number;
  gravityY: number;
  drag: number;
  turbulence: number;
  rotation: number;
  rotSpeed: number;
  shape: ParticleShape;
  blendMode: 'normal' | 'lighter';
  seed: number;
  screenSpace: boolean;
  emitLight: boolean;
  lightColor: string;
  lightRadius: number;
  lightIntensity: number;
}

interface ActiveContinuousEmitter {
  preset: ParticlePresetConfig;
  x: number;
  y: number;
  elapsed: number;
  duration: number;
  accumulator: number;
  loop: boolean;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || '#ffffff').replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 255;
    const g = parseInt(clean[1] + clean[1], 16) || 255;
    const b = parseInt(clean[2] + clean[2], 16) || 255;
    return [r, g, b];
  }
  const full = clean.padEnd(6, 'f').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 255,
    Number.isFinite(g) ? g : 255,
    Number.isFinite(b) ? b : 255,
  ];
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function randRange(min: number, max: number): number {
  return min >= max ? min : min + Math.random() * (max - min);
}

function sampleColorRamp(
  c1: [number, number, number],
  c2: [number, number, number],
  c3: [number, number, number],
  t: number
): string {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped < 0.5) {
    const k = clamped * 2;
    return `rgb(${Math.round(lerp(c1[0], c2[0], k))}, ${Math.round(lerp(c1[1], c2[1], k))}, ${Math.round(lerp(c1[2], c2[2], k))})`;
  }
  const k = (clamped - 0.5) * 2;
  return `rgb(${Math.round(lerp(c2[0], c3[0], k))}, ${Math.round(lerp(c2[1], c3[1], k))}, ${Math.round(lerp(c2[2], c3[2], k))})`;
}

export class ParticleRuntime {
  public particles: ActiveParticle[] = [];
  private emitters: ActiveContinuousEmitter[] = [];
  private weatherAccumulator = 0;
  private weatherTimer = 0;
  private stormLightningTimer = 3.2;

  // Screen FX states
  public shakeTimer = 0;
  public shakePower = 0;
  public shakeSpeed = 24;
  private shakeClock = 0;

  public flashColor = '#ffffff';
  public flashAlpha = 0;
  public flashDuration = 0.2;
  private flashAge = 0;

  public tintColor = '#000000';
  public tintAlpha = 0;
  public tintPreset: TintPresetKind = 'Custom';
  public tintBlendMode: TintBlendMode = 'normal';
  private tintTimer = 0;
  private tintMaxIntensity = 0;
  private tintMode: 'none' | 'transient' | 'persistent' = 'none';
  private tintStartRgb: [number, number, number] = [0, 0, 0];
  private tintTargetRgb: [number, number, number] = [0, 0, 0];
  private tintStartAlpha = 0;
  private tintTargetAlpha = 0;
  private tintTransitionElapsed = 0;
  private tintTransitionDuration = 0;
  private tintClock = 0;

  public transferFx: {
    active: boolean;
    style: ParticlePresetConfig['transferEffect']['style'];
    color: string;
    duration: number;
    elapsed: number;
  } = {
    active: false,
    style: 'none',
    color: '#080d1a',
    duration: 0.6,
    elapsed: 0,
  };

  public clear() {
    this.particles = [];
    this.emitters = [];
    this.weatherAccumulator = 0;
    this.weatherTimer = 0;
    this.stormLightningTimer = 3.2;
    this.shakeTimer = 0;
    this.shakePower = 0;
    this.flashAlpha = 0;
    this.tintColor = '#000000';
    this.tintAlpha = 0;
    this.tintPreset = 'Custom';
    this.tintBlendMode = 'normal';
    this.tintTimer = 0;
    this.tintMode = 'none';
    this.tintTargetAlpha = 0;
    this.tintTransitionElapsed = 0;
    this.tintTransitionDuration = 0;
    this.transferFx.active = false;
  }

  public clearEmitters() {
    this.emitters = [];
  }

  public triggerShake(power: number, speed: number, duration: number) {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeSpeed = Math.max(4, speed);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  public triggerFlash(color: string, intensity: number, duration: number) {
    this.flashColor = color;
    this.flashAlpha = Math.max(0, Math.min(1, intensity));
    this.flashDuration = Math.max(0.05, duration);
    this.flashAge = 0;
  }

  public triggerTint(
    color: string,
    intensity: number,
    duration: number,
    opts?: { hold?: boolean; preset?: TintPresetKind; blendMode?: TintBlendMode }
  ) {
    const preset = opts?.preset ?? 'Custom';
    const blendMode = opts?.blendMode ?? 'normal';
    const clampedTarget = preset === 'Clear' ? 0 : Math.max(0, Math.min(0.95, intensity));

    if (opts?.hold) {
      this.tintStartRgb = parseHexRgb(this.tintColor);
      this.tintTargetRgb = parseHexRgb(color);
      this.tintStartAlpha = this.tintAlpha;
      this.tintTargetAlpha = clampedTarget;
      this.tintTransitionElapsed = 0;
      this.tintTransitionDuration = Math.max(0, duration);
      this.tintMode = 'persistent';
      if (clampedTarget > 0.001 || preset !== 'Clear') {
        this.tintPreset = preset;
        this.tintBlendMode = blendMode;
      }
      if (this.tintTransitionDuration <= 0.02) {
        this.tintColor = color;
        this.tintAlpha = clampedTarget;
        if (clampedTarget <= 0.001) {
          this.tintMode = 'none';
          this.tintPreset = 'Custom';
        }
      }
      this.tintTimer = 0;
      return;
    }

    this.tintColor = color;
    this.tintPreset = preset;
    this.tintBlendMode = blendMode;
    this.tintMaxIntensity = clampedTarget;
    this.tintAlpha = this.tintMaxIntensity;
    this.tintTimer = Math.max(0.1, duration);
    this.tintMode = 'transient';
  }

  public triggerTransferOnly(
    style: ParticlePresetConfig['transferEffect']['style'],
    color: string,
    duration: number
  ) {
    if (style === 'none') return;
    this.transferFx = {
      active: true,
      style,
      color: color || '#080d1a',
      duration: Math.max(0.2, duration || 0.6),
      elapsed: 0,
    };
  }

  public triggerPreset(
    preset: ParticlePresetConfig,
    originX: number,
    originY: number,
    viewW: number,
    viewH: number,
    opts?: { continuousLoop?: boolean; screenSpace?: boolean; skipTransfer?: boolean }
  ) {
    const screenSpace =
      opts?.screenSpace ?? preset.emitterMode === 'area_fullscreen';

    // Immediate burst
    if (preset.burstCount > 0) {
      for (let i = 0; i < preset.burstCount; i++) {
        this.spawnSingle(preset, originX, originY, viewW, viewH, screenSpace);
      }
    }

    // Continuous stream or timed emission
    const shouldStream =
      preset.emissionRate > 0 &&
      (opts?.continuousLoop || preset.loop || preset.duration > 0.05);
    if (shouldStream) {
      this.emitters.push({
        preset,
        x: originX,
        y: originY,
        elapsed: 0,
        duration: Math.max(0.1, preset.duration || 1.5),
        accumulator: 0,
        loop: Boolean(opts?.continuousLoop ?? preset.loop),
      });
    }

    if (preset.screenShake?.enabled && preset.screenShake.power > 0) {
      this.triggerShake(
        preset.screenShake.power,
        preset.screenShake.speed,
        preset.screenShake.duration
      );
    }

    if (preset.screenFlash?.enabled && preset.screenFlash.intensity > 0) {
      this.triggerFlash(
        preset.screenFlash.color,
        preset.screenFlash.intensity,
        preset.screenFlash.duration
      );
    }

    if (preset.screenTint?.enabled && preset.screenTint.intensity > 0) {
      this.triggerTint(
        preset.screenTint.color,
        preset.screenTint.intensity,
        preset.screenTint.duration
      );
    }

    if (!opts?.skipTransfer && preset.transferEffect?.style && preset.transferEffect.style !== 'none') {
      this.triggerTransferOnly(
        preset.transferEffect.style,
        preset.transferEffect.color,
        preset.transferEffect.duration
      );
    }
  }

  public prewarmWeather(preset: ParticlePresetConfig, viewW: number, viewH: number) {
    const targetCount = Math.min(preset.maxParticles, Math.round(preset.emissionRate * 1.4));
    for (let i = 0; i < targetCount; i++) {
      const p = this.spawnSingle(preset, viewW * 0.5, viewH * 0.5, viewW, viewH, true);
      if (p) {
        p.x = Math.random() * viewW;
        p.y = Math.random() * viewH;
        p.age = Math.random() * p.life * 0.7;
      }
    }
  }

  private spawnSingle(
    preset: ParticlePresetConfig,
    originX: number,
    originY: number,
    viewW: number,
    viewH: number,
    screenSpace: boolean
  ): ActiveParticle | null {
    if (this.particles.length >= Math.max(40, preset.maxParticles + 180)) {
      this.particles.shift();
    }

    let x = originX;
    let y = originY;
    const rad = Math.max(0, preset.spawnRadius || 0);

    if (preset.emitterMode === 'area_fullscreen') {
      const isWindHorizontal = Math.abs(preset.angleMin) <= 35 && Math.abs(preset.angleMax) <= 35;
      if (isWindHorizontal) {
        if (Math.random() < 0.65) {
          x = randRange(-48, 24);
          y = randRange(-16, viewH + 16);
        } else {
          x = randRange(0, viewW);
          y = randRange(0, viewH);
        }
      } else if (preset.gravityY >= 0 && preset.angleMin >= 45 && preset.angleMax <= 145) {
        // Falling weather: bias towards top & sides so stream fills viewport evenly
        if (Math.random() < 0.7) {
          x = randRange(-40, viewW + 60);
          y = randRange(-24, viewH * 0.15);
        } else {
          x = randRange(0, viewW);
          y = randRange(0, viewH * 0.75);
        }
      } else {
        x = randRange(0, viewW);
        y = randRange(0, viewH);
      }
    } else if (preset.emitterMode === 'ring' && rad > 0) {
      const theta = Math.random() * Math.PI * 2;
      x += Math.cos(theta) * rad;
      y += Math.sin(theta) * rad;
    } else if (rad > 0) {
      const theta = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * rad;
      x += Math.cos(theta) * dist;
      y += Math.sin(theta) * dist;
    }

    const angleDeg = randRange(preset.angleMin, preset.angleMax);
    const angleRad = (angleDeg * Math.PI) / 180;
    const speed = randRange(preset.speedMin, preset.speedMax);
    const life = Math.max(0.08, randRange(preset.lifetimeMin, preset.lifetimeMax));
    const isWindLeaf = preset.id === 'fx_weather_wind' && Math.random() < 0.26;
    const shape: ParticleShape = isWindLeaf ? 'leaf' : preset.shape;
    const c1 = isWindLeaf ? parseHexRgb('#bef264') : parseHexRgb(preset.colorStart);
    const c2 = isWindLeaf
      ? parseHexRgb('#4ade80')
      : parseHexRgb(preset.colorMid || preset.colorStart);
    const c3 = isWindLeaf
      ? parseHexRgb('#eab308')
      : parseHexRgb(preset.colorEnd || preset.colorMid || preset.colorStart);

    const p: ActiveParticle = {
      x,
      y,
      vx: Math.cos(angleRad) * speed,
      vy: Math.sin(angleRad) * speed,
      age: 0,
      life,
      sizeStart: Math.max(0.5, isWindLeaf ? 5.5 : preset.sizeStart),
      sizeEnd: Math.max(0, isWindLeaf ? 4.2 : preset.sizeEnd),
      alphaStart: Math.max(0, Math.min(1, preset.alphaStart)),
      alphaEnd: Math.max(0, Math.min(1, preset.alphaEnd)),
      c1,
      c2,
      c3,
      gravityX: preset.gravityX,
      gravityY: preset.gravityY,
      drag: Math.max(0, Math.min(0.95, preset.drag)),
      turbulence: preset.turbulence,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() > 0.5 ? 1 : -1) * preset.rotationSpeed,
      shape,
      blendMode: preset.blendMode,
      seed: Math.random() * 100,
      screenSpace,
      emitLight: Boolean(preset.emitLight),
      lightColor: preset.lightColor || preset.colorStart || '#fb923c',
      lightRadius: Math.max(16, preset.lightRadius || 85),
      lightIntensity: Math.max(0.1, Math.min(1.5, preset.lightIntensity ?? 0.6)),
    };
    this.particles.push(p);
    return p;
  }

  public getWorldPointLights(
    maxLights = 48
  ): Array<{ x: number; y: number; color: string; radius: number; intensity: number }> {
    const out: Array<{ x: number; y: number; color: string; radius: number; intensity: number }> = [];
    for (let i = 0; i < this.particles.length && out.length < maxLights; i++) {
      const p = this.particles[i];
      if (p.screenSpace || !p.emitLight) continue;
      const t = Math.min(1, p.age / Math.max(0.01, p.life));
      const fade = 1 - t * 0.7;
      out.push({
        x: p.x,
        y: p.y,
        color: p.lightColor,
        radius: p.lightRadius * (0.65 + 0.35 * fade),
        intensity: p.lightIntensity * fade,
      });
    }
    return out;
  }

  public update(
    dt: number,
    viewW: number,
    viewH: number,
    weatherPreset?: ParticlePresetConfig | null,
    weatherIntensity = 1
  ) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    this.tintClock += safeDt;

    // Weather stream
    const intensityMult = Math.max(0.1, Math.min(3, weatherIntensity || 1));
    if (weatherPreset && weatherPreset.emissionRate > 0) {
      this.weatherAccumulator += weatherPreset.emissionRate * intensityMult * safeDt;
      const maxSpawnPerTick = 28;
      let spawned = 0;
      while (this.weatherAccumulator >= 1 && spawned < maxSpawnPerTick) {
        this.weatherAccumulator -= 1;
        this.spawnSingle(weatherPreset, viewW * 0.5, viewH * 0.5, viewW, viewH, true);
        spawned++;
      }
      if (weatherPreset.screenTint?.enabled && this.tintMode !== 'persistent' && this.tintTimer <= 0.05) {
        this.tintColor = weatherPreset.screenTint.color;
        this.tintAlpha = weatherPreset.screenTint.intensity;
        this.tintPreset = 'Custom';
        this.tintBlendMode = 'normal';
      }
      if (weatherPreset.id === 'fx_weather_storm') {
        this.stormLightningTimer -= safeDt;
        if (this.stormLightningTimer <= 0) {
          this.stormLightningTimer = randRange(3.2, 6.2);
          this.triggerFlash('#e0f2fe', 0.5, 0.24);
        }
      }
      this.weatherTimer += safeDt;
    } else {
      this.weatherAccumulator = 0;
      if (this.weatherTimer > 0 && this.tintMode !== 'persistent' && this.tintTimer <= 0) {
        this.tintAlpha = Math.max(0, this.tintAlpha - safeDt * 1.5);
      }
      this.weatherTimer = 0;
    }

    // Active continuous emitters
    for (let i = this.emitters.length - 1; i >= 0; i--) {
      const em = this.emitters[i];
      em.elapsed += safeDt;
      em.accumulator += em.preset.emissionRate * safeDt;
      let count = 0;
      while (em.accumulator >= 1 && count < 24) {
        em.accumulator -= 1;
        this.spawnSingle(
          em.preset,
          em.x,
          em.y,
          viewW,
          viewH,
          em.preset.emitterMode === 'area_fullscreen'
        );
        count++;
      }
      if (!em.loop && em.elapsed >= em.duration) {
        this.emitters.splice(i, 1);
      }
    }

    // Integrate particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += safeDt;
      if (p.age >= p.life) {
        this.particles.splice(i, 1);
        continue;
      }
      const damp = Math.max(0, 1 - p.drag * safeDt * 4);
      p.vx *= damp;
      p.vy *= damp;
      p.vx += p.gravityX * safeDt;
      p.vy += p.gravityY * safeDt;
      if (p.turbulence > 0) {
        p.vx += Math.sin(p.age * 5.2 + p.seed) * p.turbulence * safeDt;
        p.vy += Math.cos(p.age * 3.8 + p.seed * 0.7) * (p.turbulence * 0.35) * safeDt;
      }
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.rotation += p.rotSpeed * safeDt;
    }

    // Update screen FX
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      this.shakeClock += safeDt * this.shakeSpeed;
      if (this.shakeTimer <= 0) this.shakePower = 0;
    }

    if (this.flashAlpha > 0.005) {
      this.flashAge += safeDt;
      const t = Math.min(1, this.flashAge / this.flashDuration);
      if (t >= 1) this.flashAlpha = 0;
    }

    if (this.tintMode === 'persistent') {
      if (this.tintTransitionElapsed < this.tintTransitionDuration && this.tintTransitionDuration > 0.01) {
        this.tintTransitionElapsed = Math.min(
          this.tintTransitionDuration,
          this.tintTransitionElapsed + safeDt
        );
        const k = Math.min(1, this.tintTransitionElapsed / this.tintTransitionDuration);
        const r = Math.round(lerp(this.tintStartRgb[0], this.tintTargetRgb[0], k));
        const g = Math.round(lerp(this.tintStartRgb[1], this.tintTargetRgb[1], k));
        const b = Math.round(lerp(this.tintStartRgb[2], this.tintTargetRgb[2], k));
        this.tintColor = `rgb(${r}, ${g}, ${b})`;
        this.tintAlpha = lerp(this.tintStartAlpha, this.tintTargetAlpha, k);
        if (k >= 1 && this.tintTargetAlpha <= 0.001) {
          this.tintMode = 'none';
          this.tintPreset = 'Custom';
        }
      } else {
        this.tintAlpha = this.tintTargetAlpha;
        if (this.tintTargetAlpha <= 0.001) {
          this.tintMode = 'none';
          this.tintPreset = 'Custom';
        }
      }
    } else if (this.tintTimer > 0) {
      this.tintTimer = Math.max(0, this.tintTimer - safeDt);
      if (this.tintTimer < 0.35) {
        this.tintAlpha = this.tintMaxIntensity * (this.tintTimer / 0.35);
      }
      if (this.tintTimer <= 0) {
        this.tintAlpha = 0;
        this.tintMode = 'none';
      }
    }

    if (this.transferFx.active) {
      this.transferFx.elapsed += safeDt;
      if (this.transferFx.elapsed >= this.transferFx.duration) {
        this.transferFx.active = false;
      }
    }
  }

  public getShakeOffset(): { x: number; y: number } {
    if (this.shakeTimer <= 0 || this.shakePower <= 0.1) return { x: 0, y: 0 };
    const decay = Math.min(1, this.shakeTimer / 0.18 + 0.35);
    return {
      x: Math.sin(this.shakeClock * 1.9) * this.shakePower * decay,
      y: Math.cos(this.shakeClock * 2.3) * this.shakePower * decay,
    };
  }

  private drawParticleShape(ctx: CanvasRenderingContext2D, p: ActiveParticle, size: number, color: string) {
    ctx.fillStyle = color;
    ctx.strokeStyle = color;

    switch (p.shape) {
      case 'circle': {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, size), 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'ring': {
        ctx.lineWidth = Math.max(1, size * 0.28);
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(1, size * 1.25), 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'diamond': {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size * 0.72, 0);
        ctx.lineTo(0, size);
        ctx.lineTo(-size * 0.72, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'spark': {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        const rOuter = Math.max(1.5, size * 1.3);
        const rInner = rOuter * 0.28;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 === 0 ? rOuter : rInner;
          const a = (k * Math.PI) / 4;
          const sx = Math.cos(a) * r;
          const sy = Math.sin(a) * r;
          if (k === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'line': {
        const len = Math.max(4, size);
        const mag = Math.hypot(p.vx, p.vy) || 1;
        const dx = (p.vx / mag) * len;
        const dy = (p.vy / mag) * len;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx, p.y - dy);
        ctx.stroke();
        break;
      }
      case 'snowflake': {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.lineWidth = Math.max(1, size * 0.2);
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3;
          const rx = Math.cos(a) * size;
          const ry = Math.sin(a) * size;
          ctx.beginPath();
          ctx.moveTo(-rx, -ry);
          ctx.lineTo(rx, ry);
          ctx.stroke();
        }
        ctx.restore();
        break;
      }
      case 'leaf': {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(1, size * 1.15), Math.max(0.8, size * 0.52), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
    }
  }

  public renderWorldParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      if (p.screenSpace) continue;
      const t = Math.min(1, p.age / p.life);
      const alpha = lerp(p.alphaStart, p.alphaEnd, t);
      if (alpha <= 0.01) continue;
      const size = lerp(p.sizeStart, p.sizeEnd, t);
      const color = sampleColorRamp(p.c1, p.c2, p.c3, t);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.globalCompositeOperation = p.blendMode === 'lighter' ? 'lighter' : 'source-over';
      this.drawParticleShape(ctx, p, size, color);
      ctx.restore();
    }
  }

  public renderScreenParticles(ctx: CanvasRenderingContext2D) {
    for (const p of this.particles) {
      if (!p.screenSpace) continue;
      const t = Math.min(1, p.age / p.life);
      const alpha = lerp(p.alphaStart, p.alphaEnd, t);
      if (alpha <= 0.01) continue;
      const size = lerp(p.sizeStart, p.sizeEnd, t);
      const color = sampleColorRamp(p.c1, p.c2, p.c3, t);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.globalCompositeOperation = p.blendMode === 'lighter' ? 'lighter' : 'source-over';
      this.drawParticleShape(ctx, p, size, color);
      ctx.restore();
    }
  }

  public renderScreenOverlays(ctx: CanvasRenderingContext2D, viewW: number, viewH: number) {
    // Atmospheric Tint Lighting (Shine / Night / Sunset / Custom)
    if (this.tintAlpha > 0.01) {
      ctx.save();
      const alpha = Math.max(0, Math.min(0.95, this.tintAlpha));
      if (this.tintPreset === 'Shine') {
        const pulse = 0.92 + Math.sin(this.tintClock * 1.4) * 0.08;
        ctx.globalCompositeOperation = 'screen';
        const sunGrad = ctx.createRadialGradient(
          viewW * 0.85,
          viewH * 0.08,
          12,
          viewW * 0.72,
          viewH * 0.25,
          Math.max(viewW, viewH) * 0.95
        );
        sunGrad.addColorStop(0, `rgba(254, 249, 195, ${Math.min(0.9, alpha * 1.15 * pulse)})`);
        sunGrad.addColorStop(0.42, `rgba(253, 224, 71, ${alpha * 0.55 * pulse})`);
        sunGrad.addColorStop(1, `rgba(251, 146, 60, ${alpha * 0.14})`);
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        // Soft diagonal sunbeams from upper-right
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const beamX = viewW * (0.48 + i * 0.2);
          const beamW = viewW * (0.12 + (i % 2) * 0.06);
          const beamGrad = ctx.createLinearGradient(beamX, 0, beamX - viewW * 0.32, viewH);
          beamGrad.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.26 * pulse})`);
          beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
          ctx.fillStyle = beamGrad;
          ctx.beginPath();
          ctx.moveTo(beamX, 0);
          ctx.lineTo(beamX + beamW, 0);
          ctx.lineTo(beamX + beamW - viewW * 0.36, viewH);
          ctx.lineTo(beamX - viewW * 0.36, viewH);
          ctx.closePath();
          ctx.fill();
        }
      } else if (this.tintPreset === 'Night') {
        // Deep indigo darkness + cool moonlight gradient + subtle vignette
        ctx.globalCompositeOperation =
          this.tintBlendMode === 'multiply' ? 'multiply' : 'source-over';
        ctx.fillStyle = this.tintColor || '#0b1536';
        ctx.globalAlpha = alpha;
        ctx.fillRect(0, 0, viewW, viewH);

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        const nightVig = ctx.createRadialGradient(
          viewW * 0.25,
          viewH * 0.18,
          viewW * 0.12,
          viewW * 0.5,
          viewH * 0.5,
          Math.max(viewW, viewH) * 0.78
        );
        nightVig.addColorStop(0, `rgba(147, 197, 253, ${alpha * 0.16})`);
        nightVig.addColorStop(0.55, 'rgba(11, 21, 54, 0)');
        nightVig.addColorStop(1, `rgba(2, 6, 23, ${Math.min(0.75, alpha * 0.6)})`);
        ctx.fillStyle = nightVig;
        ctx.fillRect(0, 0, viewW, viewH);
      } else if (this.tintPreset === 'Sunset') {
        // Warm dusk sky gradient (violet zenith -> orange/crimson horizon)
        const duskGrad = ctx.createLinearGradient(0, 0, 0, viewH);
        duskGrad.addColorStop(0, `rgba(88, 28, 135, ${alpha * 0.78})`);
        duskGrad.addColorStop(0.48, `rgba(225, 29, 72, ${alpha * 0.48})`);
        duskGrad.addColorStop(1, `rgba(249, 115, 22, ${Math.min(0.88, alpha * 0.95)})`);
        ctx.fillStyle = duskGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        ctx.globalCompositeOperation = 'screen';
        const horizonGlow = ctx.createRadialGradient(
          viewW * 0.5,
          viewH * 0.95,
          16,
          viewW * 0.5,
          viewH * 0.95,
          Math.max(viewW, viewH) * 0.7
        );
        horizonGlow.addColorStop(0, `rgba(253, 186, 116, ${alpha * 0.52})`);
        horizonGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
        ctx.fillStyle = horizonGlow;
        ctx.fillRect(0, 0, viewW, viewH);
      } else {
        const compositeMap: Record<TintBlendMode, GlobalCompositeOperation> = {
          normal: 'source-over',
          screen: 'screen',
          lighter: 'lighter',
          multiply: 'multiply',
        };
        ctx.globalCompositeOperation = compositeMap[this.tintBlendMode] ?? 'source-over';
        ctx.fillStyle = this.tintColor;
        ctx.globalAlpha = alpha;
        ctx.fillRect(0, 0, viewW, viewH);
      }
      ctx.restore();
    }

    // Impact / magic flash
    if (this.flashAlpha > 0.01) {
      const fade = 1 - Math.min(1, this.flashAge / this.flashDuration);
      if (fade > 0.01) {
        ctx.save();
        ctx.fillStyle = this.flashColor;
        ctx.globalAlpha = this.flashAlpha * fade;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }
    }

    // Transfer map transition
    if (this.transferFx.active) {
      const p = Math.min(1, this.transferFx.elapsed / this.transferFx.duration);
      // 0 -> 0.5 closes/obscures; 0.5 -> 1 opens/reveals
      const cover = p < 0.5 ? p * 2 : (1 - p) * 2;
      ctx.save();
      switch (this.transferFx.style) {
        case 'fade_black':
        case 'fade_white': {
          ctx.fillStyle =
            this.transferFx.style === 'fade_white' ? '#ffffff' : this.transferFx.color;
          ctx.globalAlpha = Math.max(0, Math.min(1, cover));
          ctx.fillRect(0, 0, viewW, viewH);
          break;
        }
        case 'portal_flash': {
          const grad = ctx.createRadialGradient(
            viewW * 0.5,
            viewH * 0.5,
            10,
            viewW * 0.5,
            viewH * 0.5,
            Math.hypot(viewW, viewH) * 0.65
          );
          grad.addColorStop(0, '#ecfeff');
          grad.addColorStop(0.5, '#22d3ee');
          grad.addColorStop(1, this.transferFx.color);
          ctx.fillStyle = grad;
          ctx.globalAlpha = Math.max(0, Math.min(1, cover));
          ctx.fillRect(0, 0, viewW, viewH);
          break;
        }
        case 'pixel_wipe': {
          const cols = 16;
          const colW = Math.ceil(viewW / cols);
          ctx.fillStyle = this.transferFx.color;
          for (let c = 0; c < cols; c++) {
            const stagger = (c / cols) * 0.35;
            const local = Math.max(0, Math.min(1, (cover - stagger * 0.4) / 0.72));
            const h = viewH * local;
            ctx.fillRect(c * colW, 0, colW + 1, h);
          }
          break;
        }
        case 'iris_vortex': {
          const maxR = Math.hypot(viewW * 0.5, viewH * 0.5) + 16;
          const holeR = Math.max(2, maxR * (1 - cover));
          ctx.fillStyle = this.transferFx.color;
          ctx.beginPath();
          ctx.rect(0, 0, viewW, viewH);
          ctx.arc(viewW * 0.5, viewH * 0.5, holeR, 0, Math.PI * 2, true);
          ctx.fill();

          if (holeR > 4 && holeR < maxR - 8) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(viewW * 0.5, viewH * 0.5, holeR, 0, Math.PI * 2);
            ctx.stroke();
          }
          break;
        }
        default:
          break;
      }
      ctx.restore();
    }
  }
}
