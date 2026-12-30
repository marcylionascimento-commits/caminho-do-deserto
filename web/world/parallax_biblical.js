// Authentic 1 Samuel 16-17 biblical parallax & world rendering (NO Egypt / NO pyramids!).
// Biomes:
//   Stage 1: Bethlehem / Hills of Judah (olive trees, limestone walls, sheep, resting spring & camel)
//   Stage 2: Road to Camp (3 continuous acts: Bethlehem Road -> Ambush Canyon -> Siege Camp Gates)
//   Stage 3: Valley of Elah (Israel blue-gold camp vs. Philistine crimson-bronze camp, Brook of Elah, Spear platform)

(() => {
  const INK = '#24130f';
  const STAGE_BETHLEHEM = 1;
  const STAGE_CAMEL = 2;
  const STAGE_VALLEY = 3;
  const PLAT_SPEAR = 2;
  const PICKUP_WATER = 0;
  const PICKUP_ARMOR = 1;
  const PICKUP_SMOOTH_STONE = 2;

  function drawCelCloud(ctx, x, y, s, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, 42 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 24 * s, y + 4 * s, 26 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 26 * s, y + 5 * s, 28 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawOliveTree(ctx, x, y, scale, worldTime, seed) {
    const sway = Math.sin(worldTime * 1.8 + seed) * 2.5 * scale;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    // Gnarled trunk
    ctx.fillStyle = '#6c4932';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.quadraticCurveTo(-5, -24, -4 + sway * 0.2, -46);
    ctx.lineTo(5 + sway * 0.2, -46);
    ctx.quadraticCurveTo(6, -24, 9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Silvery-sage cel-shaded olive canopy
    ctx.fillStyle = '#4e6f4c';
    ctx.beginPath();
    ctx.ellipse(-16 + sway, -50, 22, 16, -0.15, 0, Math.PI * 2);
    ctx.ellipse(16 + sway, -50, 22, 16, 0.15, 0, Math.PI * 2);
    ctx.ellipse(sway, -62, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sunlit top cel highlight
    ctx.fillStyle = '#7ba06c';
    ctx.beginPath();
    ctx.ellipse(-6 + sway, -68, 16, 8, -0.1, 0, Math.PI * 2);
    ctx.ellipse(14 + sway, -56, 12, 6, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCampTent(ctx, x, y, w, h, mainColor, trimColor, bannerColor, worldTime, seed) {
    const wave = Math.sin(worldTime * 5 + seed) * 5;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = mainColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, 0);
    ctx.quadraticCurveTo(-w * 0.28, -h * 0.65, 0, -h);
    ctx.quadraticCurveTo(w * 0.28, -h * 0.65, w * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Trim stripe & dark entrance
    ctx.fillStyle = trimColor;
    ctx.beginPath();
    ctx.moveTo(-w * 0.16, 0);
    ctx.lineTo(0, -h * 0.55);
    ctx.lineTo(w * 0.16, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Banner pole
    if (bannerColor) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, -h); ctx.lineTo(0, -h - 24);
      ctx.stroke();
      ctx.fillStyle = bannerColor;
      ctx.beginPath();
      ctx.moveTo(0, -h - 24);
      ctx.lineTo(20, -h - 19 + wave * 0.5);
      ctx.lineTo(0, -h - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackdrop(ctx, w, h, groundY, snapshot) {
    const cam = snapshot.cameraX || 0;
    const t = snapshot.worldTime || 0;
    const stageId = snapshot.stageId || STAGE_BETHLEHEM;

    // 1. Anime Cel-Shaded Sky Gradient per Biblical Biome
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    if (stageId === STAGE_BETHLEHEM) {
      // Warm morning-to-golden pastoral sky over Bethlehem
      sky.addColorStop(0, '#5a8eb8');
      sky.addColorStop(0.45, '#b8c8b4');
      sky.addColorStop(0.78, '#f0ce8c');
      sky.addColorStop(1, '#f7e1b0');
    } else if (stageId === STAGE_CAMEL) {
      // Escalates from golden road -> amber ambush canyon -> fiery dusk siege!
      const act = snapshot.camelAct || 1;
      if (act === 3) {
        sky.addColorStop(0, '#3a2232');
        sky.addColorStop(0.42, '#8b4135');
        sky.addColorStop(0.78, '#dc7f42');
        sky.addColorStop(1, '#f5c77c');
      } else if (act === 2) {
        sky.addColorStop(0, '#533542');
        sky.addColorStop(0.48, '#a65a3c');
        sky.addColorStop(0.82, '#e29e58');
        sky.addColorStop(1, '#f6d598');
      } else {
        sky.addColorStop(0, '#4f7a9e');
        sky.addColorStop(0.48, '#a4b2a8');
        sky.addColorStop(0.80, '#ebc27b');
        sky.addColorStop(1, '#f8dfab');
      }
    } else {
      // Dramatic golden-copper showdown sky over the Valley of Elah
      sky.addColorStop(0, '#313654');
      sky.addColorStop(0.42, '#7d4d4d');
      sky.addColorStop(0.76, '#d98a4c');
      sky.addColorStop(1, '#f6d28e');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Radiant Sun disc with crisp cel rings
    const sunX = w * 0.72;
    const sunY = stageId === STAGE_BETHLEHEM ? h * 0.22 : h * 0.28;
    const glow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 150);
    glow.addColorStop(0, 'rgba(255, 244, 198, 0.85)');
    glow.addColorStop(0.45, 'rgba(249, 200, 114, 0.28)');
    glow.addColorStop(1, 'rgba(249, 200, 114, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // Soft anime drifting clouds
    const cloudCol = stageId === STAGE_BETHLEHEM ? 'rgba(255, 250, 236, 0.78)' : 'rgba(252, 224, 182, 0.45)';
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 220) - cam * 0.04 + t * (5 + i * 0.4)) % (w + 260) + (w + 260)) % (w + 260) - 130;
      const cy = 54 + (i % 3) * 34;
      drawCelCloud(ctx, cx, cy, 0.75 + (i % 3) * 0.18, cloudCol);
    }

    // 3. Distant Hills of Judah (NO pyramids!)
    ctx.fillStyle = stageId === STAGE_VALLEY ? '#6c5a57' : '#85967e';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let sx = -40; sx <= w + 60; sx += 80) {
      const wx = sx + cam * 0.12;
      const hy = groundY - 122 - Math.sin(wx * 0.0028) * 34 - Math.cos(wx * 0.0052) * 18;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(w + 60, groundY);
    ctx.closePath();
    ctx.fill();

    // Stage 1: Bethlehem hillside village silhouette
    if (stageId === STAGE_BETHLEHEM) {
      const townOffset = -(cam * 0.16) % 900;
      for (let rep = -1; rep < 3; rep++) {
        const bx = townOffset + rep * 900 + 260;
        const by = groundY - 132;
        ctx.fillStyle = '#c9b38f';
        ctx.strokeStyle = 'rgba(36, 19, 15, 0.35)';
        ctx.lineWidth = 1.4;
        for (let hIdx = 0; hIdx < 6; hIdx++) {
          const hx = bx + hIdx * 34;
          const hh = 22 + (hIdx % 3) * 12;
          ctx.fillRect(hx, by - hh, 28, hh + 24);
          ctx.strokeRect(hx, by - hh, 28, hh + 24);
        }
        // Small stone arch dome
        ctx.fillStyle = '#e5d4b2';
        ctx.beginPath();
        ctx.arc(bx + 82, by - 34, 14, Math.PI, 0);
        ctx.fill();
      }
    }

    // 4. Midground Judean Terraced Hills / Canyon Walls
    ctx.fillStyle = stageId === STAGE_CAMEL && (snapshot.camelAct || 1) >= 2
      ? '#9b5c3b'
      : (stageId === STAGE_VALLEY ? '#7e6549' : '#6c8056');
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let sx = -40; sx <= w + 60; sx += 70) {
      const wx = sx + cam * 0.28;
      const amp = stageId === STAGE_CAMEL && (snapshot.camelAct || 1) === 2 ? 62 : 28;
      const hy = groundY - 68 - Math.sin(wx * 0.0044 + 1.2) * amp - Math.cos(wx * 0.0085) * 12;
      ctx.lineTo(sx, hy);
    }
    ctx.lineTo(w + 60, groundY);
    ctx.closePath();
    ctx.fill();

    // Stage 3: Opposing ridges — Israel Camp (left) & Philistine Camp (right)
    if (stageId === STAGE_VALLEY) {
      const isoX = -cam * 0.25 + 320;
      for (let i = 0; i < 6; i++) {
        drawCampTent(ctx, isoX + i * 74, groundY - 62 + (i % 2) * 8, 46, 36, '#e9dfc7', '#2c6c94', '#3d8cb8', t, i);
      }
      const philX = -cam * 0.25 + 1180;
      for (let i = 0; i < 6; i++) {
        drawCampTent(ctx, philX + i * 78, groundY - 60 + (i % 2) * 8, 50, 38, '#5a3533', '#b84231', '#c63d2d', t, i + 4);
      }
    }

    // Stage 2 Act 3: Israel Camp Watchtowers & Banners growing ahead!
    if (stageId === STAGE_CAMEL && (snapshot.camelAct || 1) >= 2) {
      const progress = Math.max(0, Math.min(1, (cam - 8200) / 5600));
      if (progress > 0) {
        const gateScale = 0.55 + progress * 0.75;
        const gx = w * 0.84 - progress * 40;
        const gy = groundY - 38;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.scale(gateScale, gateScale);
        ctx.fillStyle = '#c4a67d';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(-52, -74, 24, 90);
        ctx.strokeRect(-52, -74, 24, 90);
        ctx.fillRect(28, -74, 24, 90);
        ctx.strokeRect(28, -74, 24, 90);
        ctx.fillRect(-34, -46, 68, 22);
        ctx.strokeRect(-34, -46, 68, 22);
        // Fluttering blue-gold Israel banner
        ctx.fillStyle = '#2d7b99';
        ctx.fillRect(-40, -108, 4, 34);
        ctx.beginPath();
        ctx.moveTo(-36, -108);
        ctx.lineTo(-10, -100 + Math.sin(t * 7) * 4);
        ctx.lineTo(-36, -92);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Foreground Olive Trees, Low Limestone Walls & Bethlehem Sheep
    const propSpacing = 310;
    const first = Math.floor((cam * 0.55) / propSpacing) - 1;
    const last = first + Math.ceil(w / propSpacing) + 3;
    for (let i = first; i <= last; i++) {
      const px = i * propSpacing - cam * 0.55;
      if (stageId === STAGE_BETHLEHEM || (stageId === STAGE_CAMEL && (snapshot.camelAct || 1) === 1)) {
        drawOliveTree(ctx, px + 60, groundY - 8, 0.92 + (Math.abs(i) % 3) * 0.14, t, i * 1.3);
        // Low dry-stone shepherd wall segment
        ctx.fillStyle = '#d1c1a3';
        ctx.strokeStyle = 'rgba(36, 19, 15, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(px + 120, groundY - 18, 96, 16, 4);
        ctx.fill();
        ctx.stroke();
      } else if (stageId === STAGE_VALLEY) {
        drawOliveTree(ctx, px + 90, groundY - 8, 0.85, t, i * 2.1);
      } else {
        // Canyon stone pillars & torches
        ctx.fillStyle = '#7e4830';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(px + 80, groundY - 62, 26, 62, 5);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function drawWorldLandmarks(ctx, snapshot, groundY) {
    const t = snapshot.worldTime || 0;
    const chibi = window.CaminhoDeserto.ChibiRenderer;

    // Stage 1: Grazing Chibi sheep in Bethlehem pasture + Resting Spring & Camel
    if (snapshot.stageId === STAGE_BETHLEHEM && chibi && chibi.drawChibiSheep) {
      const sheepPositions = [260, 490, 1340, 2280, 6260, 7740, 8180];
      for (let i = 0; i < sheepPositions.length; i++) {
        chibi.drawChibiSheep(ctx, sheepPositions[i], groundY - 2, t, i + 1);
      }
      if (snapshot.oasisX > 0) {
        drawBrookPool(ctx, snapshot.oasisX, groundY, 132, t, snapshot.oasisUsed === 0);
      }
      if (snapshot.camelX > 0 && snapshot.player.mounted === 0) {
        drawRestingCamel(ctx, snapshot.camelX, groundY, t);
      }
    }

    // Stage 3: Shimmering Brook of Elah where David gathers 5 smooth stones!
    if (snapshot.stageId === STAGE_VALLEY && snapshot.creekX > 0) {
      drawBrookPool(ctx, snapshot.creekX, groundY, 940, t, true);
    }

    // Stage 2 / 3 Goal Archway (Israel Camp Gates)
    if (snapshot.stageId !== STAGE_BETHLEHEM) {
      const gx = snapshot.goalX;
      const gy = snapshot.goalY;
      const sealed = snapshot.bossIndex >= 0 && snapshot.bossActive !== 2;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.fillStyle = '#c4a67d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.fillRect(-38, -112, 18, 112);
      ctx.strokeRect(-38, -112, 18, 112);
      ctx.fillRect(20, -112, 18, 112);
      ctx.strokeRect(20, -112, 18, 112);
      ctx.fillRect(-44, -124, 88, 18);
      ctx.strokeRect(-44, -124, 88, 18);
      // Blue-gold Israel triumph arch glow
      ctx.fillStyle = sealed ? 'rgba(130, 50, 42, 0.35)' : 'rgba(120, 218, 255, 0.42)';
      ctx.fillRect(-20, -106, 40, 106);
      // Banner
      ctx.fillStyle = sealed ? '#8a352f' : '#2d7b99';
      ctx.beginPath();
      ctx.moveTo(0, -124); ctx.lineTo(0, -158); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -158);
      ctx.lineTo(30, -150 + Math.sin(t * 7) * 4);
      ctx.lineTo(0, -140);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBrookPool(ctx, centerX, groundY, width, t, sparkle) {
    ctx.save();
    ctx.fillStyle = '#3b9fc2';
    ctx.strokeStyle = '#d4f2ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(centerX, groundY + 4, width * 0.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (sparkle) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      const count = Math.min(8, Math.floor(width / 90));
      for (let i = 0; i < count; i++) {
        const sx = centerX - width * 0.38 + (i + 0.5) * (width * 0.76 / Math.max(1, count));
        const sw = 12 + Math.sin(t * 4 + i) * 5;
        ctx.fillRect(sx - sw * 0.5, groundY + 1 + (i % 2) * 4, sw, 2.4);
      }
    }
    ctx.restore();
  }

  function drawRestingCamel(ctx, x, y, t) {
    const breath = Math.sin(t * 2.5) * 1.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(36, 19, 15, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 38, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dba462';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -20 + breath, 30, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-2, -32 + breath, 12, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b84231';
    ctx.beginPath();
    ctx.roundRect(-14, -36 + breath, 24, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e5b270';
    ctx.beginPath();
    ctx.ellipse(26, -34 + breath, 12, 8, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Prompt pill
    ctx.fillStyle = '#24130f';
    ctx.strokeStyle = '#f1c475';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-34, -76 - Math.sin(t * 5) * 3, 68, 22, 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#faf1df';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('E · Montar', 0, -65 - Math.sin(t * 5) * 3);
    ctx.restore();
  }

  function drawPlatforms(ctx, snapshot, camLeft, camRight) {
    const t = snapshot.worldTime || 0;
    const isBeth = snapshot.stageId === STAGE_BETHLEHEM;
    for (let i = 0; i < snapshot.platformCount; i++) {
      const p = snapshot.platforms[i];
      if (!p || p.w <= 0) continue;
      if (p.x + p.w < camLeft - 40 || p.x > camRight + 40) continue;

      if (p.kind === PLAT_SPEAR) {
        // Goliath's embedded bronze spear acting as a temporary platform!
        ctx.save();
        ctx.fillStyle = '#8b5e36';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 5);
        ctx.fill();
        ctx.stroke();
        // Glowing bronze spear tip
        ctx.fillStyle = '#ffe28a';
        ctx.beginPath();
        ctx.moveTo(p.x + p.w - 4, p.y - 3);
        ctx.lineTo(p.x + p.w + 18, p.y + p.h * 0.5);
        ctx.lineTo(p.x + p.w - 4, p.y + p.h + 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Shimmer edge signaling jumpable surface
        ctx.strokeStyle = `rgba(255, 240, 160, ${0.55 + Math.sin(t * 14) * 0.3})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(p.x + 6, p.y + 1);
        ctx.lineTo(p.x + p.w - 6, p.y + 1);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Ground & elevated limestone/sandstone ledges
      ctx.save();
      const topColor = isBeth ? '#6c9852' : (snapshot.stageId === STAGE_VALLEY ? '#9b875e' : '#c89b62');
      const bodyColor = isBeth ? '#8a6d4f' : (snapshot.stageId === STAGE_VALLEY ? '#6f543e' : '#85563b');
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, p.kind === 1 ? 8 : 2);
      ctx.fill();
      ctx.stroke();

      // Cel-shaded top turf / stone lip
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.roundRect(p.x + 1, p.y + 1, p.w - 2, p.kind === 1 ? 9 : 14, 5);
      ctx.fill();

      // Subtle strata accent
      ctx.strokeStyle = 'rgba(250, 232, 196, 0.22)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x + 8, p.y + 20);
      ctx.lineTo(p.x + p.w - 8, p.y + 20);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPickups(ctx, snapshot, camLeft, camRight) {
    const t = snapshot.worldTime || 0;
    for (let i = 0; i < snapshot.waterCount; i++) {
      const w = snapshot.waters[i];
      if (!w || w.active !== 1) continue;
      if (w.x < camLeft - 40 || w.x > camRight + 40) continue;
      const by = w.y + Math.sin(t * 4.2 + (w.bobPhase || 0)) * 5;

      ctx.save();
      ctx.translate(w.x, by);
      if (w.kind === PICKUP_SMOOTH_STONE) {
        // Gleaming Smooth Stone from Brook of Elah!
        const r = 13 + Math.sin(t * 8) * 2;
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.6);
        g.addColorStop(0, 'rgba(140, 238, 255, 0.78)');
        g.addColorStop(1, 'rgba(140, 238, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c8f1ff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(0, 0, 11, 8.5, -0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(-3.5, -2.5, 2.8, 0, Math.PI * 2); ctx.fill();
      } else if (w.kind === PICKUP_ARMOR) {
        // Protection / Mantle blessing shield emblem
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
        g.addColorStop(0, 'rgba(241, 196, 117, 0.65)');
        g.addColorStop(1, 'rgba(241, 196, 117, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2c769';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(0, -13); ctx.lineTo(11, -8); ctx.lineTo(9, 4); ctx.lineTo(0, 13); ctx.lineTo(-9, 4); ctx.lineTo(-11, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#2d7b99';
        ctx.beginPath();
        ctx.moveTo(0, -7); ctx.lineTo(5, -4); ctx.lineTo(4, 2); ctx.lineTo(0, 7); ctx.lineTo(-4, 2); ctx.lineTo(-5, -4);
        ctx.closePath();
        ctx.fill();
      } else {
        // Water drop amphora (Stamina)
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 19);
        g.addColorStop(0, 'rgba(91, 176, 189, 0.55)');
        g.addColorStop(1, 'rgba(91, 176, 189, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#4ec2de';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -13);
        ctx.bezierCurveTo(10, -1, 11, 11, 0, 12);
        ctx.bezierCurveTo(-11, 11, -10, -1, 0, -13);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#dff8ff';
        ctx.beginPath(); ctx.ellipse(-3, 2, 2.2, 4.2, -0.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawHazards(ctx, snapshot, camLeft, camRight) {
    const isCamel = snapshot.stageId === STAGE_CAMEL;
    for (let i = 0; i < snapshot.hazardCount; i++) {
      const hz = snapshot.hazards[i];
      if (!hz || hz.active !== 1) continue;
      if (hz.x + hz.w < camLeft - 40 || hz.x > camRight + 40) continue;
      ctx.save();
      if (isCamel) {
        // Wooden ambush barricade with iron tips
        ctx.fillStyle = '#6c4028';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.fillRect(hz.x, hz.y + 8, hz.w, hz.h - 8);
        ctx.strokeRect(hz.x, hz.y + 8, hz.w, hz.h - 8);
        const spikes = Math.max(3, Math.floor(hz.w / 18));
        ctx.fillStyle = '#d4d8dd';
        for (let s = 0; s < spikes; s++) {
          const sx = hz.x + 8 + s * (hz.w - 16) / Math.max(1, spikes - 1);
          ctx.beginPath();
          ctx.moveTo(sx - 6, hz.y + 10);
          ctx.lineTo(sx, hz.y - 6);
          ctx.lineTo(sx + 6, hz.y + 10);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // Sharp stakes / thorny brambles
        ctx.fillStyle = snapshot.stageId === STAGE_BETHLEHEM ? '#5d4a34' : '#85705a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        const count = Math.max(3, Math.floor(hz.w / 16));
        for (let s = 0; s < count; s++) {
          const sx = hz.x + s * (hz.w / count);
          const sw = hz.w / count;
          ctx.beginPath();
          ctx.moveTo(sx, hz.y + hz.h);
          ctx.lineTo(sx + sw * 0.5, hz.y);
          ctx.lineTo(sx + sw, hz.y + hz.h);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  function drawAltars(ctx, snapshot, camLeft, camRight) {
    const t = snapshot.worldTime || 0;
    for (let i = 0; i < snapshot.altarCount; i++) {
      const a = snapshot.altars[i];
      if (!a || a.active !== 1) continue;
      if (a.x < camLeft - 60 || a.x > camRight + 60) continue;

      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.fillStyle = '#9e8f77';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(-24, -18, 48, 18, 4);
      ctx.roundRect(-17, -34, 34, 16, 4);
      ctx.fill();
      ctx.stroke();

      if (a.activated === 1) {
        const flicker = Math.sin(t * 14 + i) * 3;
        const g = ctx.createRadialGradient(0, -44, 4, 0, -44, 46);
        g.addColorStop(0, 'rgba(255, 224, 128, 0.72)');
        g.addColorStop(1, 'rgba(241, 148, 52, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, -44, 46, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f28c28';
        ctx.beginPath();
        ctx.moveTo(-10, -34);
        ctx.quadraticCurveTo(0, -68 + flicker, 10, -34);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff3aa';
        ctx.beginPath();
        ctx.moveTo(-5, -34);
        ctx.quadraticCurveTo(0, -54 + flicker * 0.6, 5, -34);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  window.CaminhoDeserto = window.CaminhoDeserto || {};
  window.CaminhoDeserto.BiblicalParallax = {
    drawBackdrop,
    drawWorldLandmarks,
    drawPlatforms,
    drawPickups,
    drawHazards,
    drawAltars,
  };
})();
