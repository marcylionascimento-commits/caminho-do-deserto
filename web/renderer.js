// Lightweight 60 FPS Canvas 2D renderer delegating to ChibiRenderer & BiblicalParallax.
// Preserves mobile elevated ground line, pooled particles, screen shake, and clearEffects().

(() => {
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 540;
  const LOGICAL_GROUND_Y = 440;
  const MAX_PARTICLES = 120;
  const INK = '#24130f';

  const PROJ_ANOINTING_WAVE = 0;
  const PROJ_SLING_STONE = 1;
  const PROJ_ANOINTED_STONE = 2;
  const PROJ_ENEMY_JAVELIN = 3;
  const PROJ_BOSS_WAVE = 4;
  const PROJ_BOSS_SPEAR = 5;
  const PROJ_FALLING_ROCK = 6;
  const PROJ_SMOOTH_STONE = 7;

  // Polyfill CanvasRenderingContext2D.prototype.roundRect for older mobile WebViews
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      const rr = Math.min(Array.isArray(r) ? r[0] : (r || 0), Math.abs(w) / 2, Math.abs(h) / 2);
      this.moveTo(x + rr, y);
      this.arcTo(x + w, y, x + w, y + h, rr);
      this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr);
      this.arcTo(x, y, x + w, y, rr);
      this.closePath();
      return this;
    };
  }

  class DesertRenderer {
    constructor(canvas, reducedMotion) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.reducedMotion = Boolean(reducedMotion);
      this.width = LOGICAL_WIDTH;
      this.height = LOGICAL_HEIGHT;
      this.groundY = LOGICAL_GROUND_Y;
      this.shakeTime = 0;
      this.shakeAmp = 0;
      this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
        active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.4, size: 3, color: '#f5d79b',
      }));
      this.resize();
    }

    setReducedMotion(flag) {
      this.reducedMotion = Boolean(flag);
      if (this.reducedMotion) {
        this.shakeTime = 0;
        this.shakeAmp = 0;
      }
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(320, Math.round(rect.width || LOGICAL_WIDTH));
      const cssH = Math.max(200, Math.round(rect.height || LOGICAL_HEIGHT));
      this.canvas.width = Math.round(cssW * dpr);
      this.canvas.height = Math.round(cssH * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cssW = cssW;
      this.cssH = cssH;

      // Mobile ergonomic ground line: keeps David above touch controls
      const isCoarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      const isNarrow = cssW < 760 || cssH < 460;
      const aspect = cssW / Math.max(1, cssH);
      this.scale = cssW / LOGICAL_WIDTH;
      if (isCoarse || isNarrow) {
        const targetScreenGround = aspect > 1.25 ? cssH * 0.68 : cssH * 0.66;
        this.viewOffsetY = targetScreenGround - LOGICAL_GROUND_Y * this.scale;
      } else {
        this.scale = Math.min(cssW / LOGICAL_WIDTH, cssH / LOGICAL_HEIGHT);
        this.viewOffsetY = (cssH - LOGICAL_HEIGHT * this.scale) * 0.5;
      }
      this.viewOffsetX = (cssW - LOGICAL_WIDTH * this.scale) * 0.5;
    }

    triggerShake(amp, duration) {
      if (this.reducedMotion) return;
      this.shakeAmp = Math.max(this.shakeAmp, amp);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    clearEffects() {
      this.shakeTime = 0;
      this.shakeAmp = 0;
      for (let i = 0; i < this.particles.length; i++) {
        this.particles[i].active = false;
      }
    }

    spawnBurst(x, y, count, color, speed, upBias) {
      if (this.reducedMotion) return;
      let left = count;
      for (let i = 0; i < this.particles.length && left > 0; i++) {
        const p = this.particles[i];
        if (!p.active) {
          const ang = -Math.PI * Math.random() - (upBias ? 0.15 : 0);
          const mag = (0.4 + Math.random() * 0.8) * (speed || 110);
          p.active = true;
          p.x = x + (Math.random() - 0.5) * 14;
          p.y = y + (Math.random() - 0.5) * 10;
          p.vx = Math.cos(ang) * mag;
          p.vy = Math.sin(ang) * mag - (upBias ? 60 : 10);
          p.maxLife = 0.25 + Math.random() * 0.35;
          p.life = p.maxLife;
          p.size = 2.5 + Math.random() * 3.5;
          p.color = color || '#f5d79b';
          left--;
        }
      }
    }

    spawnDust(x, y, dir, isCamel) {
      this.spawnBurst(x - dir * 8, y - 3, isCamel ? 5 : 2, '#e2be84', isCamel ? 95 : 55, false);
    }

    spawnWaterBurst(x, y) {
      this.spawnBurst(x, y, 10, '#6ed8f2', 120, true);
    }

    spawnSmoothStoneBurst(x, y) {
      this.spawnBurst(x, y, 16, '#a8f4ff', 175, true);
      this.spawnBurst(x, y, 8, '#ffe690', 140, true);
    }

    spawnArmorBurst(x, y) {
      this.spawnBurst(x, y, 14, '#f2c769', 150, true);
    }

    spawnSparks(x, y, color) {
      this.spawnBurst(x, y, 8, color || '#ffe082', 180, true);
    }

    spawnAltarBurst(x, y) {
      this.spawnBurst(x, y - 24, 18, '#ffd468', 155, true);
    }

    updateEffects(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeAmp = 0;
      }
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    }

    drawProjectiles(ctx, snapshot) {
      const t = snapshot.worldTime || 0;
      for (let i = 0; i < snapshot.waves.length; i++) {
        const w = snapshot.waves[i];
        if (!w || w.active !== 1) continue;

        ctx.save();
        if (w.kind === PROJ_ANOINTING_WAVE) {
          const dir = w.vx >= 0 ? 1 : -1;
          ctx.translate(w.x, w.y);
          ctx.scale(dir, 1);
          const g = ctx.createRadialGradient(0, 0, 4, 0, 0, w.radius * 1.1);
          g.addColorStop(0, 'rgba(255, 246, 184, 0.92)');
          g.addColorStop(0.55, 'rgba(241, 180, 68, 0.72)');
          g.addColorStop(1, 'rgba(241, 148, 42, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, w.radius * 1.1, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#fff8cf';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-8, 0, w.radius * 0.78, -0.95, 0.95);
          ctx.stroke();
        } else if (w.kind === PROJ_SMOOTH_STONE) {
          ctx.translate(w.x, w.y);
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 28);
          g.addColorStop(0, 'rgba(190, 250, 255, 0.95)');
          g.addColorStop(0.5, 'rgba(104, 218, 255, 0.55)');
          g.addColorStop(1, 'rgba(104, 218, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#e0faff';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 7.5, Math.atan2(w.vy, w.vx), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (w.kind === PROJ_ANOINTED_STONE) {
          ctx.translate(w.x, w.y);
          const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
          g.addColorStop(0, 'rgba(255, 242, 168, 0.95)');
          g.addColorStop(1, 'rgba(241, 180, 68, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffe590';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(0, 0, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (w.kind === PROJ_SLING_STONE) {
          ctx.fillStyle = '#e3d2b6';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(w.x, w.y, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (w.kind === PROJ_ENEMY_JAVELIN) {
          ctx.translate(w.x, w.y);
          ctx.rotate(Math.atan2(w.vy, w.vx));
          ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
          ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(12, 0); ctx.stroke();
          ctx.strokeStyle = '#d94f3c'; ctx.lineWidth = 2.4; ctx.stroke();
          ctx.fillStyle = '#fff0d4';
          ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(19, 0); ctx.lineTo(10, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (w.kind === PROJ_BOSS_SPEAR) {
          ctx.translate(w.x, w.y);
          ctx.rotate(Math.atan2(w.vy, w.vx));
          ctx.strokeStyle = INK; ctx.lineWidth = 8;
          ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(30, 0); ctx.stroke();
          ctx.strokeStyle = '#7e522d'; ctx.lineWidth = 4.2; ctx.stroke();
          ctx.fillStyle = '#ffe28a';
          ctx.beginPath(); ctx.moveTo(28, -7); ctx.lineTo(48, 0); ctx.lineTo(28, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (w.kind === PROJ_FALLING_ROCK) {
          // Ground warning shadow for readability!
          const heightRatio = Math.max(0.25, Math.min(1, (this.groundY - w.y) / 400));
          ctx.fillStyle = `rgba(36, 19, 15, ${0.42 * (1.2 - heightRatio)})`;
          ctx.beginPath();
          ctx.ellipse(w.x, this.groundY + 1, 20 * (1.15 - heightRatio * 0.4), 5, 0, 0, Math.PI * 2);
          ctx.fill();
          // Falling boulder
          ctx.translate(w.x, w.y);
          ctx.rotate(t * 5 + i);
          ctx.fillStyle = '#856b52';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-14, -10); ctx.lineTo(4, -16); ctx.lineTo(16, -4); ctx.lineTo(10, 14); ctx.lineTo(-10, 12);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#b49777';
          ctx.beginPath(); ctx.arc(-4, -5, 5, 0, Math.PI * 2); ctx.fill();
        } else if (w.kind === PROJ_BOSS_WAVE) {
          ctx.translate(w.x, w.y);
          ctx.fillStyle = '#d94f3c';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 12, w.radius, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#ffcb6b';
          ctx.beginPath();
          ctx.arc(0, 12, w.radius * 0.52, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawParticles(ctx) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        if (!p.active) continue;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    render(snapshot) {
      const ctx = this.ctx;
      const bp = window.CaminhoDeserto.BiblicalParallax;
      const chibi = window.CaminhoDeserto.ChibiRenderer;
      const cam = snapshot.cameraX || 0;

      ctx.save();
      // Fill outer margin (above/below logical viewport on tall/ultrawide mobile screens)
      ctx.fillStyle = snapshot.stageId === 1 ? '#6c5138' : '#3d251d';
      ctx.fillRect(0, 0, this.cssW, this.cssH);

      let sx = 0;
      let sy = 0;
      if (this.shakeTime > 0 && !this.reducedMotion) {
        sx = (Math.random() - 0.5) * this.shakeAmp * 2;
        sy = (Math.random() - 0.5) * this.shakeAmp * 2;
      }

      ctx.translate(this.viewOffsetX + sx, this.viewOffsetY + sy);
      ctx.scale(this.scale, this.scale);

      // Draw sky far above y=0 on portrait screens so there is zero seam
      if (bp) {
        ctx.save();
        ctx.fillStyle = snapshot.stageId === 1 ? '#5a8eb8' : (snapshot.stageId === 3 ? '#313654' : '#4f7a9e');
        ctx.fillRect(-100, -900, LOGICAL_WIDTH + 200, 910);
        bp.drawBackdrop(ctx, LOGICAL_WIDTH, LOGICAL_HEIGHT + 400, this.groundY, snapshot);
        ctx.restore();
      }

      // World space
      ctx.save();
      ctx.translate(-cam, 0);
      const camLeft = cam;
      const camRight = cam + LOGICAL_WIDTH;

      if (bp) {
        bp.drawPlatforms(ctx, snapshot, camLeft, camRight);
        bp.drawWorldLandmarks(ctx, snapshot, this.groundY);
        bp.drawHazards(ctx, snapshot, camLeft, camRight);
        bp.drawAltars(ctx, snapshot, camLeft, camRight);
        bp.drawPickups(ctx, snapshot, camLeft, camRight);
      }

      if (chibi) {
        for (let i = 0; i < snapshot.enemyCount; i++) {
          const e = snapshot.enemies[i];
          if (!e || e.active !== 1) continue;
          if (e.x < camLeft - 120 || e.x > camRight + 120) continue;
          if (e.kind === 3) {
            chibi.drawChibiGoliath(ctx, e, snapshot.worldTime, snapshot.bossPhase);
          } else {
            chibi.drawChibiEnemy(ctx, e, snapshot.worldTime);
          }
        }
        chibi.drawChibiDavid(ctx, snapshot.player, snapshot.worldTime, null);
      }

      this.drawProjectiles(ctx, snapshot);
      this.drawParticles(ctx);

      ctx.restore();
      ctx.restore();
    }
  }

  window.CaminhoDeserto = window.CaminhoDeserto || {};
  window.CaminhoDeserto.DesertRenderer = DesertRenderer;
})();
