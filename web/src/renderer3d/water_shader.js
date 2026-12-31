// Kingdom: Two Crowns inspired real-time planar water reflection system.
// Renders the scene from an inverted reflection camera into a half-res RenderTarget,
// then displays a rippled GLSL water plane at Y in [-4.6, 0.0], Z = 0.25.

import * as THREE from 'three';

const WATER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec4 vClipPos;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vClipPos = projectionMatrix * viewMatrix * wp;
    gl_Position = vClipPos;
  }
`;

const WATER_FRAGMENT = /* glsl */ `
  uniform sampler2D uReflectTex;
  uniform float uTime;
  uniform float uHorizonScreenY;
  uniform float uFireX;
  uniform float uFireIntensity;
  uniform float uSpecialX;
  uniform float uSpecialIntensity;
  uniform vec3 uWaterTint;
  uniform vec3 uDeepTint;
  uniform vec3 uHorizonGlow;
  varying vec2 vUv;
  varying vec4 vClipPos;
  varying vec3 vWorldPos;

  void main() {
    // NDC -> [0, 1] screen UV
    vec2 screenUv = (vClipPos.xy / vClipPos.w) * 0.5 + 0.5;
    float depth = clamp(1.0 - vUv.y, 0.0, 1.0); // 0 at shoreline (Y=0), 1 at bottom

    // Mirror vertically across the shoreline Y=0 screen position
    float distFromShore = max(0.0, uHorizonScreenY - screenUv.y);
    float reflY = clamp(uHorizonScreenY + distFromShore * 0.96, 0.004, 0.996);

    // Calm Kingdom: Two Crowns horizontal glassy ripples (no diagonal zigzags)
    float waveA = sin(depth * 95.0 - uTime * 2.2 + vWorldPos.x * 1.1);
    float waveB = sin(depth * 165.0 + uTime * 1.6 - vWorldPos.x * 2.1);
    float waveC = cos(vWorldPos.x * 2.4 + uTime * 0.9);
    float rippleAmp = (0.0008 + depth * 0.0038);
    float offsetX = (waveA * 0.50 + waveB * 0.30 + waveC * 0.20) * rippleAmp;
    float offsetY = sin(depth * 60.0 + uTime * 1.8) * rippleAmp * 0.22;

    vec2 rUv = vec2(clamp(screenUv.x + offsetX, 0.003, 0.997), clamp(reflY + offsetY, 0.003, 0.997));
    vec3 refl = texture2D(uReflectTex, rUv).rgb;

    // Tint & deepen water with distance from shoreline
    vec3 tint = mix(uWaterTint, uDeepTint, smoothstep(0.0, 0.88, depth));
    vec3 col = mix(refl * tint * 0.92, uDeepTint * 0.42, smoothstep(0.14, 0.96, depth) * 0.58);

    // Subtle horizontal shimmer bands catching twilight sky
    float band = smoothstep(0.75, 1.0, sin(depth * 110.0 - uTime * 1.9 + waveC)) * (1.0 - depth * 0.65);
    col += uHorizonGlow * band * 0.08;

    // Dynamic shimmering reflection trail from lit Altar fire
    float fireDx = abs(vWorldPos.x - uFireX);
    float fireColumn = exp(-fireDx * fireDx * 0.14) * uFireIntensity;
    float fireShimmer = 0.6 + 0.4 * sin(depth * 56.0 - uTime * 7.5 + waveB * 2.0);
    col += vec3(1.0, 0.54, 0.18) * fireColumn * fireShimmer * (1.0 - depth * 0.52) * 0.55;

    // Golden trail from Corte da Uncao wave
    float specDx = abs(vWorldPos.x - uSpecialX);
    float specCol = exp(-specDx * specDx * 0.18) * uSpecialIntensity;
    col += vec3(1.0, 0.84, 0.36) * specCol * (0.7 + 0.3 * waveA) * 0.65;

    // Crisp sunset shoreline contact line at Y = 0
    float shoreLine = exp(-depth * 70.0);
    float shoreRipple = 0.72 + 0.28 * sin(vWorldPos.x * 5.0 + uTime * 2.4);
    col += uHorizonGlow * shoreLine * shoreRipple * 0.78;

    // Horizontal scanline glint & subtle edge vignette
    float glint = smoothstep(0.92, 1.0, waveA * waveB) * (1.0 - depth * 0.7);
    col += uHorizonGlow * glint * 0.18;

    float edgeX = abs(screenUv.x - 0.5) * 2.0;
    float vignette = 1.0 - smoothstep(0.55, 1.18, edgeX) * 0.42 - depth * 0.28;
    col *= vignette;

    gl_FragColor = vec4(col, 0.97);
  }
`;

export class WaterReflectionSystem {
  constructor(renderer, scene, camera, width, height) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.reflectRT = new THREE.WebGLRenderTarget(
      Math.max(256, Math.floor(width * 0.5)),
      Math.max(144, Math.floor(height * 0.5)),
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        depthBuffer: true,
      }
    );

    this.uniforms = {
      uReflectTex: { value: this.reflectRT.texture },
      uTime: { value: 0 },
      uHorizonScreenY: { value: 0.32 },
      uFireX: { value: 15.8 },
      uFireIntensity: { value: 1.0 },
      uSpecialX: { value: -999.0 },
      uSpecialIntensity: { value: 0.0 },
      uWaterTint: { value: new THREE.Color('#d9b6a8') },
      uDeepTint: { value: new THREE.Color('#191624') },
      uHorizonGlow: { value: new THREE.Color('#ffaf5c') },
    };

    const geo = new THREE.PlaneGeometry(140, 5.2, 1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERTEX,
      fragmentShader: WATER_FRAGMENT,
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(25, -2.6, 0.25);
    this.mesh.renderOrder = 20;
    this.scene.add(this.mesh);

    this._projVec = new THREE.Vector3();
  }

  resize(width, height) {
    this.reflectRT.setSize(
      Math.max(256, Math.floor(width * 0.5)),
      Math.max(144, Math.floor(height * 0.5))
    );
  }

  renderReflection(time, hiddenObjects, fireX, fireIntensity, specialX, specialIntensity) {
    this.uniforms.uTime.value = time;
    this.uniforms.uFireX.value = fireX;
    this.uniforms.uFireIntensity.value = fireIntensity;
    this.uniforms.uSpecialX.value = specialX;
    this.uniforms.uSpecialIntensity.value = specialIntensity;

    // Keep water plane centered on camera X
    this.mesh.position.x = this.camera.position.x;

    // Project shoreline (camera.x, 0, 0) to screen UV Y
    this._projVec.set(this.camera.position.x, 0, 0);
    this._projVec.project(this.camera);
    this.uniforms.uHorizonScreenY.value = this._projVec.y * 0.5 + 0.5;

    // Hide water mesh + foreground reeds during reflection capture pass
    const prevWaterVis = this.mesh.visible;
    const prevStates = [];
    this.mesh.visible = false;
    if (hiddenObjects) {
      for (let i = 0; i < hiddenObjects.length; i += 1) {
        prevStates.push(hiddenObjects[i].visible);
        hiddenObjects[i].visible = false;
      }
    }

    const prevTarget = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.reflectRT);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(prevTarget);

    this.mesh.visible = prevWaterVis;
    if (hiddenObjects) {
      for (let i = 0; i < hiddenObjects.length; i += 1) {
        hiddenObjects[i].visible = prevStates[i];
      }
    }
  }

  dispose() {
    this.reflectRT.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
