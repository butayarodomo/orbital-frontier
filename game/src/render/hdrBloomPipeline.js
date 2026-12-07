// Self-contained NaN-safe WebGL2 HalfFloatType selective HDR bloom + ACES Filmic post-processing pipeline.

import * as THREE from '../../vendor/three.module.min.js';

export function createHdrBloomPipeline(renderer, initialWidth, initialHeight) {
  const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
  let supported = isWebGL2;

  const rtOpts = {
    type: isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
  };

  let sceneRT = new THREE.WebGLRenderTarget(initialWidth, initialHeight, { ...rtOpts, depthBuffer: true });
  let brightRT = new THREE.WebGLRenderTarget(Math.max(1, initialWidth >> 1), Math.max(1, initialHeight >> 1), rtOpts);
  let blurH = new THREE.WebGLRenderTarget(Math.max(1, initialWidth >> 2), Math.max(1, initialHeight >> 2), rtOpts);
  let blurV = new THREE.WebGLRenderTarget(Math.max(1, initialWidth >> 2), Math.max(1, initialHeight >> 2), rtOpts);

  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadGeo = new THREE.PlaneGeometry(2, 2);

  const brightMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: null },
      uThreshold: { value: 1.04 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uThreshold;
      varying vec2 vUv;
      void main() {
        vec4 tex = texture2D(tDiffuse, vUv);
        vec3 c = clamp(tex.rgb, vec3(0.0), vec3(12.0));
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float soft = smoothstep(uThreshold - 0.16, uThreshold + 0.35, lum);
        gl_FragColor = vec4(c * soft, 1.0);
      }
    `,
  });

  const blurMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: null },
      uTexelStep: { value: new THREE.Vector2(0.002, 0.0) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexelStep;
      varying vec2 vUv;
      void main() {
        vec3 acc = texture2D(tDiffuse, vUv).rgb * 0.227027;
        acc += texture2D(tDiffuse, vUv + uTexelStep * 1.3846).rgb * 0.316216;
        acc += texture2D(tDiffuse, vUv - uTexelStep * 1.3846).rgb * 0.316216;
        acc += texture2D(tDiffuse, vUv + uTexelStep * 3.2308).rgb * 0.070270;
        acc += texture2D(tDiffuse, vUv - uTexelStep * 3.2308).rgb * 0.070270;
        gl_FragColor = vec4(clamp(acc, vec3(0.0), vec3(12.0)), 1.0);
      }
    `,
  });

  const compositeMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: null },
      tBloom: { value: null },
      uBloomStrength: { value: 0.36 },
      uExposure: { value: 1.08 },
      uVignette: { value: 0.16 },
      uFlash: { value: 0.0 },
      uPulseStrength: { value: 0.0 },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tScene;
      uniform sampler2D tBloom;
      uniform float uBloomStrength;
      uniform float uExposure;
      uniform float uVignette;
      uniform float uFlash;
      uniform float uPulseStrength;
      varying vec2 vUv;

      vec3 acesFilmic(vec3 x) {
        float a = 2.51;
        float b = 0.03;
        float c = 2.43;
        float d = 0.59;
        float e = 0.14;
        return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
      }

      void main() {
        vec2 uv = vUv;
        float dist = distance(uv, vec2(0.5));
        if (uPulseStrength > 0.001) {
          vec2 dir = normalize(uv - vec2(0.5) + vec2(1e-5));
          float ring = exp(-pow((dist - 0.36) * 10.0, 2.0));
          uv -= dir * ring * uPulseStrength * 0.012;
        }
        vec3 hdr = clamp(texture2D(tScene, uv).rgb, vec3(0.0), vec3(14.0));
        vec3 glow = clamp(texture2D(tBloom, uv).rgb, vec3(0.0), vec3(12.0));
        vec3 combined = (hdr + glow * uBloomStrength) * uExposure;
        combined += vec3(0.18, 0.45, 0.72) * clamp(uFlash, 0.0, 0.5);
        vec3 mapped = acesFilmic(combined);
        float vig = mix(1.0, smoothstep(0.9, 0.36, dist), uVignette);
        mapped *= vig;
        vec3 srgb = pow(max(vec3(0.0001), mapped), vec3(1.0 / 2.2));
        gl_FragColor = vec4(srgb, 1.0);
      }
    `,
  });

  const passMesh = new THREE.Mesh(quadGeo, brightMat);
  const passScene = new THREE.Scene();
  passScene.add(passMesh);

  const stats = { calls: 0, triangles: 0, geometries: 0, textures: 0 };

  return {
    getStats: () => stats,

    setSize(w, h) {
      const rw = Math.max(2, Math.round(w));
      const rh = Math.max(2, Math.round(h));
      sceneRT.setSize(rw, rh);
      brightRT.setSize(Math.max(2, rw >> 1), Math.max(2, rh >> 1));
      blurH.setSize(Math.max(2, rw >> 2), Math.max(2, rh >> 2));
      blurV.setSize(Math.max(2, rw >> 2), Math.max(2, rh >> 2));
    },

    render(scene, camera, flashIntensity = 0, pulseStrength = 0) {
      if (!supported) {
        renderer.setRenderTarget(null);
        renderer.render(scene, camera);
        return;
      }

      renderer.setRenderTarget(sceneRT);
      renderer.clear();
      renderer.render(scene, camera);
      stats.calls = renderer.info.render.calls;
      stats.triangles = renderer.info.render.triangles;
      stats.geometries = renderer.info.memory.geometries;
      stats.textures = renderer.info.memory.textures;

      // Extract HDR > threshold luminance
      passMesh.material = brightMat;
      brightMat.uniforms.tDiffuse.value = sceneRT.texture;
      renderer.setRenderTarget(brightRT);
      renderer.render(passScene, orthoCam);

      // Separable Gaussian passes
      passMesh.material = blurMat;
      blurMat.uniforms.tDiffuse.value = brightRT.texture;
      blurMat.uniforms.uTexelStep.value.set(1.5 / Math.max(1, blurH.width), 0);
      renderer.setRenderTarget(blurH);
      renderer.render(passScene, orthoCam);

      blurMat.uniforms.tDiffuse.value = blurH.texture;
      blurMat.uniforms.uTexelStep.value.set(0, 1.5 / Math.max(1, blurV.height));
      renderer.setRenderTarget(blurV);
      renderer.render(passScene, orthoCam);

      // Repeat blur slightly wider for smooth bloom halo
      blurMat.uniforms.tDiffuse.value = blurV.texture;
      blurMat.uniforms.uTexelStep.value.set(2.4 / Math.max(1, blurH.width), 0);
      renderer.setRenderTarget(blurH);
      renderer.render(passScene, orthoCam);

      blurMat.uniforms.tDiffuse.value = blurH.texture;
      blurMat.uniforms.uTexelStep.value.set(0, 2.4 / Math.max(1, blurV.height));
      renderer.setRenderTarget(blurV);
      renderer.render(passScene, orthoCam);

      // Composite ACES Filmic + vignette to screen
      passMesh.material = compositeMat;
      compositeMat.uniforms.tScene.value = sceneRT.texture;
      compositeMat.uniforms.tBloom.value = blurV.texture;
      compositeMat.uniforms.uFlash.value = flashIntensity;
      compositeMat.uniforms.uPulseStrength.value = pulseStrength;
      renderer.setRenderTarget(null);
      renderer.render(passScene, orthoCam);
    },

    dispose() {
      sceneRT.dispose();
      brightRT.dispose();
      blurH.dispose();
      blurV.dispose();
      quadGeo.dispose();
      brightMat.dispose();
      blurMat.dispose();
      compositeMat.dispose();
    },
  };
}
