// Canvas 2D renderer for Caminho do Deserto (Stage 1) & Vale de Elá (Stage 2).
// Pre-allocated particle ring buffers avoid per-frame GC allocations for locked 60 FPS.

(() => {
  if (
    typeof CanvasRenderingContext2D !== 'undefined' &&
    typeof CanvasRenderingContext2D.prototype.roundRect !== 'function'
  ) {
    CanvasRenderingContext2D.prototype.roundRect = function roundRect(x, y, w, h, radii) {
      const raw = Array.isArray(radii) ? radii[0] : radii;
      const r = Math.max(0, Math.min(Number(raw) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + r, y);
      this.lineTo(x + w - r, y);
      this.quadraticCurveTo(x + w, y, x + w, y + r);
      this.lineTo(x + w, y + h - r);
      this.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      this.lineTo(x + r, y + h);
      this.quadraticCurveTo(x, y + h, x, y + h - r);
      this.lineTo(x, y + r);
      this.quadraticCurveTo(x, y, x + r, y);
      this.closePath();
      return this;
    };
  }

  const LOGICAL_W = 960;
  const LOGICAL_H = 540;
  const LOGICAL_GROUND_Y = 440;
  const MAX_PARTICLES = 140;
  const MAX_MOTES = 36;

  const STAGE_CITY = 2;
  const STAGE_VALLEY = 3;
  const WEAPON_SLING = 1;
  const ATK_SLASH = 1;
  const ATK_CHARGE = 2;

  const ENEMY_SHIELD = 1;
  const ENEMY_ARCHER = 2;
  const ENEMY_GOLIATH = 3;

  const AI_TELEGRAPH = 1;
  const AI_ATTACK = 2;
  const AI_STAGGER = 4;
  const AI_SLAM_TELEGRAPH = 5;

  const PROJ_SLING_STONE = 1;
  const PROJ_ANOINTED_STONE = 2;
  const PROJ_ENEMY_JAVELIN = 3;
  const PROJ_BOSS_WAVE = 4;

  class DesertRenderer {
    constructor(canvas, reducedMotion = false) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.reducedMotion = reducedMotion;
      this.dpr = 1;
      this.viewScale = 1;
      this.offsetX = 0;
      this.offsetY = 0;
      this.shakeTime = 0;
      this.shakeAmp = 0;

      this.particles = new Array(MAX_PARTICLES);
      for (let i = 0; i < MAX_PARTICLES; i += 1) {
        this.particles[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#f2ca8f', grav: 90 };
      }
      this.pCursor = 0;

      this.motes = new Array(MAX_MOTES);
      for (let i = 0; i < MAX_MOTES; i += 1) {
        const r1 = ((i * 9301 + 49297) % 233280) / 233280;
        const r2 = ((i * 4231 + 1723) % 997) / 997;
        const r3 = ((i * 7919 + 313) % 991) / 991;
        this.motes[i] = {
          x: r1 * (LOGICAL_W + 460),
          y: 64 + r2 * 390,
          r: 1.1 + r3 * 2.1,
          speed: 24 + r3 * 46,
          alpha: 0.16 + r2 * 0.28,
          phase: r1 * Math.PI * 2,
        };
      }

      this.resize();
    }

    setReducedMotion(flag) {
      this.reducedMotion = flag;
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const cssW = Math.max(1, rect.width);
      const cssH = Math.max(1, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(cssW * this.dpr);
      this.canvas.height = Math.round(cssH * this.dpr);

      const touchActive =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(pointer: coarse), (max-width: 900px)').matches;

      if (touchActive) {
        if (cssW > cssH) {
          this.viewScale = cssH / 615;
          this.offsetY = cssH * 0.68 - LOGICAL_GROUND_Y * this.viewScale;
          this.offsetX = Math.min(0, (cssW - LOGICAL_W * this.viewScale) * 0.5);
        } else {
          this.viewScale = cssH / 630;
          this.offsetY = cssH * 0.66 - LOGICAL_GROUND_Y * this.viewScale;
          this.offsetX = Math.min(0, (cssW - LOGICAL_W * this.viewScale) * 0.25);
        }
      } else {
        const scaleX = cssW / LOGICAL_W;
        const scaleY = cssH / LOGICAL_H;
        this.viewScale = Math.max(scaleX, scaleY);
        this.offsetX = (cssW - LOGICAL_W * this.viewScale) * 0.5;
        this.offsetY = (cssH - LOGICAL_H * this.viewScale) * 0.62;
      }
    }

    shake(amp, duration) {
      if (this.reducedMotion) return;
      this.shakeAmp = Math.max(this.shakeAmp, amp);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    spawn(x, y, vx, vy, size, life, color, grav = 90) {
      const p = this.particles[this.pCursor];
      this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.life = life;
      p.maxLife = life;
      p.color = color;
      p.grav = grav;
    }

    burst(x, y, count, colorA, colorB, speed = 130, sizeBase = 3.5, grav = 140) {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const spd = (0.35 + Math.random() * 0.75) * speed;
        this.spawn(
          x + (Math.random() - 0.5) * 14,
          y + (Math.random() - 0.5) * 14,
          Math.cos(a) * spd,
          Math.sin(a) * spd - 25,
          sizeBase + Math.random() * 3.5,
          0.32 + Math.random() * 0.34,
          i % 2 === 0 ? colorA : colorB,
          grav
        );
      }
    }

    puffSand(x, y, count = 3) {
      for (let i = 0; i < count; i += 1) {
        this.spawn(
          x + (Math.random() - 0.5) * 18,
          y - 2,
          (Math.random() - 0.5) * 70,
          -18 - Math.random() * 44,
          3 + Math.random() * 4,
          0.32 + Math.random() * 0.22,
          i % 2 === 0 ? '#f1ca8e' : '#dfb06d',
          60
        );
      }
    }

    burstGallopDust(x, y) {
      if (this.reducedMotion) return;
      for (let i = 0; i < 6; i += 1) {
        this.spawn(
          x - 16 + (Math.random() - 0.5) * 34,
          y - 3,
          -95 - Math.random() * 120,
          -26 - Math.random() * 68,
          4 + Math.random() * 5.5,
          0.38 + Math.random() * 0.24,
          i % 2 === 0 ? '#f0c684' : '#c9884c',
          80
        );
      }
    }

    updateEffects(dt, snap) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeAmp = 0;
      }

      const motionScale = this.reducedMotion ? 0 : 1;
      for (let i = 0; i < MAX_MOTES; i += 1) {
        const m = this.motes[i];
        m.x -= m.speed * dt * motionScale;
        m.y += Math.sin(snap.worldTime * 1.3 + m.phase) * 5 * dt * motionScale;
        if (m.x < -20) m.x = LOGICAL_W + 440;
      }

      const chargeNeed = snap.player.weaponKind === WEAPON_SLING ? 0.34 : 0.38;
      const stamNeed = snap.player.weaponKind === WEAPON_SLING ? 24 : 32;
      if (
        snap.phase === 1 &&
        snap.player.attackState === ATK_CHARGE &&
        snap.player.chargeTime >= chargeNeed &&
        snap.player.stamina >= stamNeed &&
        Math.random() < 0.65
      ) {
        this.spawn(
          snap.player.x + (Math.random() - 0.5) * 34,
          snap.player.y - 12 - Math.random() * 42,
          (Math.random() - 0.5) * 35,
          -40 - Math.random() * 55,
          2 + Math.random() * 2.5,
          0.35 + Math.random() * 0.2,
          '#ffe69a',
          -30
        );
      }

      for (let i = 0; i < snap.altarCount; i += 1) {
        const a = snap.altars[i];
        if (a.activated === 1 && Math.random() < 0.24) {
          this.spawn(
            a.x + (Math.random() - 0.5) * 20,
            a.y - 44,
            (Math.random() - 0.5) * 22,
            -38 - Math.random() * 40,
            2 + Math.random() * 2.2,
            0.55 + Math.random() * 0.35,
            Math.random() < 0.5 ? '#ffe394' : '#f2934b',
            -28
          );
        }
      }

      for (let i = 0; i < MAX_PARTICLES; i += 1) {
        const p = this.particles[i];
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += p.grav * dt;
        p.vx *= 0.96;
      }
    }

    render(snap) {
      const ctx = this.ctx;
      ctx.save();
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      let sx = 0;
      let sy = 0;
      if (!this.reducedMotion && this.shakeTime > 0) {
        const decay = Math.min(1, this.shakeTime / 0.25);
        sx = (Math.random() - 0.5) * 2 * this.shakeAmp * decay;
        sy = (Math.random() - 0.5) * 1.4 * this.shakeAmp * decay;
      }

      ctx.translate(this.offsetX + sx, this.offsetY + sy);
      ctx.scale(this.viewScale, this.viewScale);

      const isCity = snap.stageId === STAGE_CITY;
      const isValley = snap.stageId === STAGE_VALLEY;
      const cityArt = window.CaminhoDeserto && window.CaminhoDeserto.AncientCityArt;
      const cam = snap.cameraX;
      const parallax = this.reducedMotion ? 0 : cam;

      this.drawSky(ctx, snap.worldTime, parallax, isValley);
      if (isValley) {
        this.drawValleyRidges(ctx, parallax * 0.1);
        this.drawDunes(ctx, parallax * 0.22, 396, 36, '#87332f', '#ba583c', 0.8);
        this.drawPalms(ctx, parallax * 0.26);
        this.drawDunes(ctx, parallax * 0.42, 426, 22, '#a94f35', '#de864b', 2.4);
      } else if (isCity && cityArt) {
        cityArt.drawAncientCityParallax(ctx, snap.worldTime, parallax, this.reducedMotion);
      } else {
        this.drawPyramids(ctx, parallax * 0.08);
        this.drawDunes(ctx, parallax * 0.2, 392, 34, '#b85c38', '#cf7745', 0.5);
        this.drawPalms(ctx, parallax * 0.24);
        this.drawDunes(ctx, parallax * 0.42, 424, 22, '#d27e43', '#e4a35d', 2.1);
      }

      ctx.save();
      ctx.translate(-cam, 0);

      // Subtle shimmering brook inside Stage 3 ravines
      if (isValley) {
        ctx.fillStyle = 'rgba(72, 159, 176, 0.35)';
        ctx.fillRect(cam - 400, 488, LOGICAL_W + 960, 320);
      }

      this.drawPlatforms(ctx, snap, cam, isValley);
      this.drawHazards(ctx, snap, cam);
      this.drawAltars(ctx, snap, cam);
      if (snap.stageId === 1 && cityArt) {
        cityArt.drawOasis(ctx, snap, cam, this.reducedMotion);
      } else if (isCity && cityArt) {
        cityArt.drawIsraelCamp(ctx, snap, this.reducedMotion);
      } else {
        this.drawGoalCamp(ctx, snap);
      }
      this.drawWaters(ctx, snap, cam);
      this.drawEnemies(ctx, snap, cam);
      this.drawDavid(ctx, snap);
      this.drawWaves(ctx, snap);
      this.drawWorldParticles(ctx);

      ctx.restore();
      this.drawMotes(ctx);

      ctx.restore();
    }

    drawSky(ctx, worldTime, scroll, isValley) {
      const sky = ctx.createLinearGradient(0, -140, 0, 470);
      if (isValley) {
        sky.addColorStop(0, '#241426');
        sky.addColorStop(0.28, '#5f2232');
        sky.addColorStop(0.58, '#ab3c30');
        sky.addColorStop(0.84, '#df7c47');
        sky.addColorStop(1, '#f7c177');
      } else {
        sky.addColorStop(0, '#321b2d');
        sky.addColorStop(0.28, '#6e303c');
        sky.addColorStop(0.58, '#c55b3c');
        sky.addColorStop(0.84, '#ee9b57');
        sky.addColorStop(1, '#f8d38e');
      }
      ctx.fillStyle = sky;
      ctx.fillRect(-400, -180, LOGICAL_W + 960, LOGICAL_H + 460);

      const sunX = isValley ? 640 : 685;
      const sunY = isValley ? 242 : 216;
      const pulse = this.reducedMotion ? 0 : Math.sin(worldTime * 0.65) * 4;
      const halo = ctx.createRadialGradient(sunX, sunY, 34, sunX, sunY, 215 + pulse);
      halo.addColorStop(0, isValley ? 'rgba(255, 224, 168, 0.52)' : 'rgba(255, 244, 206, 0.5)');
      halo.addColorStop(0.4, isValley ? 'rgba(232, 118, 62, 0.24)' : 'rgba(250, 187, 102, 0.22)');
      halo.addColorStop(1, 'rgba(238, 128, 66, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 215 + pulse, 0, Math.PI * 2);
      ctx.fill();

      const disk = ctx.createLinearGradient(sunX, sunY - 64, sunX, sunY + 64);
      disk.addColorStop(0, '#fff0c4');
      disk.addColorStop(0.65, isValley ? '#f5a55b' : '#f9d483');
      disk.addColorStop(1, isValley ? '#dc6a42' : '#f09f56');
      ctx.fillStyle = disk;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
      ctx.fill();

      const drift = this.reducedMotion ? 0 : worldTime * 5 + scroll * 0.025;
      this.drawCloud(ctx, ((220 - drift * 0.6) % 1680 + 1680) % 1680 - 200, 108, 114, 18, 0.15);
      this.drawCloud(ctx, ((680 - drift * 0.45) % 1680 + 1680) % 1680 - 200, 78, 148, 16, 0.14);
      this.drawCloud(ctx, ((1160 - drift * 0.8) % 1680 + 1680) % 1680 - 200, 152, 92, 13, 0.16);
    }

    drawCloud(ctx, x, y, w, h, alpha) {
      ctx.fillStyle = `rgba(255, 224, 178, ${alpha})`;
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.5, h * 0.55, 0, 0, Math.PI * 2);
      ctx.ellipse(x - w * 0.25, y + 3, w * 0.28, h * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(x + w * 0.24, y + 2, w * 0.3, h * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawValleyRidges(ctx, offset) {
      const span = 1280;
      const baseShift = -((offset % span) + span) % span;
      ctx.fillStyle = '#53202d';
      for (let rep = -1; rep < 3; rep += 1) {
        const ox = baseShift + rep * span;
        ctx.beginPath();
        ctx.moveTo(ox - 60, 440);
        ctx.lineTo(ox + 90, 290);
        ctx.lineTo(ox + 260, 315);
        ctx.lineTo(ox + 420, 240);
        ctx.lineTo(ox + 600, 330);
        ctx.lineTo(ox + 770, 265);
        ctx.lineTo(ox + 950, 318);
        ctx.lineTo(ox + 1140, 250);
        ctx.lineTo(ox + 1320, 440);
        ctx.closePath();
        ctx.fill();
      }
      // Faint distant pyramid on far horizon
      const px = baseShift + 520;
      this.drawPyramid(ctx, px, 410, 150, 86, '#481b28', '#96423a');
    }

    drawPyramids(ctx, offset) {
      const span = 1280;
      const baseShift = -((offset % span) + span) % span;
      const baseY = 412;
      for (let rep = -1; rep < 3; rep += 1) {
        const ox = baseShift + rep * span;
        this.drawPyramid(ctx, ox + 280, baseY, 310, 176, '#6f3235', '#d57b4a');
        this.drawPyramid(ctx, ox + 510, baseY, 240, 136, '#632c33', '#c86e44');
        this.drawPyramid(ctx, ox + 980, baseY, 176, 98, '#5a2831', '#bc6440');
        ctx.fillStyle = '#652d34';
        ctx.beginPath();
        ctx.moveTo(ox + 805, baseY);
        ctx.lineTo(ox + 811, baseY - 46);
        ctx.lineTo(ox + 816, baseY - 54);
        ctx.lineTo(ox + 821, baseY - 46);
        ctx.lineTo(ox + 827, baseY);
        ctx.closePath();
        ctx.fill();
      }
    }

    drawPyramid(ctx, cx, baseY, w, h, shade, lit) {
      const half = w * 0.5;
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.moveTo(cx - half, baseY);
      ctx.lineTo(cx, baseY - h);
      ctx.lineTo(cx + w * 0.08, baseY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = lit;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - h);
      ctx.lineTo(cx + half, baseY);
      ctx.lineTo(cx + w * 0.08, baseY);
      ctx.closePath();
      ctx.fill();
    }

    drawDunes(ctx, offset, baseY, amp, color, rim, phase) {
      const step = 48;
      ctx.beginPath();
      ctx.moveTo(-400, LOGICAL_H + 380);
      for (let x = -400; x <= LOGICAL_W + 640; x += step) {
        const wx = x + offset;
        const h = Math.sin(wx * 0.0062 + phase) * amp + Math.sin(wx * 0.0135 - phase * 0.7) * (amp * 0.35);
        ctx.lineTo(x, baseY + h);
      }
      ctx.lineTo(LOGICAL_W + 640, LOGICAL_H + 380);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      ctx.beginPath();
      for (let x = -400; x <= LOGICAL_W + 640; x += step) {
        const wx = x + offset;
        const h = Math.sin(wx * 0.0062 + phase) * amp + Math.sin(wx * 0.0135 - phase * 0.7) * (amp * 0.35);
        if (x === -400) ctx.moveTo(x, baseY + h);
        else ctx.lineTo(x, baseY + h);
      }
      ctx.strokeStyle = rim;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.42;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    drawPalms(ctx, offset) {
      const span = 1280;
      const baseShift = -((offset % span) + span) % span;
      const baseY = 408;
      const spots = [
        { x: 120, h: 48, lean: -7 },
        { x: 152, h: 36, lean: 6 },
        { x: 760, h: 44, lean: 8 },
      ];
      ctx.strokeStyle = '#6f2e2d';
      ctx.lineCap = 'round';
      for (let rep = -1; rep < 3; rep += 1) {
        const ox = baseShift + rep * span;
        for (let i = 0; i < spots.length; i += 1) {
          const p = spots[i];
          const tx = ox + p.x;
          const topX = tx + p.lean;
          const topY = baseY - p.h;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(tx, baseY + 12);
          ctx.quadraticCurveTo(tx + p.lean * 0.25, baseY - p.h * 0.5, topX, topY);
          ctx.stroke();
          ctx.lineWidth = 2;
          for (let f = -2; f <= 2; f += 1) {
            const ang = -Math.PI * 0.5 + f * 0.55;
            ctx.beginPath();
            ctx.moveTo(topX, topY);
            ctx.quadraticCurveTo(
              topX + Math.cos(ang) * 14,
              topY + Math.sin(ang) * 9 - 2,
              topX + Math.cos(ang) * 24,
              topY + Math.sin(ang) * 14 + 8
            );
            ctx.stroke();
          }
        }
      }
    }

    drawPlatforms(ctx, snap, cam, isValley) {
      const topCol = isValley ? '#e6a870' : '#efc079';
      const midCol = isValley ? '#b86842' : '#d9934d';
      const botCol = isValley ? '#6b2f24' : '#8c4427';
      const rimCol = isValley ? '#f8d29c' : '#fae1ae';

      for (let i = 0; i < snap.platformCount; i += 1) {
        const p = snap.platforms[i];
        if (p.x + p.w < cam - 520 || p.x > cam + LOGICAL_W + 560) continue;

        if (p.kind === 0) {
          const isLeftEdge = p.x <= 1;
          const isRightEdge = p.x + p.w >= (snap.stageId === STAGE_CITY ? 5300 : 4200);
          const drawX = isLeftEdge ? p.x - 360 : p.x;
          const drawW = p.w + (isLeftEdge ? 360 : 0) + (isRightEdge ? 520 : 0);
          const drawH = p.h + 260;

          const g = ctx.createLinearGradient(0, p.y, 0, p.y + 320);
          g.addColorStop(0, topCol);
          g.addColorStop(0.16, midCol);
          g.addColorStop(0.55, botCol);
          g.addColorStop(1, isValley ? '#3b1817' : '#4a2016');
          ctx.fillStyle = g;
          ctx.fillRect(drawX, p.y, drawW, drawH);

          ctx.fillStyle = rimCol;
          ctx.fillRect(drawX, p.y, drawW, 4);

          ctx.fillStyle = 'rgba(58, 22, 16, 0.36)';
          if (!isLeftEdge) ctx.fillRect(p.x, p.y + 4, 8, drawH);
          if (!isRightEdge) ctx.fillRect(p.x + p.w - 8, p.y + 4, 8, drawH);

          ctx.fillStyle = 'rgba(118, 56, 30, 0.22)';
          for (let sx = drawX + 28; sx < drawX + drawW - 30; sx += 96) {
            ctx.fillRect(sx, p.y + 22, 42, 3);
            ctx.fillRect(sx + 26, p.y + 44, 28, 3);
            ctx.fillRect(sx + 10, p.y + 78, 50, 3);
            ctx.fillRect(sx + 34, p.y + 118, 36, 3);
          }
        } else {
          ctx.fillStyle = 'rgba(58, 24, 14, 0.28)';
          ctx.beginPath();
          ctx.roundRect(p.x + 4, p.y + 5, p.w, p.h, 6);
          ctx.fill();

          const g = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
          g.addColorStop(0, isValley ? '#cf8354' : '#e3a562');
          g.addColorStop(1, isValley ? '#733528' : '#8f4729');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.roundRect(p.x, p.y, p.w, p.h, 6);
          ctx.fill();

          ctx.fillStyle = rimCol;
          ctx.fillRect(p.x + 4, p.y + 1, p.w - 8, 4);

          ctx.strokeStyle = 'rgba(78, 34, 18, 0.35)';
          ctx.lineWidth = 1.5;
          for (let bx = p.x + 44; bx < p.x + p.w - 16; bx += 44) {
            ctx.beginPath();
            ctx.moveTo(bx, p.y + 5);
            ctx.lineTo(bx, p.y + p.h - 2);
            ctx.stroke();
          }
        }
      }
    }

    drawHazards(ctx, snap, cam) {
      const cityArt = snap.stageId === STAGE_CITY && window.CaminhoDeserto && window.CaminhoDeserto.AncientCityArt;
      for (let i = 0; i < snap.hazardCount; i += 1) {
        const h = snap.hazards[i];
        if (h.active === 0 || h.x + h.w < cam - 320 || h.x > cam + LOGICAL_W + 560) continue;
        if (cityArt) {
          cityArt.drawBarricadeHazard(ctx, h);
          continue;
        }
        const count = Math.max(3, Math.floor(h.w / 16));
        const step = h.w / count;
        for (let k = 0; k < count; k += 1) {
          const sx = h.x + k * step + step * 0.5;
          ctx.fillStyle = '#47251d';
          ctx.beginPath();
          ctx.moveTo(sx - step * 0.38, h.y + h.h);
          ctx.lineTo(sx, h.y);
          ctx.lineTo(sx + step * 0.38, h.y + h.h);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#c48358';
          ctx.beginPath();
          ctx.moveTo(sx, h.y);
          ctx.lineTo(sx + step * 0.32, h.y + h.h);
          ctx.lineTo(sx + step * 0.04, h.y + h.h);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    drawAltars(ctx, snap, cam) {
      for (let i = 0; i < snap.altarCount; i += 1) {
        const a = snap.altars[i];
        if (a.active === 0 || a.x < cam - 320 || a.x > cam + LOGICAL_W + 560) continue;
        const x = a.x;
        const y = a.y;

        if (a.activated === 1) {
          const boost = a.glow_timer > 0 ? 1 + a.glow_timer * 0.35 : 1;
          const aura = ctx.createRadialGradient(x, y - 48, 8, x, y - 48, 86 * boost);
          aura.addColorStop(0, 'rgba(255, 224, 130, 0.55)');
          aura.addColorStop(0.55, 'rgba(238, 150, 62, 0.18)');
          aura.addColorStop(1, 'rgba(238, 120, 44, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(x, y - 48, 86 * boost, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = 'rgba(66, 28, 16, 0.32)';
        ctx.beginPath();
        ctx.ellipse(x, y + 2, 30, 6, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = a.activated === 1 ? '#8c6950' : '#6c5243';
        ctx.beginPath();
        ctx.roundRect(x - 24, y - 12, 48, 12, 3);
        ctx.fill();
        ctx.fillStyle = a.activated === 1 ? '#a47d60' : '#7d6150';
        ctx.beginPath();
        ctx.roundRect(x - 16, y - 34, 32, 22, 3);
        ctx.fill();
        ctx.fillStyle = a.activated === 1 ? '#cfa378' : '#967764';
        ctx.beginPath();
        ctx.roundRect(x - 20, y - 42, 40, 9, 3);
        ctx.fill();

        if (a.activated === 1) {
          const flick = this.reducedMotion ? 0 : Math.sin(snap.worldTime * 11 + i * 2) * 3.5;
          ctx.fillStyle = '#f08a38';
          ctx.beginPath();
          ctx.moveTo(x - 11, y - 42);
          ctx.quadraticCurveTo(x - 4, y - 68 + flick, x, y - 78 - flick);
          ctx.quadraticCurveTo(x + 4, y - 68 - flick, x + 11, y - 42);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#fff0b3';
          ctx.beginPath();
          ctx.moveTo(x - 5.5, y - 42);
          ctx.quadraticCurveTo(x, y - 60 + flick * 0.6, x, y - 66 - flick * 0.5);
          ctx.quadraticCurveTo(x + 3, y - 56, x + 5.5, y - 42);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    drawWaters(ctx, snap, cam) {
      for (let i = 0; i < snap.waterCount; i += 1) {
        const w = snap.waters[i];
        if (w.active === 0 || w.x < cam - 320 || w.x > cam + LOGICAL_W + 560) continue;
        const bob = this.reducedMotion ? 0 : Math.sin(snap.worldTime * 3.4 + w.bobPhase) * 4;
        const x = w.x;
        const y = w.y + bob;

        const glow = ctx.createRadialGradient(x, y, 4, x, y, 28);
        glow.addColorStop(0, 'rgba(116, 212, 224, 0.45)');
        glow.addColorStop(1, 'rgba(91, 176, 189, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#489fb0';
        ctx.beginPath();
        ctx.moveTo(x, y - 14);
        ctx.quadraticCurveTo(x + 12, y - 2, x + 10, y + 6);
        ctx.arc(x, y + 6, 10, 0, Math.PI, false);
        ctx.quadraticCurveTo(x - 12, y - 2, x, y - 14);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#bceff5';
        ctx.beginPath();
        ctx.ellipse(x - 3, y + 1, 2.8, 5, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawGoalCamp(ctx, snap) {
      const x = snap.goalX;
      const y = snap.goalY;
      const locked = snap.bossIndex >= 0 && snap.bossActive !== 2;

      if (!locked) {
        const beam = ctx.createLinearGradient(x, y - 220, x, y);
        beam.addColorStop(0, 'rgba(255, 228, 150, 0)');
        beam.addColorStop(1, 'rgba(255, 220, 130, 0.34)');
        ctx.fillStyle = beam;
        ctx.fillRect(x - 42, y - 220, 84, 220);
      }

      ctx.fillStyle = '#8b432b';
      ctx.beginPath();
      ctx.moveTo(x - 2, y);
      ctx.lineTo(x + 68, y - 92);
      ctx.lineTo(x + 140, y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#d49052';
      ctx.beginPath();
      ctx.moveTo(x + 68, y - 92);
      ctx.lineTo(x + 140, y);
      ctx.lineTo(x + 92, y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = locked ? '#4a322a' : '#744835';
      ctx.fillRect(x - 46, y - 116, 18, 116);
      ctx.fillRect(x + 28, y - 116, 18, 116);
      ctx.fillStyle = locked ? '#705042' : '#c9935f';
      ctx.beginPath();
      ctx.roundRect(x - 54, y - 130, 108, 18, 5);
      ctx.fill();

      if (!locked) {
        const wave = this.reducedMotion ? 0 : Math.sin(snap.worldTime * 3.8) * 6;
        ctx.fillStyle = '#f1c475';
        ctx.beginPath();
        ctx.moveTo(x - 30, y - 112);
        ctx.quadraticCurveTo(x - 10, y - 96 + wave, x + 30, y - 112);
        ctx.lineTo(x + 30, y - 104);
        ctx.quadraticCurveTo(x - 10, y - 88 + wave, x - 30, y - 104);
        ctx.closePath();
        ctx.fill();
      }
    }

    drawGoliath(ctx, e, worldTime) {
      const flash = e.hitFlash > 0;
      const stunned = e.aiState === AI_STAGGER;
      const slamTele = e.aiState === AI_SLAM_TELEGRAPH;
      const stride = stunned ? 0 : Math.sin(worldTime * 6.5) * (Math.abs(e.vx) > 5 ? 10 : 2);

      ctx.fillStyle = 'rgba(48, 18, 12, 0.38)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + 3, 40, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(e.x, e.y + (stunned ? 12 : 0));
      ctx.scale(e.facing, 1);
      if (stunned) ctx.rotate(-0.18);

      // Towering legs
      ctx.strokeStyle = '#2d1a16';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-14, -36);
      ctx.lineTo(-16 - stride, -4);
      ctx.moveTo(14, -36);
      ctx.lineTo(16 + stride, -4);
      ctx.stroke();

      // Bronze armored torso
      ctx.fillStyle = flash ? '#fff0cf' : '#6f422b';
      ctx.beginPath();
      ctx.roundRect(-28, -88, 56, 56, 12);
      ctx.fill();
      // Scale armor chest plate
      ctx.fillStyle = flash ? '#ffe2b3' : '#b27b43';
      ctx.beginPath();
      ctx.roundRect(-20, -80, 40, 34, 8);
      ctx.fill();
      // Crimson war sash
      ctx.fillStyle = '#9c2d23';
      ctx.fillRect(-26, -48, 52, 9);

      // Head & towering bronze helmet
      ctx.fillStyle = flash ? '#fff6e0' : '#a97450';
      ctx.beginPath();
      ctx.arc(2, -96, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b5e36';
      ctx.beginPath();
      ctx.arc(2, -98, 16.5, Math.PI * 0.9, Math.PI * 0.1, false);
      ctx.fill();
      // Tall crimson plume
      ctx.fillStyle = '#b9372a';
      ctx.beginPath();
      ctx.ellipse(-4, -116, 16, 7.5, -0.3, 0, Math.PI * 2);
      ctx.fill();

      // Giant weaver's beam spear
      const spearAngle = slamTele ? -1.45 : e.aiState === AI_TELEGRAPH ? -0.95 : e.aiState === AI_ATTACK ? 0.18 : -0.35;
      ctx.save();
      ctx.translate(18, -62);
      ctx.rotate(spearAngle);
      ctx.strokeStyle = '#3f2217';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(-24, 0);
      ctx.lineTo(54, 0);
      ctx.stroke();
      ctx.fillStyle = slamTele || e.aiState === AI_TELEGRAPH ? '#ffd68a' : '#d8ba92';
      ctx.beginPath();
      ctx.moveTo(50, -8);
      ctx.lineTo(74, 0);
      ctx.lineTo(50, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Massive bronze shoulder shield
      ctx.fillStyle = flash ? '#fff1cb' : '#7f512e';
      ctx.beginPath();
      ctx.roundRect(18, -82, 18, 66, 7);
      ctx.fill();
      ctx.fillStyle = '#d9a45f';
      ctx.fillRect(24, -76, 5, 54);
      ctx.restore();

      // Radiant spinning stun stars above Goliath when hit by Pedra Ungida
      if (stunned) {
        for (let s = 0; s < 3; s += 1) {
          const ang = worldTime * 5.2 + s * (Math.PI * 2 / 3);
          ctx.fillStyle = '#ffe99a';
          ctx.beginPath();
          ctx.arc(e.x + Math.cos(ang) * 26, e.y - 108 + Math.sin(ang) * 6, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    drawEnemies(ctx, snap, cam) {
      for (let i = 0; i < snap.enemyCount; i += 1) {
        const e = snap.enemies[i];
        if (e.active === 0 || e.x < cam - 320 || e.x > cam + LOGICAL_W + 560) continue;

        if (e.kind === ENEMY_GOLIATH) {
          this.drawGoliath(ctx, e, snap.worldTime);
          continue;
        }

        ctx.fillStyle = 'rgba(62, 24, 14, 0.32)';
        ctx.beginPath();
        ctx.ellipse(e.x, e.y + 2, 20, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const isShield = e.kind === ENEMY_SHIELD;
        const isArcher = e.kind === ENEMY_ARCHER;
        const flash = e.hitFlash > 0;
        const stride = e.aiState === AI_STAGGER ? 0 : Math.sin(snap.worldTime * 9 + i) * (Math.abs(e.vx) > 5 ? 7 : 1.5);

        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.scale(e.facing, 1);
        if (e.aiState === AI_STAGGER) ctx.rotate(-0.14);

        ctx.strokeStyle = '#2d1a16';
        ctx.lineWidth = 5.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, -18);
        ctx.lineTo(-8 - stride, -2);
        ctx.moveTo(6, -18);
        ctx.lineTo(8 + stride, -2);
        ctx.stroke();

        ctx.fillStyle = flash ? '#fff0cf' : isArcher ? '#4d3a3a' : isShield ? '#54352d' : '#66342b';
        ctx.beginPath();
        ctx.roundRect(isShield ? -16 : -13, -44, isShield ? 32 : 26, 28, 7);
        ctx.fill();

        ctx.fillStyle = flash ? '#ffe2b3' : isArcher ? '#c89b49' : '#a8362a';
        ctx.fillRect(isShield ? -15 : -12, -26, isShield ? 30 : 24, 6);

        ctx.fillStyle = flash ? '#fff6e0' : '#b47f5a';
        ctx.beginPath();
        ctx.arc(1, -50, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? '#fff0cf' : isArcher ? '#5a3a33' : '#7b5539';
        ctx.beginPath();
        ctx.arc(1, -52, 10.5, Math.PI, 0, false);
        ctx.fill();

        if (!isArcher) {
          ctx.fillStyle = '#a8362a';
          ctx.beginPath();
          ctx.ellipse(-2, -62, 10, 4.5, -0.25, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isArcher) {
          // Drawn bow / javelin telegraph
          ctx.strokeStyle = e.aiState === AI_TELEGRAPH ? '#ffd68a' : '#8b5e36';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(10, -32, 14, -Math.PI * 0.45, Math.PI * 0.45);
          ctx.stroke();
          if (e.aiState === AI_TELEGRAPH) {
            ctx.strokeStyle = '#ffe9b8';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(4, -32);
            ctx.lineTo(30, -32);
            ctx.stroke();
          }
        } else {
          const spearAngle = e.aiState === AI_TELEGRAPH ? -1.05 : e.aiState === AI_ATTACK ? 0.12 : -0.28;
          ctx.save();
          ctx.translate(8, -32);
          ctx.rotate(spearAngle);
          ctx.strokeStyle = '#4a2b1c';
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.moveTo(-10, 0);
          ctx.lineTo(30, 0);
          ctx.stroke();
          ctx.fillStyle = e.aiState === AI_TELEGRAPH ? '#ffd68a' : '#d2b48c';
          ctx.beginPath();
          ctx.moveTo(28, -4.5);
          ctx.lineTo(42, 0);
          ctx.lineTo(28, 4.5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        if (isShield) {
          ctx.fillStyle = flash ? '#fff1cb' : '#8b5e36';
          ctx.beginPath();
          ctx.roundRect(10, -48, 12, 42, 5);
          ctx.fill();
          ctx.fillStyle = '#d9a45f';
          ctx.fillRect(13, -44, 3, 34);
          ctx.strokeStyle = '#3b2416';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(10, -48, 12, 42, 5);
          ctx.stroke();
        }

        ctx.restore();

        if (e.hp < e.maxHp) {
          const bw = 38;
          const pct = Math.max(0, e.hp / e.maxHp);
          ctx.fillStyle = 'rgba(24, 12, 16, 0.72)';
          ctx.fillRect(e.x - bw * 0.5, e.y - 74, bw, 4.5);
          ctx.fillStyle = '#e06342';
          ctx.fillRect(e.x - bw * 0.5, e.y - 74, bw * pct, 4.5);
        }
      }
    }

    drawDavid(ctx, snap) {
      const p = snap.player;
      const isSling = p.weaponKind === WEAPON_SLING;
      const chargeNeed = isSling ? 0.34 : 0.38;
      const stamNeed = isSling ? 24 : 32;
      const chargePct = p.attackState === ATK_CHARGE ? Math.min(1, p.chargeTime / chargeNeed) : 0;
      const chargeReady = chargePct >= 1 && p.stamina >= stamNeed;
      const cityArt = window.CaminhoDeserto && window.CaminhoDeserto.AncientCityArt;

      const drawFigure = (c, isMounted) => {
        if (!isMounted) {
          c.fillStyle = 'rgba(62, 24, 14, 0.34)';
          c.beginPath();
          c.ellipse(p.x, p.y + 2, 17, 4.8, 0, 0, Math.PI * 2);
          c.fill();
        }

        if (chargePct > 0.12) {
          const ax = isMounted ? 0 : p.x;
          const ay = isMounted ? -28 : p.y - 28;
          const r = 24 + chargePct * 24 + (chargeReady && !this.reducedMotion ? Math.sin(snap.worldTime * 16) * 4 : 0);
          const aura = c.createRadialGradient(ax, ay, 6, ax, ay, r);
          aura.addColorStop(0, chargeReady ? 'rgba(255, 236, 150, 0.74)' : 'rgba(241, 196, 117, 0.32)');
          aura.addColorStop(1, 'rgba(241, 196, 117, 0)');
          c.fillStyle = aura;
          c.beginPath();
          c.arc(ax, ay, r, 0, Math.PI * 2);
          c.fill();
        }

        const blink = !isMounted && p.invulnTimer > 0 && Math.floor(snap.worldTime * 15) % 2 === 0;
        c.save();
        if (!isMounted) {
          c.translate(p.x, p.y);
          c.scale(p.facing * p.squashX, p.squashY);
        }
        if (blink) c.globalAlpha = 0.7;

        const stride = isMounted ? 4 : (p.onGround === 1 ? Math.sin(p.runCycle) * (Math.abs(p.vx) > 25 ? 9 : 1.2) : 7);
        const cloakFlow = Math.sin(snap.worldTime * 6.5) * 4 - Math.min(isMounted ? 18 : 10, Math.abs(p.vx) * 0.04);

        c.fillStyle = p.hitFlash > 0 ? '#fff1d6' : '#bf4e2e';
        c.beginPath();
        c.moveTo(-6, -40);
        c.quadraticCurveTo(-22 + cloakFlow * 0.6, -24, -18 + cloakFlow, -7);
        c.lineTo(-4, -12);
        c.closePath();
        c.fill();

        c.strokeStyle = '#3b241d';
        c.lineWidth = 4.8;
        c.lineCap = 'round';
        c.beginPath();
        if (!isMounted) {
          c.moveTo(-4, -18);
          c.lineTo(-6 - stride, -2);
          c.moveTo(5, -18);
          c.lineTo(7 + stride, -2);
        } else {
          c.moveTo(3, -18);
          c.lineTo(8 + stride * 0.4, -7);
        }
        c.stroke();

        c.fillStyle = p.hitFlash > 0 ? '#fff8ea' : '#f4e4c7';
        c.beginPath();
        c.roundRect(-11, -43, 22, 27, 6);
        c.fill();

        c.fillStyle = '#d9a452';
        c.fillRect(-11, -26, 22, 4.5);

        c.fillStyle = '#c88c63';
        c.beginPath();
        c.arc(1, -49, 9.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#382018';
        c.beginPath();
        c.arc(-1, -52, 9.8, Math.PI * 0.9, Math.PI * 2.05, false);
        c.fill();
        c.fillStyle = '#24130f';
        c.beginPath();
        c.arc(5.5, -49, 1.6, 0, Math.PI * 2);
        c.fill();

        if (isSling) {
          const spin = p.attackState === ATK_CHARGE ? snap.worldTime * 22 : -0.6;
          const handX = 11;
          const handY = -32;
          const stoneX = handX + Math.cos(spin) * (p.attackState === ATK_CHARGE ? 20 : 12);
          const stoneY = handY + Math.sin(spin) * (p.attackState === ATK_CHARGE ? 18 : 10);
          c.strokeStyle = '#6c4228';
          c.lineWidth = 2.6;
          c.beginPath();
          c.moveTo(handX, handY);
          c.lineTo(stoneX, stoneY);
          c.stroke();
          c.fillStyle = chargeReady ? '#fff09e' : '#d8c29d';
          c.beginPath();
          c.arc(stoneX, stoneY, chargeReady ? 5.2 : 3.6, 0, Math.PI * 2);
          c.fill();
        } else {
          const swordAngle =
            p.attackState === ATK_SLASH
              ? 0.25 - (0.19 - p.attackTimer) * 2.8
              : p.attackState === ATK_CHARGE
                ? -1.25
                : -0.35;
          c.save();
          c.translate(9, -30);
          c.rotate(swordAngle);
          c.fillStyle = chargeReady ? '#fff0ad' : '#e6d4b3';
          c.beginPath();
          c.moveTo(0, -2.6);
          c.lineTo(30, -1.8);
          c.lineTo(36, 0);
          c.lineTo(30, 1.8);
          c.lineTo(0, 2.6);
          c.closePath();
          c.fill();
          c.fillStyle = '#b97e38';
          c.fillRect(-2, -6, 4.5, 12);
          c.restore();

          if (p.attackState === ATK_SLASH) {
            c.strokeStyle = 'rgba(255, 240, 190, 0.85)';
            c.lineWidth = 5;
            c.lineCap = 'round';
            c.beginPath();
            c.arc(10, -28, 44, -0.95, 0.72);
            c.stroke();
          }
        }

        c.restore();
      };

      if (p.mounted === 1 && cityArt) {
        cityArt.drawMountedDavid(ctx, snap, (c) => drawFigure(c, true));
      } else {
        drawFigure(ctx, false);
      }
    }

    drawWaves(ctx, snap) {
      for (let i = 0; i < snap.waves.length; i += 1) {
        const w = snap.waves[i];
        if (w.active === 0) continue;
        const dir = w.vx >= 0 ? 1 : -1;
        ctx.save();
        ctx.translate(w.x, w.y);
        ctx.scale(dir, 1);

        if (w.kind === PROJ_SLING_STONE) {
          ctx.fillStyle = '#e6cfad';
          ctx.beginPath();
          ctx.arc(0, 0, w.radius * 0.78, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(250, 241, 223, 0.42)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-16, 0);
          ctx.lineTo(-4, 0);
          ctx.stroke();
        } else if (w.kind === PROJ_ANOINTED_STONE) {
          const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
          glow.addColorStop(0, 'rgba(255, 246, 178, 0.95)');
          glow.addColorStop(1, 'rgba(241, 180, 68, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, 28, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#ffe58f';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-36, 0);
          ctx.lineTo(0, 0);
          ctx.stroke();

          ctx.fillStyle = '#fff9d9';
          ctx.beginPath();
          ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (w.kind === PROJ_ENEMY_JAVELIN) {
          ctx.strokeStyle = '#5c3123';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(-18, 0);
          ctx.lineTo(14, 0);
          ctx.stroke();
          ctx.fillStyle = '#e5bc82';
          ctx.beginPath();
          ctx.moveTo(10, -4.5);
          ctx.lineTo(22, 0);
          ctx.lineTo(10, 4.5);
          ctx.closePath();
          ctx.fill();
        } else if (w.kind === PROJ_BOSS_WAVE) {
          ctx.fillStyle = '#c85832';
          ctx.beginPath();
          ctx.moveTo(-22, 18);
          ctx.quadraticCurveTo(0, -34, 24, 18);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#f8d288';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(-20, 14);
          ctx.quadraticCurveTo(0, -28, 22, 14);
          ctx.stroke();
        } else {
          // Corte da Uncao golden crescent wave
          const r = w.radius;
          const glow = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.45);
          glow.addColorStop(0, 'rgba(255, 236, 156, 0.75)');
          glow.addColorStop(1, 'rgba(241, 166, 68, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#fff3be';
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(-r * 0.22, 0, r, -1.12, 1.12);
          ctx.stroke();

          ctx.strokeStyle = '#f2b857';
          ctx.lineWidth = 12;
          ctx.globalAlpha = 0.48;
          ctx.beginPath();
          ctx.arc(-r * 0.28, 0, r * 0.94, -1.04, 1.04);
          ctx.stroke();
        }

        ctx.restore();
      }
    }

    drawWorldParticles(ctx) {
      for (let i = 0; i < MAX_PARTICLES; i += 1) {
        const p = this.particles[i];
        if (!p.active) continue;
        const ratio = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = ratio * 0.9;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + 0.55 * ratio), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawMotes(ctx) {
      for (let i = 0; i < MAX_MOTES; i += 1) {
        const m = this.motes[i];
        ctx.fillStyle = `rgba(255, 232, 185, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  window.CaminhoDeserto = window.CaminhoDeserto || {};
  window.CaminhoDeserto.DesertRenderer = DesertRenderer;
})();
