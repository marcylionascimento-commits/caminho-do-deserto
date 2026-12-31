// Lightweight atmospheric lighting (zero EffectComposer/UnrealBloomPass).
// Uses at most 2 active dynamic PointLights + direct WebGL rendering for stable 30 FPS.
// Visual bloom halos are handled by lightweight additive sprite layers in scene_25d.js.

import * as THREE from 'three';

export class LightingAndBloom {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.useBloom = false;

    scene.fog = new THREE.FogExp2('#2e1c29', 0.0155);

    this.hemiLight = new THREE.HemisphereLight('#f6b47c', '#2b1e2e', 1.25);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffcf87', 1.38);
    this.sunLight.position.set(16, 12, 10);
    this.sunLight.castShadow = false;
    scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#72527e', 0.48);
    this.rimLight.position.set(-18, 6, -8);
    this.rimLight.castShadow = false;
    scene.add(this.rimLight);

    // Max 2 active dynamic PointLights (no dynamic shadows)
    this.altarLight = new THREE.PointLight('#ff8f34', 0, 15, 1.3);
    this.altarLight.position.set(0, 1.85, 1.35);
    this.altarLight.castShadow = false;
    scene.add(this.altarLight);

    this.specialLight = new THREE.PointLight('#ffd86b', 0, 14, 1.2);
    this.specialLight.position.set(0, 1.4, 1.6);
    this.specialLight.castShadow = false;
    scene.add(this.specialLight);
  }

  update(time, altarX, altarY, altarLit, specialX, specialY, specialIntensity) {
    if (altarLit) {
      const flicker =
        Math.sin(time * 9.3) * 0.14 +
        Math.sin(time * 17.7) * 0.08 +
        Math.cos(time * 4.7) * 0.06;
      this.altarLight.position.set(altarX, altarY + 1.9, 1.35);
      this.altarLight.intensity = Math.max(1.5, 2.75 + flicker * 2.0);
    } else {
      this.altarLight.intensity = 0;
    }

    if (specialIntensity > 0.01) {
      this.specialLight.position.set(specialX, specialY + 0.65, 1.6);
      this.specialLight.intensity = specialIntensity;
    } else {
      this.specialLight.intensity = 0;
    }
  }

  resize() {
    // Direct rendering needs no composer resize
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    // Nothing to dispose without post-processing buffers
  }
}
