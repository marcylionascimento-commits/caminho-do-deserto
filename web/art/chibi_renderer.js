// Chibi Anime 2D / Cel-Shaded character & creature renderer for Caminho do Deserto v0.4.0.
// Proportions ~2.6-3 heads, warm dark ink outlines, 2-tone cel shading, expressive anime eyes,
// and flowing cloth/fur motion (Wonder Boy / MapleStory inspired).

(() => {
  const INK = '#24130f';
  const WEAPON_STAFF = 0;
  const WEAPON_SLING = 1;
  const WEAPON_SWORD = 2;

  const ENEMY_LANCER = 0;
  const ENEMY_SHIELD = 1;
  const ENEMY_ARCHER = 2;
  const ENEMY_GOLIATH = 3;
  const ENEMY_BEAR = 4;
  const ENEMY_LION = 5;

  const AI_TELEGRAPH = 1;
  const AI_ATTACK = 2;
  const AI_STAGGER = 4;
  const AI_SLAM_TELEGRAPH = 5;
  const AI_SPEAR_TELEGRAPH = 6;
  const AI_ROCK_TELEGRAPH = 7;
  const AI_BOSS_KNEEL = 8;
  const AI_CHARGE_TELEGRAPH = 9;
  const AI_LEAP = 10;

  function drawAnimeEye(ctx, x, y, rx, ry, irisColor, facingDir, angry) {
    ctx.save();
    ctx.translate(x, y);
    // Sclera
    ctx.fillStyle = '#fff9ee';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Iris
    const ox = facingDir * rx * 0.16;
    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.ellipse(ox, ry * 0.08, rx * 0.56, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#1b0f0c';
    ctx.beginPath();
    ctx.ellipse(ox, ry * 0.12, rx * 0.28, ry * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Anime specular highlight dots
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ox - rx * 0.22, -ry * 0.26, Math.max(1.1, rx * 0.26), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ox + rx * 0.22, ry * 0.30, Math.max(0.7, rx * 0.13), 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line / brow
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (angry) {
      ctx.moveTo(-rx * 1.1, -ry * 1.05);
      ctx.lineTo(rx * 1.05, -ry * 0.45);
    } else {
      ctx.moveTo(-rx * 0.95, -ry * 0.65);
      ctx.quadraticCurveTo(0, -ry * 1.12, rx * 0.95, -ry * 0.65);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawAlertBurst(ctx, x, y, worldTime, color) {
    const pulse = 0.85 + Math.sin(worldTime * 22) * 0.15;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = color || '#ffd25a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, 0.5);
    ctx.restore();
  }

  function drawChibiSheep(ctx, x, y, worldTime, seed) {
    const hop = Math.max(0, Math.sin(worldTime * 2.2 + seed * 1.7)) * 3;
    const bob = Math.sin(worldTime * 3.1 + seed) * 1.5;
    const dir = (Math.floor(seed) % 2 === 0) ? 1 : -1;
    ctx.save();
    ctx.translate(x, y - hop);
    ctx.scale(dir, 1);

    // Shadow
    ctx.fillStyle = 'rgba(36, 19, 15, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, hop, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Little legs
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, -8); ctx.lineTo(-8, 0);
    ctx.moveTo(5, -8); ctx.lineTo(6, 0);
    ctx.stroke();

    // Fluffy cel-shaded fleece puffs
    ctx.fillStyle = '#f8f0de';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(-7, -14 + bob * 0.4, 9, 0, Math.PI * 2);
    ctx.arc(1, -18 + bob * 0.4, 10.5, 0, Math.PI * 2);
    ctx.arc(9, -13 + bob * 0.4, 8, 0, Math.PI * 2);
    ctx.arc(0, -11 + bob * 0.4, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner clean wool fill (removes overlap seams)
    ctx.fillStyle = '#f8f0de';
    ctx.beginPath();
    ctx.ellipse(0, -14 + bob * 0.4, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cel shadow underside
    ctx.fillStyle = '#e0d0b4';
    ctx.beginPath();
    ctx.ellipse(0, -9.5 + bob * 0.4, 11, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#4e3c34';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(12, -16 + bob * 0.5, 6.5, 5.5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ear
    ctx.beginPath();
    ctx.ellipse(8, -19 + bob * 0.5, 3.6, 2.0, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute eye
    ctx.fillStyle = '#fff9ee';
    ctx.beginPath();
    ctx.arc(14, -17 + bob * 0.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(14.5, -17 + bob * 0.5, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawCamelBody(ctx, p, worldTime) {
    const g = p.gallopCycle || 0;
    const stride = p.onGround ? Math.sin(g) : 0.72;
    const stride2 = p.onGround ? Math.cos(g) : -0.62;
    const bounce = p.onGround ? Math.abs(Math.sin(g * 2)) * 3.2 : -3.5;

    ctx.save();
    ctx.translate(0, -bounce);

    // Tail
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-36, -34);
    ctx.quadraticCurveTo(-48, -28 + Math.sin(worldTime * 8) * 5, -45, -18);
    ctx.stroke();
    ctx.strokeStyle = '#c48d52';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Back legs (darker cel shade)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-22, -26);
    ctx.lineTo(-26 - stride2 * 13, -12);
    ctx.lineTo(-30 - stride2 * 16, 1);
    ctx.moveTo(14, -26);
    ctx.lineTo(18 + stride * 14, -12);
    ctx.lineTo(22 + stride * 18, 1);
    ctx.stroke();
    ctx.strokeStyle = '#a46e3b';
    ctx.lineWidth = 5.4;
    ctx.stroke();

    // Body & hump
    ctx.fillStyle = '#dba462';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-36, -32);
    ctx.quadraticCurveTo(-30, -56, -8, -55);
    ctx.quadraticCurveTo(2, -70, 12, -55);
    ctx.quadraticCurveTo(28, -54, 34, -38);
    ctx.quadraticCurveTo(28, -22, 6, -22);
    ctx.lineTo(-20, -22);
    ctx.quadraticCurveTo(-34, -22, -36, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cel highlight along back & hump
    ctx.fillStyle = '#f0c888';
    ctx.beginPath();
    ctx.ellipse(-6, -47, 18, 7, -0.05, 0, Math.PI * 2);
    ctx.fill();
    // Cel belly shadow
    ctx.fillStyle = '#b97f44';
    ctx.beginPath();
    ctx.ellipse(-2, -26, 26, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Royal Judah woven saddle blanket
    ctx.fillStyle = '#b84231';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-20, -54, 32, 22, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f4ca72';
    ctx.fillRect(-18, -39, 28, 4);
    ctx.fillStyle = '#2d6e8f';
    ctx.fillRect(-18, -46, 28, 4);

    // Front legs (lit side)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(-18 + stride * 15, -12);
    ctx.lineTo(-22 + stride * 18, 2);
    ctx.moveTo(20, -25);
    ctx.lineTo(24 - stride2 * 14, -12);
    ctx.lineTo(28 - stride2 * 17, 2);
    ctx.stroke();
    ctx.strokeStyle = '#dba462';
    ctx.lineWidth = 5.8;
    ctx.stroke();

    // Neck & expressive Chibi camel head
    ctx.fillStyle = '#dba462';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(22, -39);
    ctx.quadraticCurveTo(38, -42, 42, -62);
    ctx.lineTo(51, -60);
    ctx.quadraticCurveTo(46, -34, 28, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = '#e5b270';
    ctx.beginPath();
    ctx.ellipse(49, -63, 13, 8.5, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ear
    ctx.fillStyle = '#c48d52';
    ctx.beginPath();
    ctx.ellipse(39, -69, 4.5, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Cute determined anime eye
    drawAnimeEye(ctx, 48, -65, 3.0, 2.8, '#4a2b18', 1, false);
    // Rein strap
    ctx.strokeStyle = '#6c341d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(56, -59);
    ctx.quadraticCurveTo(34, -46, 12, -52);
    ctx.stroke();

    ctx.restore();
  }

  function drawChibiDavid(ctx, p, worldTime, attackArc) {
    const facing = p.facing >= 0 ? 1 : -1;
    const isMounted = p.mounted === 1;
    const blink = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0;
    const charging = p.attackState === 2;
    const slashing = p.attackState === 1 || p.attackState === 3;
    const weapon = p.weaponKind || 0;
    const speed = Math.abs(p.vx);
    const runSwing = p.onGround && speed > 22 && !isMounted ? Math.sin(p.runCycle) : 0;
    const bob = isMounted
      ? Math.abs(Math.sin((p.gallopCycle || 0) * 2)) * 2.5
      : (p.onGround ? Math.abs(Math.sin(p.runCycle)) * (speed > 20 ? 3.2 : 1.0) : 0);

    ctx.save();
    ctx.translate(p.x, p.y);
    if (blink) ctx.globalAlpha = 0.52;

    // Ground shadow
    if (!isMounted && p.onGround) {
      ctx.fillStyle = 'rgba(36, 19, 15, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 18, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (isMounted) {
      ctx.fillStyle = 'rgba(36, 19, 15, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 42, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(facing * (p.squashX || 1), p.squashY || 1);

    // Charging aura (Corte/Golpe da Unção)
    if (charging) {
      const pct = Math.min(1, p.chargeTime / (weapon === WEAPON_SLING ? 0.32 : 0.36));
      const auraR = 26 + pct * 20 + Math.sin(worldTime * 28) * 3;
      const auraY = isMounted ? -58 : -30;
      const g = ctx.createRadialGradient(0, auraY, 6, 0, auraY, auraR);
      if (weapon === WEAPON_SLING && p.smoothStones > 0) {
        g.addColorStop(0, 'rgba(130, 238, 255, 0.85)');
        g.addColorStop(0.55, 'rgba(249, 212, 131, 0.45)');
        g.addColorStop(1, 'rgba(130, 238, 255, 0)');
      } else {
        g.addColorStop(0, 'rgba(255, 224, 128, 0.78)');
        g.addColorStop(0.6, 'rgba(241, 168, 60, 0.32)');
        g.addColorStop(1, 'rgba(241, 168, 60, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, auraY, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isMounted) {
      drawCamelBody(ctx, p, worldTime);
      ctx.translate(-4, -36 - bob);
    } else {
      ctx.translate(0, -bob);
    }

    // Flowing crimson/terracotta shepherd cape (anime cloth motion!)
    const capeWave = Math.sin(worldTime * (speed > 40 ? 14 : 4.2)) * (speed > 40 ? 7 : 3);
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#c64b33';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-4, -31);
    ctx.quadraticCurveTo(-18 - capeWave * 0.4, -22, -24 - (speed > 30 ? 8 : 0), -8 + capeWave * 0.5);
    ctx.lineTo(-10, -10 + capeWave * 0.2);
    ctx.lineTo(-1, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Little boots/legs (hidden behind saddle when mounted)
    if (!isMounted) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -13); ctx.lineTo(-6 - runSwing * 10, -2);
      ctx.moveTo(5, -13); ctx.lineTo(6 + runSwing * 10, -2);
      ctx.stroke();
      ctx.strokeStyle = '#7c4c2f';
      ctx.lineWidth = 4.2;
      ctx.stroke();
    }

    // Tunic torso (compact chibi proportions)
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#f7efd8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -31);
    ctx.lineTo(9, -31);
    ctx.lineTo(12, -11);
    ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cel shadow on tunic side
    if (p.hitFlash <= 0) {
      ctx.fillStyle = '#e0d0b0';
      ctx.beginPath();
      ctx.moveTo(-9, -31);
      ctx.lineTo(-1, -31);
      ctx.lineTo(-3, -12);
      ctx.lineTo(-11, -12);
      ctx.closePath();
      ctx.fill();
    }

    // Blue & gold shepherd sash (Protection/Mantle emblem)
    ctx.fillStyle = '#2d7b99';
    ctx.fillRect(-10, -20, 20, 5);
    ctx.strokeStyle = '#f2c769';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.lineTo(7, -14);
    ctx.stroke();

    // Big Chibi Head (~2.6 head ratio)
    const headY = -43;
    ctx.fillStyle = p.hitFlash > 0 ? '#ffffff' : '#f0c49b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(0, headY, 15.5, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Warm anime cheek blush
    if (p.hitFlash <= 0) {
      ctx.fillStyle = 'rgba(218, 92, 74, 0.30)';
      ctx.beginPath();
      ctx.ellipse(-5, headY + 4.5, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(9, headY + 4.5, 3.2, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Expressive Anime Hair (warm chestnut cel-shaded locks)
    ctx.fillStyle = '#5c3222';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-16, headY + 2);
    ctx.quadraticCurveTo(-18, headY - 19, 1, headY - 18);
    ctx.quadraticCurveTo(18, headY - 17, 16, headY - 1);
    ctx.lineTo(12, headY - 6);
    ctx.lineTo(6, headY - 2);
    ctx.lineTo(2, headY - 8);
    ctx.lineTo(-4, headY - 3);
    ctx.lineTo(-10, headY - 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hair specular highlight
    ctx.fillStyle = '#8b5238';
    ctx.beginPath();
    ctx.ellipse(-2, headY - 11.5, 8.5, 2.8, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Golden woven headband with trailing ribbon
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(-14, headY - 6);
    ctx.quadraticCurveTo(0, headY - 10, 14, headY - 6);
    ctx.stroke();
    ctx.strokeStyle = '#f2c769';
    ctx.lineWidth = 2.8;
    ctx.stroke();
    // Trailing knot
    ctx.beginPath();
    ctx.moveTo(-14, headY - 6);
    ctx.quadraticCurveTo(-22, headY - 2 + capeWave * 0.4, -26, headY + 6 + capeWave * 0.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.stroke();
    ctx.strokeStyle = '#f2c769';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Expressive anime eyes
    drawAnimeEye(ctx, -2.5, headY + 1.5, 3.6, 4.1, '#4c2c1a', 1, slashing || charging);
    drawAnimeEye(ctx, 8.2, headY + 1.5, 3.5, 4.1, '#4c2c1a', 1, slashing || charging);

    // Determined smile / shout mouth
    ctx.strokeStyle = '#6b3224';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    if (slashing) {
      ctx.fillStyle = '#8e2d2d';
      ctx.ellipse(3.5, headY + 8.5, 3.0, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.moveTo(0.5, headY + 8.0);
      ctx.quadraticCurveTo(3.5, headY + 10.2, 6.8, headY + 7.8);
      ctx.stroke();
    }

    // Active Weapon Rendering (Staff / Sling / Unlocked Sword!)
    ctx.save();
    ctx.translate(10, -24);
    if (weapon === WEAPON_SLING) {
      const spin = charging ? worldTime * 22 : (slashing ? 2.4 : worldTime * 2.5);
      ctx.rotate(charging ? spin * 0.25 : 0);
      // Leather cord loop
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(Math.cos(spin) * 9, Math.sin(spin) * 9 - 2, 7.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#a36535';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      // Stone in pouch
      const isSmooth = p.smoothStones > 0;
      ctx.fillStyle = isSmooth ? '#8ee8ff' : '#d9c4a3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(Math.cos(spin) * 14, Math.sin(spin) * 14 - 2, charging ? 5.2 : 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (weapon === WEAPON_SWORD) {
      const angle = slashing ? 1.15 : (charging ? -1.1 : -0.35);
      ctx.rotate(angle);
      // Crossguard
      ctx.fillStyle = '#f2c769';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-3, -10, 6, 20);
      ctx.strokeRect(-3, -10, 6, 20);
      // Broad gleaming hero blade (Goliath's sword resized heroically)
      ctx.fillStyle = charging ? '#fff1a8' : '#e6edf2';
      ctx.beginPath();
      ctx.moveTo(3, -5);
      ctx.lineTo(40, -3.5);
      ctx.lineTo(48, 0);
      ctx.lineTo(40, 3.5);
      ctx.lineTo(3, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Cel blade shine
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(6, -3, 30, 2);
    } else {
      // Shepherd's oak staff (crook)
      const angle = slashing ? 1.05 : (charging ? -1.05 : -0.25);
      ctx.rotate(angle);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 16);
      ctx.lineTo(28, -22);
      ctx.stroke();
      ctx.strokeStyle = charging ? '#f5cf72' : '#966138';
      ctx.lineWidth = 4.2;
      ctx.stroke();
      // Shepherd hook curl
      ctx.beginPath();
      ctx.arc(32, -25, 7, Math.PI * 0.85, Math.PI * 2.25);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6.8;
      ctx.stroke();
      ctx.strokeStyle = charging ? '#ffe08a' : '#b27747';
      ctx.lineWidth = 3.6;
      ctx.stroke();
    }
    ctx.restore();

    // Melee slash arc VFX (cel-shaded crescent)
    if (slashing && weapon !== WEAPON_SLING) {
      ctx.save();
      ctx.strokeStyle = weapon === WEAPON_SWORD ? '#fff3a8' : '#f4cf7a';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.86;
      ctx.beginPath();
      ctx.arc(12, -24, weapon === WEAPON_SWORD ? 48 : 42, -0.95, 0.85);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(12, -24, weapon === WEAPON_SWORD ? 51 : 45, -0.75, 0.65);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawChibiBear(ctx, e, worldTime) {
    const bob = e.onGround ? Math.sin(worldTime * 9 + e.x * 0.05) * 3 : -2;
    const isTele = e.aiState === AI_TELEGRAPH;
    const isHit = e.hitFlash > 0;

    ctx.save();
    // Shadow
    ctx.fillStyle = 'rgba(36, 19, 15, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 30, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);
    if (isTele) ctx.rotate(-0.18);

    // Legs
    ctx.fillStyle = isHit ? '#ffffff' : '#583825';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-22, -18, 14, 18, 6);
    ctx.roundRect(8, -18, 14, 18, 6);
    ctx.fill();
    ctx.stroke();

    // Bulky cel-shaded body
    ctx.fillStyle = isHit ? '#ffffff' : '#734a31';
    ctx.beginPath();
    ctx.ellipse(-2, -34, 30, 24, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Belly lighter fur
    if (!isHit) {
      ctx.fillStyle = '#996a48';
      ctx.beginPath();
      ctx.ellipse(6, -28, 16, 12, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Round bear ears
    ctx.fillStyle = isHit ? '#ffffff' : '#653f28';
    ctx.beginPath();
    ctx.arc(10, -58, 7, 0, Math.PI * 2);
    ctx.arc(24, -56, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chibi fierce bear head
    ctx.fillStyle = isHit ? '#ffffff' : '#7e5237';
    ctx.beginPath();
    ctx.ellipse(18, -46, 17, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Snout
    ctx.fillStyle = isHit ? '#ffffff' : '#c9a382';
    ctx.beginPath();
    ctx.ellipse(27, -42, 8.5, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Nose & roaring jaw
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(31, -45, 3.6, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isTele) {
      ctx.fillStyle = '#a33329';
      ctx.beginPath();
      ctx.ellipse(27, -37, 5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawAnimeEye(ctx, 22, -50, 3.4, 3.2, '#e29e3b', 1, true);

    // Raised claw on telegraph
    if (isTele || e.aiState === AI_ATTACK) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, -32);
      ctx.lineTo(32, isTele ? -50 : -24);
      ctx.stroke();
      ctx.strokeStyle = '#7e5237';
      ctx.lineWidth = 6;
      ctx.stroke();
      // White claws
      ctx.strokeStyle = '#fff5df';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(32, isTele ? -50 : -24);
      ctx.lineTo(39, isTele ? -53 : -21);
      ctx.stroke();
    }

    ctx.restore();
    if (isTele) drawAlertBurst(ctx, 14, -76, worldTime, '#ffbe4f');
  }

  function drawChibiLion(ctx, e, worldTime) {
    const bob = e.onGround ? Math.sin(worldTime * 12 + e.x * 0.04) * 2.5 : -3;
    const isTele = e.aiState === AI_TELEGRAPH;
    const isLeap = e.aiState === AI_LEAP;
    const isHit = e.hitFlash > 0;

    ctx.save();
    ctx.fillStyle = 'rgba(36, 19, 15, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 28, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);
    if (isTele) ctx.scale(1.08, 0.84);
    if (isLeap) ctx.rotate(-0.22);

    // Tail with tuft
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, -22);
    ctx.quadraticCurveTo(-40, -34 + Math.sin(worldTime * 14) * 6, -34, -44);
    ctx.stroke();
    ctx.strokeStyle = '#dfae4f';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = '#7c431f';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-34, -45, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Agile legs
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(-16, -16); ctx.lineTo(isLeap ? -28 : -18, 0);
    ctx.moveTo(14, -16); ctx.lineTo(isLeap ? 28 : 16, 0);
    ctx.stroke();
    ctx.strokeStyle = '#e0ae50';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Body
    ctx.fillStyle = isHit ? '#ffffff' : '#e6b656';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.ellipse(-2, -26, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spiky anime golden-amber mane
    ctx.fillStyle = isHit ? '#ffffff' : '#9c5222';
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const r = (k % 2 === 0) ? 24 : 18;
      const mx = 14 + Math.cos(a) * r;
      const my = -34 + Math.sin(a) * r;
      if (k === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lion face
    ctx.fillStyle = isHit ? '#ffffff' : '#f0c467';
    ctx.beginPath();
    ctx.ellipse(18, -33, 13, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawAnimeEye(ctx, 21, -36, 3.6, 3.4, '#e07b22', 1, true);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(28, -32, 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    if (isTele) drawAlertBurst(ctx, 18, -68, worldTime, '#ff8e3c');
  }

  function drawChibiEnemy(ctx, e, worldTime) {
    if (!e || e.active !== 1) return;
    if (e.kind === ENEMY_GOLIATH) return; // Rendered separately by drawChibiGoliath

    const facing = e.facing >= 0 ? 1 : -1;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.scale(facing, 1);

    if (e.kind === ENEMY_BEAR) {
      drawChibiBear(ctx, e, worldTime);
      ctx.restore();
      drawMiniHpBar(ctx, e.x, e.y - 84, 52, e.hp / Math.max(1, e.maxHp), '#d46b2c');
      return;
    }
    if (e.kind === ENEMY_LION) {
      drawChibiLion(ctx, e, worldTime);
      ctx.restore();
      drawMiniHpBar(ctx, e.x, e.y - 74, 52, e.hp / Math.max(1, e.maxHp), '#e69f2d');
      return;
    }

    const isHit = e.hitFlash > 0;
    const isShield = e.kind === ENEMY_SHIELD;
    const isArcher = e.kind === ENEMY_ARCHER;
    const isTele = e.aiState === AI_TELEGRAPH;
    const isAtk = e.aiState === AI_ATTACK;
    const walkBob = e.onGround ? Math.abs(Math.sin(worldTime * 8 + e.x * 0.04)) * 2.2 : 0;

    // Ground shadow
    ctx.fillStyle = 'rgba(36, 19, 15, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 16, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -walkBob);

    // Legs
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5, -13); ctx.lineTo(-6, -1);
    ctx.moveTo(5, -13); ctx.lineTo(6, -1);
    ctx.stroke();
    ctx.strokeStyle = '#4e392d';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Tunic / bronze armor
    ctx.fillStyle = isHit ? '#ffffff' : (isArcher ? '#5a363c' : '#8a352f');
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-10, -31); ctx.lineTo(10, -31);
    ctx.lineTo(12, -11); ctx.lineTo(-12, -11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!isHit && !isArcher) {
      ctx.fillStyle = '#c49752';
      ctx.fillRect(-9, -29, 18, 11);
      ctx.strokeRect(-9, -29, 18, 11);
    }

    // Chibi Head
    ctx.fillStyle = isHit ? '#ffffff' : '#d8a682';
    ctx.beginPath();
    ctx.ellipse(0, -42, 14.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Helmet or hood
    if (isArcher) {
      ctx.fillStyle = '#6c2a2e';
      ctx.beginPath();
      ctx.moveTo(-16, -40);
      ctx.quadraticCurveTo(-15, -60, 1, -58);
      ctx.quadraticCurveTo(16, -57, 15, -42);
      ctx.lineTo(8, -46);
      ctx.lineTo(-10, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = isShield ? '#987243' : '#b88e4e';
      ctx.beginPath();
      ctx.arc(0, -45, 15, Math.PI, 0);
      ctx.lineTo(15, -42);
      ctx.lineTo(-15, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Feather plume
      ctx.fillStyle = '#c43f31';
      ctx.beginPath();
      ctx.moveTo(-4, -60);
      ctx.quadraticCurveTo(6, -68, 14, -58);
      ctx.lineTo(2, -57);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Fierce anime eyes
    drawAnimeEye(ctx, -2, -41, 3.2, 3.2, '#8b241d', 1, true);
    drawAnimeEye(ctx, 8, -41, 3.2, 3.2, '#8b241d', 1, true);

    // Weapon / Shield
    if (isArcher) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(10, -28, 14, -0.95, 0.95);
      ctx.stroke();
      ctx.strokeStyle = '#996030';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Telegraph glowing arrow tip
      if (isTele) {
        ctx.strokeStyle = '#ffcb6b';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(4, -28); ctx.lineTo(28, -28);
        ctx.stroke();
      }
    } else {
      // Spear / Lancer
      ctx.save();
      ctx.translate(6, -24);
      ctx.rotate(isTele ? -0.95 : (isAtk ? 0.08 : -0.35));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-10, 4); ctx.lineTo(36, -6);
      ctx.stroke();
      ctx.strokeStyle = '#8b5c34';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = isTele ? '#ffe082' : '#d8dde2';
      ctx.beginPath();
      ctx.moveTo(35, -9); ctx.lineTo(46, -6); ctx.lineTo(35, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (isShield) {
      ctx.fillStyle = '#9e7644';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.roundRect(10, -40, 11, 34, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f2c769';
      ctx.fillRect(12, -26, 7, 6);
    }

    ctx.restore();

    if (isTele) {
      drawAlertBurst(ctx, e.x, e.y - 72, worldTime, isArcher ? '#ff9f50' : '#ffcf56');
    }
    if (e.hp < e.maxHp) {
      drawMiniHpBar(ctx, e.x, e.y - 68, 34, e.hp / Math.max(1, e.maxHp), '#d94f3c');
    }
  }

  function drawChibiGoliath(ctx, e, worldTime, bossPhase) {
    if (!e || e.active !== 1) return;
    const facing = e.facing >= 0 ? 1 : -1;
    const isHit = e.hitFlash > 0;
    const isStun = e.aiState === AI_STAGGER;
    const isKneel = e.aiState === AI_BOSS_KNEEL;
    const isTele = e.aiState === AI_TELEGRAPH || e.aiState === AI_SLAM_TELEGRAPH ||
      e.aiState === AI_SPEAR_TELEGRAPH || e.aiState === AI_ROCK_TELEGRAPH ||
      e.aiState === AI_CHARGE_TELEGRAPH;
    const phase = bossPhase || e.bossPhase || 1;
    const breath = isKneel ? 0 : Math.sin(worldTime * 4) * 2.5;
    const kneelDrop = isKneel ? 32 : 0;

    ctx.save();
    ctx.translate(e.x, e.y);

    // Huge ground shadow
    ctx.fillStyle = 'rgba(36, 19, 15, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 46, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(facing, 1);
    ctx.translate(0, kneelDrop - breath);

    // Phase 3 angry crimson-gold aura
    if (phase === 3 && !isKneel) {
      const gr = 68 + Math.sin(worldTime * 16) * 8;
      const g = ctx.createRadialGradient(0, -56, 12, 0, -56, gr);
      g.addColorStop(0, 'rgba(217, 79, 60, 0.42)');
      g.addColorStop(1, 'rgba(217, 79, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -56, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Greaves & legs
    ctx.fillStyle = isHit ? '#ffffff' : '#9c7742';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    if (isKneel) {
      ctx.beginPath();
      ctx.roundRect(-24, -18, 22, 18, 6);
      ctx.roundRect(4, -28, 20, 28, 6);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.roundRect(-22, -32, 18, 32, 6);
      ctx.roundRect(6, -32, 18, 32, 6);
      ctx.fill();
      ctx.stroke();
    }

    // Heavy bronze scale breastplate
    ctx.fillStyle = isHit ? '#ffffff' : '#855d35';
    ctx.beginPath();
    ctx.roundRect(-30, -82, 60, 54, 14);
    ctx.fill();
    ctx.stroke();
    // Cel armor highlight & bronze scales
    if (!isHit) {
      ctx.fillStyle = '#c89e57';
      ctx.beginPath();
      ctx.roundRect(-26, -79, 52, 22, 10);
      ctx.fill();
      ctx.strokeStyle = '#604223';
      ctx.lineWidth = 1.6;
      for (let row = -66; row <= -38; row += 10) {
        ctx.beginPath();
        ctx.moveTo(-24, row);
        ctx.lineTo(24, row);
        ctx.stroke();
      }
      // Phase 3 cracked glowing fissures
      if (phase === 3) {
        ctx.strokeStyle = '#ff9852';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-12, -70); ctx.lineTo(-4, -56); ctx.lineTo(-10, -42);
        ctx.moveTo(10, -68); ctx.lineTo(2, -52);
        ctx.stroke();
      }
    }

    // Big towering Chibi-Titan head
    const headY = -98;
    ctx.fillStyle = isHit ? '#ffffff' : '#c48f6b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, headY, 22, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Thick beard
    ctx.fillStyle = '#332018';
    ctx.beginPath();
    ctx.moveTo(-17, headY + 3);
    ctx.quadraticCurveTo(0, headY + 28, 17, headY + 3);
    ctx.lineTo(10, headY + 8);
    ctx.lineTo(-10, headY + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bronze helmet (open brow so FOREHEAD is visibly exposed!)
    ctx.fillStyle = '#a88148';
    ctx.beginPath();
    ctx.arc(0, headY - 8, 22.5, Math.PI, 0);
    ctx.lineTo(23, headY - 6);
    ctx.lineTo(10, headY - 12);
    ctx.lineTo(-10, headY - 12);
    ctx.lineTo(-23, headY - 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crimson champion crest
    ctx.fillStyle = '#b9362b';
    ctx.beginPath();
    ctx.moveTo(-6, headY - 28);
    ctx.quadraticCurveTo(4, headY - 46, 20, headY - 22);
    ctx.lineTo(6, headY - 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Eyes
    drawAnimeEye(ctx, -6, headY + 1, 4.4, 3.8, phase === 3 ? '#ff5138' : '#b83226', 1, true);
    drawAnimeEye(ctx, 10, headY + 1, 4.4, 3.8, phase === 3 ? '#ff5138' : '#b83226', 1, true);

    // Pulsing FOREHEAD WEAK-POINT gleam (crucial telegraph!)
    if (isStun || isTele || isKneel || Math.sin(worldTime * 4) > 0.35) {
      const fx = 2;
      const fy = headY - 11;
      const r = (isStun || isKneel ? 10 : 7) + Math.sin(worldTime * 16) * 2;
      ctx.save();
      ctx.strokeStyle = '#ffe588';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 240, 160, 0.7)';
      ctx.beginPath();
      ctx.arc(fx, fy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Massive Philistine Spear (raised in telegraph!)
    ctx.save();
    ctx.translate(22, -62);
    let spAngle = -0.35;
    if (e.aiState === AI_SLAM_TELEGRAPH || e.aiState === AI_SPEAR_TELEGRAPH) spAngle = -1.25;
    else if (e.aiState === AI_ATTACK) spAngle = 0.22;
    else if (isKneel) spAngle = 0.85;
    ctx.rotate(spAngle);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(-26, 22); ctx.lineTo(66, -34);
    ctx.stroke();
    ctx.strokeStyle = '#684023';
    ctx.lineWidth = 4.6;
    ctx.stroke();
    ctx.fillStyle = e.aiState === AI_SPEAR_TELEGRAPH ? '#fff0a0' : '#d8dde3';
    ctx.beginPath();
    ctx.moveTo(64, -40); ctx.lineTo(84, -44); ctx.lineTo(69, -27);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Giant tower shield
    ctx.fillStyle = '#8b683b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(-40, -76, 18, 56, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2c769';
    ctx.beginPath();
    ctx.arc(-31, -48, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    if (isTele) {
      drawAlertBurst(ctx, e.x, e.y - 134, worldTime, '#ffcf56');
    } else if (isKneel) {
      ctx.save();
      ctx.translate(e.x, e.y - 102 - Math.sin(worldTime * 8) * 4);
      ctx.fillStyle = '#24130f';
      ctx.strokeStyle = '#f1c475';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-56, -15, 112, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe590';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOLPE FINAL!', 0, -1.5);
      ctx.restore();
    }
  }

  function drawMiniHpBar(ctx, x, y, w, ratio, color) {
    const pct = Math.max(0, Math.min(1, ratio));
    ctx.save();
    ctx.fillStyle = 'rgba(24, 12, 16, 0.72)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5, y, w, 6, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x - w * 0.5 + 1, y + 1, Math.max(0, (w - 2) * pct), 4, 2);
    ctx.fill();
    ctx.restore();
  }

  window.CaminhoDeserto = window.CaminhoDeserto || {};
  window.CaminhoDeserto.ChibiRenderer = {
    drawChibiDavid,
    drawChibiEnemy,
    drawChibiGoliath,
    drawChibiSheep,
    drawAlertBurst,
  };
})();
