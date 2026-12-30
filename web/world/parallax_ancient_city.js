// Handcrafted Canvas 2D artwork for the Stage 1 Oasis + resting Camel,
// Stage 2 Ancient City parallax (mudbrick skyline, crenellated walls, arches,
// flickering torches, fluttering banners), barricades, Israel Army Camp,
// and David riding the galloping Camel. Zero per-frame allocations.

(() => {
  const LOGICAL_W = 960;

  function drawAncientCityParallax(ctx, worldTime, parallax, reducedMotion) {
    const motion = reducedMotion ? 0 : 1;

    // Layer 1: Distant mudbrick skyline (domes, towers, flat rooftops)
    const spanFar = 1280;
    const farShift = -((parallax * 0.1) % spanFar + spanFar) % spanFar;
    ctx.fillStyle = '#5c2a32';
    for (let rep = -1; rep < 3; rep += 1) {
      const ox = farShift + rep * spanFar;
      ctx.beginPath();
      ctx.moveTo(ox - 20, 445);
      ctx.lineTo(ox - 20, 358);
      ctx.lineTo(ox + 60, 358);
      ctx.lineTo(ox + 60, 312);
      ctx.lineTo(ox + 125, 312);
      ctx.lineTo(ox + 125, 344);
      ctx.lineTo(ox + 210, 344);
      // Distant dome
      ctx.arc(ox + 260, 344, 34, Math.PI, 0, false);
      ctx.lineTo(ox + 350, 344);
      ctx.lineTo(ox + 350, 294);
      ctx.lineTo(ox + 412, 294);
      ctx.lineTo(ox + 412, 340);
      ctx.lineTo(ox + 510, 340);
      ctx.lineTo(ox + 510, 318);
      ctx.lineTo(ox + 620, 318);
      ctx.lineTo(ox + 620, 276);
      ctx.lineTo(ox + 678, 276);
      ctx.lineTo(ox + 678, 336);
      ctx.lineTo(ox + 790, 336);
      ctx.arc(ox + 845, 336, 40, Math.PI, 0, false);
      ctx.lineTo(ox + 950, 336);
      ctx.lineTo(ox + 950, 300);
      ctx.lineTo(ox + 1040, 300);
      ctx.lineTo(ox + 1040, 350);
      ctx.lineTo(ox + 1160, 350);
      ctx.lineTo(ox + 1160, 326);
      ctx.lineTo(ox + 1290, 326);
      ctx.lineTo(ox + 1290, 445);
      ctx.closePath();
      ctx.fill();

      // Faint lit windows in distant city
      ctx.fillStyle = 'rgba(255, 206, 128, 0.34)';
      ctx.fillRect(ox + 78, 328, 6, 10);
      ctx.fillRect(ox + 98, 328, 6, 10);
      ctx.fillRect(ox + 368, 310, 7, 11);
      ctx.fillRect(ox + 388, 310, 7, 11);
      ctx.fillRect(ox + 636, 294, 7, 12);
      ctx.fillRect(ox + 656, 294, 7, 12);
      ctx.fillRect(ox + 972, 318, 7, 10);
      ctx.fillRect(ox + 1004, 318, 7, 10);
      ctx.fillStyle = '#5c2a32';
    }

    // Layer 2: Midground sandstone city walls, crenellations, watchtowers, arches, torches & banners
    const spanMid = 1040;
    const midShift = -((parallax * 0.28) % spanMid + spanMid) % spanMid;
    for (let rep = -1; rep < 3; rep += 1) {
      const ox = midShift + rep * spanMid;

      // Main curtain wall
      ctx.fillStyle = '#8b4634';
      ctx.fillRect(ox, 336, spanMid, 120);
      ctx.fillStyle = '#c47b4e';
      ctx.fillRect(ox, 336, spanMid, 5);

      // Wall crenellations (merlons)
      ctx.fillStyle = '#7e3d2d';
      for (let mx = ox + 10; mx < ox + spanMid - 12; mx += 36) {
        ctx.fillRect(mx, 322, 20, 15);
      }

      // Grand arched gateway in center of block
      const gx = ox + 420;
      ctx.fillStyle = '#9e5339';
      ctx.fillRect(gx - 78, 296, 156, 156);
      ctx.fillStyle = '#ce8754';
      ctx.fillRect(gx - 78, 296, 156, 5);
      // Gate merlons
      ctx.fillStyle = '#9e5339';
      for (let mx = gx - 72; mx <= gx + 54; mx += 30) {
        ctx.fillRect(mx, 282, 18, 15);
      }
      // Dark archway opening
      ctx.fillStyle = '#2d161b';
      ctx.beginPath();
      ctx.moveTo(gx - 38, 452);
      ctx.lineTo(gx - 38, 378);
      ctx.arc(gx, 378, 38, Math.PI, 0, false);
      ctx.lineTo(gx + 38, 452);
      ctx.closePath();
      ctx.fill();
      // Arch stone rim
      ctx.strokeStyle = '#d99864';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx, 378, 40, Math.PI, 0, false);
      ctx.stroke();

      // Side watchtower
      const tx = ox + 860;
      ctx.fillStyle = '#7f3e2e';
      ctx.fillRect(tx - 42, 256, 84, 198);
      ctx.fillStyle = '#ca8353';
      ctx.fillRect(tx - 44, 254, 88, 6);
      for (let mx = tx - 42; mx <= tx + 26; mx += 22) {
        ctx.fillStyle = '#7f3e2e';
        ctx.fillRect(mx, 240, 14, 16);
      }
      // Tower narrow slit window
      ctx.fillStyle = '#2d161b';
      ctx.fillRect(tx - 6, 286, 12, 28);
      ctx.fillStyle = 'rgba(255, 196, 102, 0.55)';
      ctx.fillRect(tx - 4, 290, 8, 20);

      // Flickering torches on gate flanks & wall
      const torchXs = [gx - 58, gx + 58, ox + 170, ox + 710];
      for (let t = 0; t < torchXs.length; t += 1) {
        drawWallTorch(ctx, torchXs[t], 362, worldTime + t * 1.4, motion);
      }

      // Fluttering banners hanging from gate & watchtower
      drawBanner(ctx, ox + 110, 336, 18, 52, '#c65031', '#f1c475', worldTime + 0.5, motion);
      drawBanner(ctx, gx - 58, 300, 16, 46, '#2d5873', '#f1c475', worldTime + 1.8, motion);
      drawBanner(ctx, gx + 58, 300, 16, 46, '#2d5873', '#f1c475', worldTime + 2.6, motion);
      drawBanner(ctx, tx, 260, 20, 58, '#c65031', '#f8d38e', worldTime + 3.4, motion);
    }
  }

  function drawWallTorch(ctx, x, y, phase, motion) {
    const flicker = 0.85 + (motion ? Math.sin(phase * 11) * 0.14 + Math.cos(phase * 17) * 0.08 : 0);
    // Wooden bracket
    ctx.fillStyle = '#3d2219';
    ctx.fillRect(x - 2, y, 4, 16);

    // Warm radial halo
    const glow = ctx.createRadialGradient(x, y - 4, 2, x, y - 4, 28 * flicker);
    glow.addColorStop(0, 'rgba(255, 224, 130, 0.55)');
    glow.addColorStop(0.45, 'rgba(232, 118, 48, 0.22)');
    glow.addColorStop(1, 'rgba(232, 118, 48, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 4, 28 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Flame teardrop
    ctx.fillStyle = '#ff9933';
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.quadraticCurveTo(x - 5, y - 9 * flicker, x, y - 14 * flicker);
    ctx.quadraticCurveTo(x + 5, y - 9 * flicker, x + 4, y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(x, y - 4, 2.6 * flicker, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBanner(ctx, x, topY, w, h, color, trim, phase, motion) {
    const sway = motion ? Math.sin(phase * 3.1) * 6 : 0;
    const swayMid = motion ? Math.sin(phase * 3.1 - 0.7) * 3 : 0;
    const half = w * 0.5;
    ctx.fillStyle = '#4a2b1d';
    ctx.fillRect(x - half - 3, topY - 2, w + 6, 4);

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - half, topY + 2);
    ctx.lineTo(x + half, topY + 2);
    ctx.quadraticCurveTo(x + half + swayMid, topY + h * 0.5, x + half + sway, topY + h);
    ctx.lineTo(x + sway * 0.9, topY + h - 10);
    ctx.lineTo(x - half + sway, topY + h);
    ctx.quadraticCurveTo(x - half + swayMid, topY + h * 0.5, x - half, topY + 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - half + 3, topY + 12);
    ctx.lineTo(x + half - 3, topY + 12);
    ctx.stroke();
  }

  function drawOasis(ctx, snap, cam, reducedMotion) {
    if (!snap.oasisX || snap.oasisX <= 0) return;
    const ox = snap.oasisX;
    const gy = snap.goalY || 440;
    if (ox + 340 < cam - 360 || ox - 260 > cam + LOGICAL_W + 560) return;

    const motion = reducedMotion ? 0 : 1;
    const t = snap.worldTime;

    // 3 lush swaying oasis palm trees
    drawOasisPalm(ctx, ox - 92, gy, 134, -14, t, motion);
    drawOasisPalm(ctx, ox + 42, gy, 152, 16, t + 1.2, motion);
    drawOasisPalm(ctx, ox + 104, gy, 108, 22, t + 2.4, motion);

    // Lush green grass banks behind the pool
    ctx.fillStyle = '#3f6b47';
    ctx.beginPath();
    ctx.ellipse(ox, gy + 2, 104, 14, 0, Math.PI, 0, false);
    ctx.fill();
    ctx.fillStyle = '#5a8f58';
    ctx.beginPath();
    ctx.ellipse(ox - 58, gy, 34, 9, 0, Math.PI, 0, false);
    ctx.ellipse(ox + 66, gy, 38, 10, 0, Math.PI, 0, false);
    ctx.fill();

    // Shimmering turquoise Oasis water pool embedded into sand rim
    ctx.fillStyle = '#c99457';
    ctx.beginPath();
    ctx.ellipse(ox, gy + 5, 86, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const waterGrad = ctx.createLinearGradient(ox - 78, gy, ox + 78, gy + 12);
    waterGrad.addColorStop(0, '#2e7d94');
    waterGrad.addColorStop(0.5, '#59cad9');
    waterGrad.addColorStop(1, '#2a7288');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(ox, gy + 5, 78, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated sunlight ripples
    ctx.strokeStyle = 'rgba(255, 248, 214, 0.72)';
    ctx.lineWidth = 1.6;
    for (let r = 0; r < 3; r += 1) {
      const rx = ox - 36 + r * 34 + (motion ? Math.sin(t * 2.4 + r * 1.9) * 5 : 0);
      const rw = 16 + (r % 2) * 8;
      ctx.beginPath();
      ctx.moveTo(rx - rw * 0.5, gy + 3 + (r % 2) * 3);
      ctx.lineTo(rx + rw * 0.5, gy + 3 + (r % 2) * 3);
      ctx.stroke();
    }

    // Soft healing aura before Oasis water is consumed
    if (snap.oasisUsed === 0) {
      const pulse = 0.25 + (motion ? Math.sin(t * 3.2) * 0.1 : 0);
      const aura = ctx.createRadialGradient(ox, gy - 14, 6, ox, gy - 14, 72);
      aura.addColorStop(0, `rgba(110, 232, 245, ${pulse})`);
      aura.addColorStop(1, 'rgba(110, 232, 245, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(ox, gy - 14, 72, 0, Math.PI * 2);
      ctx.fill();
    }

    // Resting Camel waiting at camelX
    if (snap.camelX && snap.camelX > 0) {
      drawRestingCamel(ctx, snap.camelX, gy, t, motion, snap.player.x);
    }
  }

  function drawOasisPalm(ctx, baseX, baseY, h, lean, t, motion) {
    const sway = motion ? Math.sin(t * 1.6 + baseX * 0.01) * 8 : 0;
    const topX = baseX + lean + sway * 0.7;
    const topY = baseY - h;

    ctx.strokeStyle = '#6c3c28';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseX, baseY + 2);
    ctx.quadraticCurveTo(baseX + lean * 0.35, baseY - h * 0.55, topX, topY);
    ctx.stroke();

    // Date clusters
    ctx.fillStyle = '#8b4322';
    ctx.beginPath();
    ctx.arc(topX - 6, topY + 8, 5, 0, Math.PI * 2);
    ctx.arc(topX + 6, topY + 9, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Animated fronds
    for (let f = -3; f <= 3; f += 1) {
      if (f === 0) continue;
      const ang = -Math.PI * 0.5 + f * 0.42 + (motion ? Math.sin(t * 2.2 + f) * 0.05 : 0);
      const len = 42 + (Math.abs(f) === 2 ? 12 : 0);
      ctx.strokeStyle = Math.abs(f) % 2 === 0 ? '#3f7644' : '#569451';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(
        topX + Math.cos(ang) * len * 0.6,
        topY + Math.sin(ang) * len * 0.45 - 6,
        topX + Math.cos(ang) * len,
        topY + Math.sin(ang) * len * 0.6 + 18
      );
      ctx.stroke();
    }
  }

  function drawRestingCamel(ctx, cx, gy, t, motion, playerX) {
    const breath = motion ? Math.sin(t * 2.1) * 1.4 : 0;

    ctx.save();
    ctx.translate(cx, gy);

    // Ground shadow
    ctx.fillStyle = 'rgba(42, 18, 12, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tucked legs (resting calm pose)
    ctx.strokeStyle = '#9c6c3b';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, -14);
    ctx.lineTo(-34, -4);
    ctx.lineTo(-18, -2);
    ctx.moveTo(16, -14);
    ctx.lineTo(28, -4);
    ctx.lineTo(14, -2);
    ctx.stroke();

    // Body & hump
    ctx.fillStyle = '#c48f50';
    ctx.beginPath();
    ctx.ellipse(-2, -22 + breath * 0.4, 34, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-4, -38 + breath * 0.6, 17, 15, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Patterned saddle blanket
    ctx.fillStyle = '#a83c2c';
    ctx.beginPath();
    ctx.roundRect(-20, -45 + breath * 0.6, 32, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#f1c475';
    ctx.fillRect(-18, -36 + breath * 0.6, 28, 4);

    // Neck & calm head facing left toward approaching David
    ctx.strokeStyle = '#c48f50';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-28, -24 + breath * 0.4);
    ctx.quadraticCurveTo(-40, -34, -42, -52 + breath);
    ctx.stroke();

    ctx.fillStyle = '#b98346';
    ctx.beginPath();
    ctx.ellipse(-48, -54 + breath, 12, 7.5, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24130f';
    ctx.beginPath();
    ctx.arc(-49, -55 + breath, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Ear
    ctx.fillStyle = '#9c6c3b';
    ctx.beginPath();
    ctx.ellipse(-40, -61 + breath, 3, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Crisp prompt pill when David approaches
    const dist = Math.abs(playerX - cx);
    if (dist < 220) {
      const floatY = motion ? Math.sin(t * 4.2) * 3 : 0;
      ctx.fillStyle = 'rgba(36, 20, 24, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-42, -96 + floatY, 84, 24, 12);
      ctx.fill();
      ctx.strokeStyle = '#f1c475';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#faf1df';
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('E · Montar', 0, -84 + floatY);
    }

    ctx.restore();
  }

  function drawIsraelCamp(ctx, snap, reducedMotion) {
    const gx = snap.goalX;
    const gy = snap.goalY || 440;
    const motion = reducedMotion ? 0 : 1;
    const t = snap.worldTime;

    ctx.save();
    ctx.translate(gx, gy);

    // Tall indigo & gold standard of Israel
    ctx.fillStyle = '#4a2e1f';
    ctx.fillRect(10, -138, 6, 138);
    drawBanner(ctx, 13, -132, 34, 62, '#2d5873', '#f1c475', t + 0.3, motion);

    // Background striped tent
    drawCampTent(ctx, -46, 0, 86, 62, '#e8d7b8', '#2d5873');
    // Main commander tent
    drawCampTent(ctx, 56, 0, 126, 86, '#f4e6ca', '#b84b31');

    // Camp brazier welcoming David
    ctx.fillStyle = '#3b241d';
    ctx.fillRect(-102, -16, 16, 16);
    drawWallTorch(ctx, -94, -18, t * 1.1, motion);

    ctx.restore();
  }

  function drawCampTent(ctx, cx, gy, w, h, bodyCol, stripeCol) {
    const hw = w * 0.5;
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(cx - hw, gy);
    ctx.lineTo(cx, gy - h);
    ctx.lineTo(cx + hw, gy);
    ctx.closePath();
    ctx.fill();

    // Accent stripes
    ctx.fillStyle = stripeCol;
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.58, gy);
    ctx.lineTo(cx, gy - h);
    ctx.lineTo(cx - hw * 0.25, gy);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + hw * 0.25, gy);
    ctx.lineTo(cx, gy - h);
    ctx.lineTo(cx + hw * 0.58, gy);
    ctx.closePath();
    ctx.fill();

    // Tent entrance flap
    ctx.fillStyle = '#24130f';
    ctx.beginPath();
    ctx.moveTo(cx - 12, gy);
    ctx.lineTo(cx, gy - h * 0.48);
    ctx.lineTo(cx + 12, gy);
    ctx.closePath();
    ctx.fill();
  }

  function drawBarricadeHazard(ctx, h) {
    // Timber barricade with iron-tipped stakes for Ancient City streets
    ctx.fillStyle = '#4a2b1d';
    ctx.fillRect(h.x + 4, h.y + 8, h.w - 8, h.h - 8);
    ctx.fillStyle = '#7c4c2f';
    ctx.fillRect(h.x, h.y + 10, h.w, 6);
    ctx.fillRect(h.x, h.y + 18, h.w, 5);

    const stakes = Math.max(3, Math.floor(h.w / 18));
    const step = h.w / stakes;
    for (let k = 0; k < stakes; k += 1) {
      const sx = h.x + step * (k + 0.5);
      ctx.fillStyle = '#b9c6d0';
      ctx.beginPath();
      ctx.moveTo(sx - 5, h.y + 12);
      ctx.lineTo(sx, h.y - 4);
      ctx.lineTo(sx + 5, h.y + 12);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawMountedDavid(ctx, snap, drawDavidRiderFn) {
    const p = snap.player;
    const invulnBlink = p.invulnTimer > 0 && Math.floor(p.invulnTimer * 18) % 2 === 0;
    const g = p.gallopCycle || 0;
    const bodyBounce = p.onGround ? Math.abs(Math.sin(g)) * 4.5 : -2;
    const pitch = p.onGround ? Math.sin(g) * 0.05 : Math.max(-0.22, Math.min(0.18, p.vy * 0.00028));

    ctx.save();
    ctx.translate(p.x, p.y);
    if (invulnBlink) ctx.globalAlpha = 0.58;

    // Ground contact shadow
    if (p.onGround) {
      ctx.fillStyle = 'rgba(42, 18, 12, 0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 44, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.scale(p.squashX || 1, p.squashY || 1);
    ctx.translate(0, -bodyBounce);
    ctx.rotate(pitch);

    // 4 articulated galloping legs
    const backA = Math.sin(g) * 18;
    const backB = Math.sin(g + 0.9) * 16;
    const frontA = Math.sin(g + Math.PI) * 19;
    const frontB = Math.sin(g + Math.PI + 0.9) * 17;

    ctx.lineCap = 'round';
    ctx.lineWidth = 7.5;
    // Far legs (darker)
    ctx.strokeStyle = '#8e5f32';
    ctx.beginPath();
    ctx.moveTo(-22, -26);
    ctx.lineTo(-22 + backB * 0.6, -12);
    ctx.lineTo(-22 + backB, 0);
    ctx.moveTo(18, -26);
    ctx.lineTo(18 + frontB * 0.6, -12);
    ctx.lineTo(18 + frontB, 0);
    ctx.stroke();

    // Tail flicking in wind
    ctx.strokeStyle = '#7e5229';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-34, -29);
    ctx.quadraticCurveTo(-48, -26 + Math.sin(g * 1.4) * 5, -52, -14);
    ctx.stroke();

    // Camel torso & hump
    ctx.fillStyle = p.hitFlash > 0 ? '#ffe5c4' : '#c99352';
    ctx.beginPath();
    ctx.ellipse(-2, -31, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-3, -44, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Saddle cloth & leather straps
    ctx.fillStyle = '#a83c2c';
    ctx.beginPath();
    ctx.roundRect(-18, -50, 30, 22, 5);
    ctx.fill();
    ctx.fillStyle = '#f1c475';
    ctx.fillRect(-16, -40, 26, 4);

    // Near legs
    ctx.strokeStyle = '#b47e42';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-20, -24);
    ctx.lineTo(-20 + backA * 0.55, -11);
    ctx.lineTo(-20 + backA, 1);
    ctx.moveTo(20, -24);
    ctx.lineTo(20 + frontA * 0.55, -11);
    ctx.lineTo(20 + frontA, 1);
    ctx.stroke();

    // Neck & proud head facing forward (+X)
    ctx.strokeStyle = p.hitFlash > 0 ? '#ffe5c4' : '#c99352';
    ctx.lineWidth = 11.5;
    ctx.beginPath();
    ctx.moveTo(24, -33);
    ctx.quadraticCurveTo(38, -40, 44, -60 + Math.sin(g) * 2);
    ctx.stroke();

    ctx.fillStyle = p.hitFlash > 0 ? '#ffe5c4' : '#bd8547';
    ctx.beginPath();
    ctx.ellipse(52, -62 + Math.sin(g) * 2, 12.5, 7.5, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24130f';
    ctx.beginPath();
    ctx.arc(54, -63 + Math.sin(g) * 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9c6c3b';
    ctx.beginPath();
    ctx.ellipse(42, -68 + Math.sin(g) * 2, 3, 5, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Reins
    ctx.strokeStyle = '#4a2819';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(46, -56 + Math.sin(g) * 2);
    ctx.quadraticCurveTo(22, -48, 8, -56);
    ctx.stroke();

    // Render David seated cleanly in the saddle (reuse upper figure & weapons!)
    ctx.save();
    ctx.translate(-3, -24);
    drawDavidRiderFn(ctx, snap);
    ctx.restore();

    ctx.restore();
  }

  window.CaminhoDeserto = window.CaminhoDeserto || {};
  window.CaminhoDeserto.AncientCityArt = {
    drawAncientCityParallax,
    drawOasis,
    drawIsraelCamp,
    drawBarricadeHazard,
    drawMountedDavid,
  };
})();
