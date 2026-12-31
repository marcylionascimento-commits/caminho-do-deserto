// Dynamic atmospheric lighting, warm flickering Altar PointLights, Corte da Uncao light,
// and selective UnrealBloomPass with graceful fallback to direct WebGL rendering.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export class LightingAndBloom {
  constructor(renderer, scene, camera, width, height) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.composer = null;
    this.bloomPass = null;
    this.useBloom = false;

    // Dramatic sunset atmosphere (Kingdom: Two Crowns dusk)
    scene.fog = new THREE.FogExp2('#2e1c29', 0.0155);

    this.hemiLight = new THREE.HemisphereLight('#f6b47c', '#2b1e2e', 1.15);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffcf87', 1.35);
    this.sunLight.position.set(16, 12, 10);
    scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#72527e', 0.45);
    this.rimLight.position.set(-18, 6, -8);
    scene.add(this.rimLight);

    // Pool of 3 warm Altar/Campfire PointLights
    this.altarLights = [];
    for (let i = 0; i < 3; i += 1) {
      const l = new THREE.PointLight('#ff8f34', 0, 14, 1.35);
      l.position.set(0, 1.35, 1.1);
      scene.add(l);
      this.altarLights.push(l);
    }

    // Golden tracking PointLight for Corte da Uncao / Anointed Stone
    this.specialLight = new THREE.PointLight('#ffd86b', 0, 11, 1.25);
    this.specialLight.position.set(0, 1.2, 1.2);
    scene.add(this.specialLight);

    // Subtle player warm backlight for silhouette readability at dusk
    this.playerGlow = new THREE.PointLight('#ffb770', 1.2, 6.5, 1.6);
    this.playerGlow.position.set(0, 1.2, 1.8);
    scene.add(this.playerGlow);

    this._initPostProcessing(width, height);
  }

  _initPostProcessing(width, height) {
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, width), Math.max(1, height)),
        0.42, // subtle strength
        0.36, // soft radius
        0.78  // selective threshold: fire, sparks, golden waves only
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
      this.useBloom = true;
    } catch (_err) {
      this.composer = null;
      this.useBloom = false;
    }
  }

  update(time, altarWorldPositions, activeWavePos, playerPos) {
    for (let i = 0; i < this.altarLights.length; i += 1) {
      const l = this.altarLights[i];
      const info = altarWorldPositions[i];
      if (info && info.lit) {
        const flicker =
          Math.sin(time * 9.3 + i * 2.1) * 0.14 +
          Math.sin(time * 17.7 + i * 0.9) * 0.08 +
          Math.cos(time * 4.7 + i) * 0.06;
        l.position.set(info.x, info.y + 1.85, 1.35);
        l.intensity = Math.max(1.4, 2.55 + flicker * 2.1);
      } else {
        l.intensity = 0;
      }
    }

    if (activeWavePos) {
      this.specialLight.position.set(activeWavePos.x, activeWavePos.y + 0.55, 1.5);
      this.specialLight.intensity = 2.6;
    } else {
      this.specialLight.intensity = 0;
    }

    if (playerPos) {
      this.playerGlow.position.set(playerPos.x, playerPos.y + 1.1, 1.85);
    }
  }

  resize(width, height) {
    if (this.composer) {
      this.composer.setSize(Math.max(1, width), Math.max(1, height));
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.max(1, width), Math.max(1, height));
    }
  }

  render() {
    if (this.useBloom && this.composer) {
      try {
        this.composer.render();
        return;
      } catch (_err) {
        this.useBloom = false;
      }
    }
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.composer) {
      this.composer.dispose();
    }
  }
}
