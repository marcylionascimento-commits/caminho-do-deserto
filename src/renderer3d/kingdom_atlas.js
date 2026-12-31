// Real Hi-Bit Pixel Art texture atlas loader for Kingdom: Two Crowns HD-2D assets.
// Loads web/assets/kingdom/manifest.json and all transparent spritesheets/props
// with THREE.NearestFilter so pixel edges stay razor-sharp under dynamic Three.js lighting.

import * as THREE from 'three';

function configurePixelTex(tex, wrapRepeat = false) {
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (wrapRepeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

export function setSheetFrame(tex, col, row, cols, rows) {
  if (!tex) return;
  const rx = 1 / cols;
  const ry = 1 / rows;
  const ox = col * rx;
  // In Three.js flipY=true, row 0 (top of PNG) maps to v in [1 - ry, 1]
  const oy = 1 - (row + 1) * ry;
  if (tex.repeat.x !== rx || tex.repeat.y !== ry) {
    tex.repeat.set(rx, ry);
  }
  if (tex.offset.x !== ox || tex.offset.y !== oy) {
    tex.offset.set(ox, oy);
  }
}

export class KingdomSpriteAtlas {
  constructor(basePath = 'assets/kingdom') {
    this.basePath = basePath.replace(/\/+$/, '');
    this.manifest = null;
    this.sprites = {};
    this.props = {};
    this.loaded = false;
  }

  async loadAll(onProgress = null) {
    const res = await fetch(`${this.basePath}/manifest.json?v=0.8.1`, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`manifest.json HTTP ${res.status}`);
    }
    this.manifest = await res.json();

    const loader = new THREE.TextureLoader();
    const spriteEntries = Object.entries(this.manifest.sprites || {});
    const propEntries = Object.entries(this.manifest.props || {});
    const total = spriteEntries.length + propEntries.length;
    let done = 0;

    const loadOne = (url, wrapRepeat = false) =>
      new Promise((resolve, reject) => {
        loader.load(
          url,
          (tex) => resolve(configurePixelTex(tex, wrapRepeat)),
          undefined,
          (err) => reject(err || new Error(`Failed loading ${url}`))
        );
      });

    for (const [name, spec] of spriteEntries) {
      const baseTex = await loadOne(`${this.basePath}/${spec.file}`, false);
      this.sprites[name] = {
        tex: baseTex,
        cols: spec.cols,
        rows: spec.rows,
        frameW: spec.frameW,
        frameH: spec.frameH,
      };
      done += 1;
      if (onProgress) onProgress(done, total, name);
    }

    for (const [name, spec] of propEntries) {
      const isTiled = name === 'ground_tile' || name === 'ledge_tile';
      const tex = await loadOne(`${this.basePath}/${spec.file}`, isTiled);
      this.props[name] = tex;
      done += 1;
      if (onProgress) onProgress(done, total, name);
    }

    this.loaded = true;
    return this;
  }

  cloneSheet(name) {
    const entry = this.sprites[name];
    if (!entry) return null;
    const t = entry.tex.clone();
    t.image = entry.tex.image;
    t.needsUpdate = true;
    setSheetFrame(t, 0, 0, entry.cols, entry.rows);
    return { tex: t, cols: entry.cols, rows: entry.rows };
  }

  cloneTiled(name, repeatX) {
    const base = this.props[name];
    if (!base) return null;
    const t = base.clone();
    t.image = base.image;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(repeatX, 1);
    t.needsUpdate = true;
    return t;
  }

  dispose() {
    for (const entry of Object.values(this.sprites)) {
      entry.tex?.dispose();
    }
    for (const tex of Object.values(this.props)) {
      tex?.dispose();
    }
  }
}
