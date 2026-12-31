// Preloader + SpriteAnimator for real 2K sliced spritesheets & manifest.json.
// Draws every sprite anchored strictly at bottom-center (pivot x=0.5, y=1.0) with distortion-free mirroring.

(() => {
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Falha ao carregar imagem: ${src}`));
      img.src = src;
    });
  }

  class AssetStore {
    constructor() {
      this.manifest = null;
      this.sprites = {};
      this.tiles = {};
      this.bg = {};
    }

    async loadAll(manifestUrl, onProgress) {
      const resp = await fetch(manifestUrl, { cache: 'no-store' });
      if (!resp.ok) throw new Error(`HTTP ${resp.status} ao carregar manifest.json`);
      this.manifest = await resp.json();

      const tasks = [];
      for (const [k, meta] of Object.entries(this.manifest.sprites || {})) {
        tasks.push({ type: 'sprite', key: k, src: meta.src, meta });
      }
      for (const [k, meta] of Object.entries(this.manifest.tiles || {})) {
        tasks.push({ type: 'tile', key: k, src: meta.src, meta });
      }
      for (const [k, meta] of Object.entries(this.manifest.bg || {})) {
        tasks.push({ type: 'bg', key: k, src: meta.src, meta });
      }

      let done = 0;
      const total = Math.max(1, tasks.length);
      if (onProgress) onProgress(0, total, 'Iniciando...');

      await Promise.all(tasks.map(async (t) => {
        const img = await loadImage(t.src);
        if (t.type === 'sprite') this.sprites[t.key] = { img, meta: t.meta };
        else if (t.type === 'tile') this.tiles[t.key] = { img, meta: t.meta };
        else this.bg[t.key] = { img, meta: t.meta };
        done += 1;
        if (onProgress) onProgress(done, total, t.key);
      }));

      return this;
    }
  }

  class SpriteAnimator {
    constructor(store, sheetName, defaultAnim) {
      this.store = store;
      this.sheetName = sheetName;
      this.animName = defaultAnim || 'idle';
      this.frameIndex = 0;
      this.timer = 0;
      this.finished = false;
    }

    setSheet(sheetName, animName) {
      if (this.sheetName === sheetName) {
        if (animName) this.play(animName, false);
        return;
      }
      this.sheetName = sheetName;
      const entry = this.store.sprites[sheetName];
      const firstAnim = entry ? Object.keys(entry.meta.animations)[0] : 'idle';
      this.play(animName || firstAnim, true);
    }

    play(animName, forceReset) {
      const entry = this.store.sprites[this.sheetName];
      if (!entry || !entry.meta.animations[animName]) return;
      if (!forceReset && this.animName === animName) return;
      this.animName = animName;
      this.frameIndex = 0;
      this.timer = 0;
      this.finished = false;
    }

    update(dt) {
      const entry = this.store.sprites[this.sheetName];
      if (!entry) return;
      const anim = entry.meta.animations[this.animName];
      if (!anim) return;
      const fps = anim.fps || 8;
      const frameDur = 1 / fps;
      this.timer += dt;
      while (this.timer >= frameDur) {
        this.timer -= frameDur;
        if (this.frameIndex + 1 < anim.frames) {
          this.frameIndex += 1;
        } else if (anim.loop !== false) {
          this.frameIndex = 0;
        } else {
          this.frameIndex = anim.frames - 1;
          this.finished = true;
          break;
        }
      }
    }

    statusLabel() {
      const entry = this.store.sprites[this.sheetName];
      const anim = entry && entry.meta.animations[this.animName];
      const total = anim ? anim.frames : 1;
      return `${this.sheetName}:${this.animName} [${this.frameIndex + 1}/${total}]`;
    }

    draw(ctx, x, y, facing, scale) {
      const entry = this.store.sprites[this.sheetName];
      if (!entry) return;
      const { img, meta } = entry;
      const anim = meta.animations[this.animName] || Object.values(meta.animations)[0];
      if (!anim) return;
      const fw = meta.frameWidth;
      const fh = meta.frameHeight;
      const sx = Math.min(this.frameIndex, anim.frames - 1) * fw;
      const sy = anim.row * fh;
      const sc = scale || 1;
      const dw = fw * sc;
      const dh = fh * sc;

      ctx.save();
      ctx.translate(x, y);
      ctx.scale(facing >= 0 ? 1 : -1, 1);
      // Bottom-center pivot (pad_bottom = 4px inside source frame)
      ctx.drawImage(img, sx, sy, fw, fh, -dw * 0.5, -dh + 4 * sc, dw, dh);
      ctx.restore();
    }
  }

  const root = typeof window !== 'undefined' ? window : globalThis;
  root.CaminhoDeserto = root.CaminhoDeserto || {};
  root.CaminhoDeserto.AssetStore = AssetStore;
  root.CaminhoDeserto.SpriteAnimator = SpriteAnimator;
})();
