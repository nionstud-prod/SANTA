import * as THREE from 'three';

export interface SharedShaderUniforms {
  uTime: { value: number };
  uScrollDist: { value: number };
  uSpeedIntensity: { value: number };
  uHillSign: { value: number };
  /** Active chasm Z intervals [minZ, maxZ] cut cleanly out of the 3-lane track geometry */
  uGap0: { value: THREE.Vector2 };
  uGap1: { value: THREE.Vector2 };
}

export function createSharedShaderUniforms(): SharedShaderUniforms {
  return {
    uTime: { value: 0 },
    uScrollDist: { value: 0 },
    uSpeedIntensity: { value: 0 },
    uHillSign: { value: 1 },
    uGap0: { value: new THREE.Vector2(9999, -9999) },
    uGap1: { value: new THREE.Vector2(9999, -9999) },
  };
}

/**
 * Shared GLSL hill elevation + slope helper.
 * MUST stay bit-for-bit identical to `trackHeightAtWorldDist` in `rules.ts`:
 *   H(s) = (sin(s * 0.036) * 2.55 + sin(s * 0.078 + 0.9) * 1.2) * smoothstep(0, 22, s) * uHillSign
 */
const GLSL_HILL_HELPERS = /* glsl */ `
uniform float uScrollDist;
uniform float uTime;
uniform float uHillSign;

float hillHeight(float s) {
  if (s <= 0.0) return 0.0;
  float b = clamp(s / 22.0, 0.0, 1.0);
  float sb = b * b * (3.0 - 2.0 * b);
  return (sin(s * 0.036) * 2.55 + sin(s * 0.078 + 0.9) * 1.2) * sb * uHillSign;
}

float hillSlope(float s) {
  float eps = 0.25;
  return (hillHeight(s + eps) - hillHeight(s - eps)) / (2.0 * eps);
}
`;

/**
 * Injects GPU non-flat hill displacement (synchronized with CPU physics),
 * optional true chasm-hole fragment cutout (`enableGapCutout`), AND
 * crystalline twinkling snow sparkle glints into any MeshStandardMaterial on the track/banks/rails/spurs.
 */
export function applyTrackHillAndSparkleShader(
  material: THREE.MeshStandardMaterial,
  shared: SharedShaderUniforms,
  enableSparkle = true,
  isFlatHorizontalSurface = true,
  enableGapCutout = false,
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uScrollDist = shared.uScrollDist;
    shader.uniforms.uTime = shared.uTime;
    shader.uniforms.uHillSign = shared.uHillSign;
    if (enableGapCutout) {
      shader.uniforms.uGap0 = shared.uGap0;
      shader.uniforms.uGap1 = shared.uGap1;
    }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${GLSL_HILL_HELPERS}
varying vec3 vTrackWorldPos;
varying float vHillSlope;`,
      )
      .replace(
        '#include <project_vertex>',
        `vec4 hillWorldPos = modelMatrix * vec4( transformed, 1.0 );
float hillS = uScrollDist - hillWorldPos.z;
float hillY = hillHeight(hillS);
hillWorldPos.y += hillY;
vTrackWorldPos = hillWorldPos.xyz;
vHillSlope = hillSlope(hillS);
vec4 mvPosition = viewMatrix * hillWorldPos;
gl_Position = projectionMatrix * mvPosition;`,
      );

    if (isFlatHorizontalSurface) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
vec4 hillCheckWp = modelMatrix * vec4( position, 1.0 );
float nSlope = hillSlope(uScrollDist - hillCheckWp.z);
vec3 worldHillNorm = normalize(vec3(0.0, 1.0, nSlope));
transformedNormal = normalize(mat3(viewMatrix) * worldHillNorm);`,
      );
    }

    if (enableSparkle || enableGapCutout) {
      const gapUniformDecl = enableGapCutout ? 'uniform vec2 uGap0;\nuniform vec2 uGap1;\n' : '';
      const sparkleHelpers = enableSparkle
        ? `uniform float uTime;
uniform float uScrollDist;
varying float vHillSlope;

float snowHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`
        : '';

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
${gapUniformDecl}varying vec3 vTrackWorldPos;
${sparkleHelpers}`,
      );
    }

    if (enableGapCutout) {
      // Cut a true physical opening right through the 3-lane track surface over active chasms!
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
if ((vTrackWorldPos.z >= uGap0.x && vTrackWorldPos.z <= uGap0.y) ||
    (vTrackWorldPos.z >= uGap1.x && vTrackWorldPos.z <= uGap1.y)) {
  discard;
}`,
      );
    }

    if (enableSparkle) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
// Fine twinkling circular frost crystal micro-glints & subtle hill crest moonlight sheen
vec2 spCoord = vec2(vTrackWorldPos.x * 8.5, (uScrollDist - vTrackWorldPos.z) * 8.5);
vec2 spCell = floor(spCoord);
vec2 spLocal = fract(spCoord) - 0.5;
float h = snowHash(spCell);
float twinkle = sin(uTime * 5.8 + h * 45.0) * 0.5 + 0.5;
float dotMask = smoothstep(0.28, 0.03, length(spLocal));
float glint = step(0.93, h) * dotMask * pow(twinkle, 2.8);
float crestRim = clamp(vHillSlope * 0.42, 0.0, 0.18);
totalEmissiveRadiance += vec3(0.65, 0.88, 1.0) * glint * 0.48 + vec3(0.06, 0.14, 0.32) * crestRim;`,
      );
    }

    // Comic-book cel-shading quantization + Ben-Day shadow halftone dots for track surfaces!
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
{
  float cLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  float qBand =
    smoothstep(0.09, 0.17, cLuma) * 0.30 +
    smoothstep(0.32, 0.43, cLuma) * 0.34 +
    smoothstep(0.66, 0.78, cLuma) * 0.36;
  float targetLuma = mix(cLuma, max(0.10, qBand * 1.06), 0.48);
  vec3 celRgb = gl_FragColor.rgb * (targetLuma / max(cLuma, 0.001));
  float celGray = dot(celRgb, vec3(0.299, 0.587, 0.114));
  celRgb = mix(vec3(celGray), celRgb, 1.15);
  vec2 htCell = fract(gl_FragCoord.xy * 0.15) - 0.5;
  float htDot = smoothstep(0.30, 0.12, length(htCell));
  float shadowMask = 1.0 - smoothstep(0.16, 0.44, cLuma);
  celRgb *= (1.0 - shadowMask * htDot * 0.14);
  gl_FragColor.rgb = celRgb;
}`,
    );
  };

  material.userData.__comicApplied = true;
  material.customProgramCacheKey = () =>
    `track_hill_comic_v3_${enableSparkle ? 'sp' : 'no'}_${isFlatHorizontalSurface ? 'h' : 'v'}_${enableGapCutout ? 'gap' : 'solid'}`;
  material.needsUpdate = true;
}

/**
 * Injects bold comic-book cel-shading (3-band quantized lighting, vibrant ink saturation,
 * Ben-Day halftone dots in shadow regions, and dark-navy Fresnel ink silhouette contour)
 * into any MeshStandardMaterial. Works identically on Desktop GPU, Mobile, AND Software WebGL!
 */
export function applyComicCelShaderToMaterial(
  material: THREE.MeshStandardMaterial,
  inkRimStrength = 0.78,
): void {
  if (material.userData?.__comicApplied) return;
  if (material.transparent && material.opacity < 0.72) return;
  if (material.emissiveIntensity >= 1.35) return;

  material.userData = { ...material.userData, __comicApplied: true };
  const rimFixed = inkRimStrength.toFixed(2);
  const prevCompile = material.onBeforeCompile;

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile(shader, renderer);
    }
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
{
  float cLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
  float qBand =
    smoothstep(0.08, 0.16, cLuma) * 0.28 +
    smoothstep(0.30, 0.41, cLuma) * 0.34 +
    smoothstep(0.64, 0.76, cLuma) * 0.38;
  float targetLuma = mix(cLuma, max(0.08, qBand * 1.08), 0.62);
  vec3 celRgb = gl_FragColor.rgb * (targetLuma / max(cLuma, 0.001));
  float celGray = dot(celRgb, vec3(0.299, 0.587, 0.114));
  celRgb = mix(vec3(celGray), celRgb, 1.20);
  // Subtle comic-book Ben-Day halftone dots in shaded areas
  vec2 htCell = fract(gl_FragCoord.xy * 0.16) - 0.5;
  float htDot = smoothstep(0.33, 0.12, length(htCell));
  float shadowMask = 1.0 - smoothstep(0.14, 0.42, cLuma);
  celRgb *= (1.0 - shadowMask * htDot * 0.16);
  // Dark comic ink Fresnel contour rim around 3D volumes
  float ndvComic = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
  float inkRim = 1.0 - smoothstep(0.15, 0.34, ndvComic);
  celRgb = mix(celRgb, vec3(0.04, 0.05, 0.12), inkRim * ${rimFixed});
  gl_FragColor.rgb = celRgb;
}`,
    );
  };
  material.customProgramCacheKey = () => `comic_cel_v1_${rimFixed}`;
  material.needsUpdate = true;
}

/**
 * Traverses any 3D hierarchy (scene, track chunk, vehicle, character, forest, tennis court)
 * and upgrades all opaque MeshStandardMaterials to the comic-book cel+ink shader style.
 */
export function applyComicStyleToHierarchy(
  root: THREE.Object3D,
  inkRimStrength = 0.76,
): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData?.__isComicOutline) return;
    const mat = obj.material;
    if (Array.isArray(mat)) {
      for (const m of mat) {
        if (m instanceof THREE.MeshStandardMaterial) {
          applyComicCelShaderToMaterial(m, inkRimStrength);
        }
      }
    } else if (mat instanceof THREE.MeshStandardMaterial) {
      applyComicCelShaderToMaterial(mat, inkRimStrength);
    }
  });
}

const SHARED_COMIC_OUTLINE_MAT = new THREE.MeshBasicMaterial({
  color: 0x0b0f22,
  side: THREE.BackSide,
});

/**
 * Adds crisp inverted-hull (`BackSide`) dark-navy comic ink outlines to hero character/snowball meshes
 * so key silhouettes pop dramatically with hand-inked comic linework even on Software WebGL / Mobile!
 */
export function addComicInkOutlinesToCharacter(
  root: THREE.Object3D,
  scaleFactor = 1.055,
): void {
  const targets: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.userData?.__isComicOutline || obj.userData?.__hasComicOutline) return;
    const mat = obj.material;
    if (mat instanceof THREE.Material && mat.transparent && mat.opacity < 0.75) return;
    if (obj.geometry) {
      targets.push(obj);
    }
  });

  for (const mesh of targets) {
    mesh.userData.__hasComicOutline = true;
    const outline = new THREE.Mesh(mesh.geometry, SHARED_COMIC_OUTLINE_MAT);
    outline.scale.setScalar(scaleFactor);
    outline.userData.__isComicOutline = true;
    outline.castShadow = false;
    outline.receiveShadow = false;
    outline.raycast = () => {};
    mesh.add(outline);
  }
}

/**
 * Cracked Glowing Arctic Ice Patch ShaderMaterial (matches foreground left cracked blue ice in reference!)
 * - Crisp glowing cyan fracture lines + shimmering sapphire crystal facets + Fresnel rim glow
 */
export function createCrackedIceShaderMaterial(
  shared: SharedShaderUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;

      vec2 hash2(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }

      // 2D Voronoi returning (minDist, edgeDist) for sharp crystal fracture cracks!
      vec2 voronoiCrack(vec2 x) {
        vec2 n = floor(x);
        vec2 f = fract(x);
        float md = 8.0;
        vec2 mr = vec2(0.0);
        vec2 mg = vec2(0.0);
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < md) {
              md = d;
              mr = r;
              mg = g;
            }
          }
        }
        float edge = 8.0;
        for (int j = -1; j <= 1; j++) {
          for (int i = -1; i <= 1; i++) {
            vec2 g = mg + vec2(float(i), float(j));
            vec2 o = hash2(n + g);
            vec2 r = g + o - f;
            if (dot(mr - r, mr - r) > 0.0001) {
              edge = min(edge, dot(0.5 * (mr + r), normalize(r - mr)));
            }
          }
        }
        return vec2(sqrt(md), edge);
      }

      void main() {
        // Organic irregular slab mask
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered * vec2(1.05, 0.94));
        float jag = sin(atan(centered.y, centered.x) * 7.0) * 0.12 + cos(atan(centered.y, centered.x) * 4.0) * 0.08;
        float mask = smoothstep(0.96 + jag, 0.72 + jag, r);
        if (mask < 0.04) discard;

        vec2 vor = voronoiCrack(vUv * vec2(4.2, 5.8));
        float crackLine = 1.0 - smoothstep(0.018, 0.075, vor.y);
        float innerCrack = 1.0 - smoothstep(0.0, 0.025, vor.y);

        // Deep glowing glacial blue -> bright cyan caustic core
        float shimmer = sin(vUv.y * 12.0 - uTime * 3.4 + vor.x * 5.0) * 0.5 + 0.5;
        vec3 deepIce = vec3(0.03, 0.42, 0.88);
        vec3 midIce = vec3(0.12, 0.74, 0.99);
        vec3 crackGlow = vec3(0.76, 0.97, 1.0);

        float fresnel = pow(1.0 - abs(dot(vNormalView, vViewDir)), 2.2);
        vec3 col = mix(deepIce, midIce, 0.45 + 0.35 * shimmer + vor.x * 0.3);
        col = mix(col, crackGlow, crackLine * 0.85);
        col += vec3(0.9, 1.0, 1.0) * innerCrack * 0.55;
        col += vec3(0.35, 0.85, 1.0) * fresnel * 0.45;

        // Bright frosty bevel edge around the slab
        float rim = smoothstep(0.68 + jag, 0.92 + jag, r);
        col = mix(col, vec3(0.84, 0.96, 1.0), rim * 0.65);

        gl_FragColor = vec4(col, mask * 0.94);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Cascading Alpine Waterfall & Flowing Ice River ShaderMaterial (right cliff in reference!)
 */
export function createWaterfallShaderMaterial(
  shared: SharedShaderUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        float flow1 = sin(vUv.x * 24.0 + sin(vUv.y * 10.0 + uTime * 4.5) * 1.5);
        float flow2 = sin(vUv.x * 42.0 - uTime * 1.8 + vUv.y * 18.0 + uTime * 6.5);
        float streaks = pow(clamp((flow1 * 0.5 + 0.5) * 0.6 + (flow2 * 0.5 + 0.5) * 0.4, 0.0, 1.0), 1.6);

        float topFoam = smoothstep(0.82, 1.0, vUv.y);
        float bottomSplash = smoothstep(0.24, 0.0, vUv.y) * (0.75 + 0.25 * sin(uTime * 9.0 + vUv.x * 20.0));
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

        vec3 waterDeep = vec3(0.08, 0.55, 0.96);
        vec3 waterBright = vec3(0.32, 0.86, 1.0);
        vec3 foamWhite = vec3(0.92, 0.98, 1.0);

        vec3 col = mix(waterDeep, waterBright, streaks);
        col = mix(col, foamWhite, clamp(topFoam * 0.75 + bottomSplash * 0.9 + streaks * 0.28, 0.0, 1.0));

        gl_FragColor = vec4(col, edgeFade * 0.94);
      }
    `,
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
  });
}

/**
 * Animated Scrolling Boost Chevron Arrow ShaderMaterial for the Arched Wooden Launch Ramp!
 * Matches the bright white `>>>` chevrons painted up the ramp in the reference photo.
 */
export function createRampChevronShaderMaterial(
  shared: SharedShaderUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        // vUv.y goes from 0 (ramp base) to 1 (ramp crest)
        float centerDist = abs(vUv.x - 0.5) * 2.0;
        float chevronCoord = fract(vUv.y * 3.5 - uTime * 1.9 + centerDist * 0.62);
        float arrowBand = smoothstep(0.18, 0.24, chevronCoord) * smoothstep(0.46, 0.4, chevronCoord);
        float sideMask = smoothstep(0.86, 0.72, centerDist);
        float endMask = smoothstep(0.04, 0.14, vUv.y) * smoothstep(0.98, 0.86, vUv.y);
        float alpha = arrowBand * sideMask * endMask;
        if (alpha < 0.02) discard;

        float pulse = 0.85 + 0.15 * sin(uTime * 8.0 - vUv.y * 6.0);
        vec3 col = mix(vec3(0.85, 0.97, 1.0), vec3(1.0, 0.98, 0.88), pulse);
        gl_FragColor = vec4(col, alpha * 0.95);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * Dynamic Peripheral Frost Speed-Lines Shader (mounted subtly around camera edges during
 * Wall-Run, Ramp Launch, Ice Glide, and Frost Shield Boost — leaves center 100% clear!).
 */
export function createSpeedLinesShaderMaterial(
  shared: SharedShaderUniforms,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: shared.uTime,
      uSpeedIntensity: shared.uSpeedIntensity,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uSpeedIntensity;
      varying vec2 vUv;

      void main() {
        if (uSpeedIntensity <= 0.01) discard;
        vec2 p = (vUv - 0.5) * 2.0;
        float dist = length(p);
        float angle = atan(p.y, p.x);

        // Radial high-speed frost streaks strictly in outer ring (dist > 0.62)
        float rays1 = pow(sin(angle * 28.0 + uTime * 9.0) * 0.5 + 0.5, 5.0);
        float rays2 = pow(sin(angle * 46.0 - uTime * 13.0) * 0.5 + 0.5, 6.0);
        float ring = smoothstep(0.62, 1.12, dist);
        float streak = (rays1 * 0.65 + rays2 * 0.55) * ring;

        vec3 col = mix(vec3(0.28, 0.9, 1.0), vec3(0.9, 0.98, 1.0), rays2);
        float alpha = streak * uSpeedIntensity * 0.58;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * Full-Screen Post-Processing ShaderPass for:
 * 1. Warm festive winter color grading (golden highlights + deep twilight blues)
 * 2. Subtle optical anamorphic lens flare / glare glints on bright lights
 * 3. Fine organic cinema film grain (screen noise)
 * 4. Smooth Time-Rewind Sepia & Muted Desaturation (`uRewindBlend`: 0 -> 1)
 * 5. Subtle Slow-Mo Wall-Run focus vignette (`uSlowMoBlend`: 0 -> 1)
 */
export function createCinematicWinterGradeShader() {
  return {
    uniforms: {
      tDiffuse: { value: null as THREE.Texture | null },
      uTime: { value: 0 },
      uRewindBlend: { value: 0 },
      uSlowMoBlend: { value: 0 },
      uMotionBlur: { value: 0 },
      uAlarmTint: { value: 0 },
      uNvgBlend: { value: 0 },
      uGrainAmount: { value: 0.032 },
      uWarmth: { value: 0.14 },
      uFlareStrength: { value: 0.038 },
      uComicEdgeStrength: { value: 0.72 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uRewindBlend;
      uniform float uSlowMoBlend;
      uniform float uMotionBlur;
      uniform float uAlarmTint;
      uniform float uNvgBlend;
      uniform float uGrainAmount;
      uniform float uWarmth;
      uniform float uFlareStrength;
      uniform float uComicEdgeStrength;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      float sampleLuma(vec2 p) {
        vec3 c = texture2D(tDiffuse, clamp(p, 0.0, 1.0)).rgb;
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      void main() {
        vec2 uv = vUv;
        vec2 centered = uv - 0.5;
        float dist = length(centered);

        float chroma = uRewindBlend * 0.0042 + uSlowMoBlend * 0.0016 + uMotionBlur * 0.0028;
        vec3 col;
        if (chroma > 0.0002) {
          vec2 offset = centered * chroma * (0.4 + dist * 1.4);
          col.r = texture2D(tDiffuse, clamp(uv + offset, 0.0, 1.0)).r;
          col.g = texture2D(tDiffuse, uv).g;
          col.b = texture2D(tDiffuse, clamp(uv - offset, 0.0, 1.0)).b;
        } else {
          col = texture2D(tDiffuse, uv).rgb;
        }

        if (uMotionBlur > 0.01) {
          float edgeMask = smoothstep(0.16, 0.68, dist);
          vec2 dir = centered * edgeMask * uMotionBlur * 0.055;
          vec3 blurAcc = col * 0.34;
          blurAcc += texture2D(tDiffuse, clamp(uv - dir * 0.35, 0.0, 1.0)).rgb * 0.24;
          blurAcc += texture2D(tDiffuse, clamp(uv - dir * 0.72, 0.0, 1.0)).rgb * 0.18;
          blurAcc += texture2D(tDiffuse, clamp(uv + dir * 0.38, 0.0, 1.0)).rgb * 0.14;
          blurAcc += texture2D(tDiffuse, clamp(uv - dir * 1.15, 0.0, 1.0)).rgb * 0.10;
          col = mix(col, blurAcc, clamp(uMotionBlur * 0.92, 0.0, 0.92));
        }

        vec3 flare = vec3(0.0);
        const float taps[4] = float[4](0.012, 0.026, 0.044, 0.068);
        const float weights[4] = float[4](0.36, 0.28, 0.20, 0.14);
        for (int i = 0; i < 4; i++) {
          vec3 sL = texture2D(tDiffuse, clamp(uv - vec2(taps[i], 0.0), 0.0, 1.0)).rgb;
          vec3 sR = texture2D(tDiffuse, clamp(uv + vec2(taps[i], 0.0), 0.0, 1.0)).rgb;
          float bL = max(max(sL.r, sL.g), sL.b);
          float bR = max(max(sR.r, sR.g), sR.b);
          flare += min(sL, vec3(1.8)) * smoothstep(1.38, 2.25, bL) * weights[i];
          flare += min(sR, vec3(1.8)) * smoothstep(1.38, 2.25, bR) * weights[i];
        }
        col += flare * vec3(1.04, 0.96, 0.86) * uFlareStrength * (1.0 - uRewindBlend * 0.5) * (1.0 - uNvgBlend);

        // Screen-space Comic-Book Sobel Ink Edge Detection + Vibrant Comic Contrast!
        if (uComicEdgeStrength > 0.01 && uNvgBlend < 0.85) {
          vec2 texel = vec2(1.0 / 1280.0, 1.0 / 720.0);
          float tl = sampleLuma(uv + vec2(-texel.x,  texel.y));
          float t  = sampleLuma(uv + vec2(     0.0,  texel.y));
          float tr = sampleLuma(uv + vec2( texel.x,  texel.y));
          float l  = sampleLuma(uv + vec2(-texel.x,      0.0));
          float r  = sampleLuma(uv + vec2( texel.x,      0.0));
          float bl = sampleLuma(uv + vec2(-texel.x, -texel.y));
          float b  = sampleLuma(uv + vec2(     0.0, -texel.y));
          float br = sampleLuma(uv + vec2( texel.x, -texel.y));
          float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
          float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br;
          float edgeMag = sqrt(gx * gx + gy * gy);
          float inkLine = smoothstep(0.18, 0.44, edgeMag) * uComicEdgeStrength * (1.0 - uNvgBlend);
          col = mix(col, vec3(0.04, 0.06, 0.14), inkLine * 0.78);
        }

        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        vec3 warmLift = col * vec3(1.0 + uWarmth * 0.52, 1.0 + uWarmth * 0.16, 1.0 - uWarmth * 0.34);
        warmLift += vec3(0.032, 0.016, -0.014) * uWarmth * smoothstep(0.18, 0.85, luma);
        col = mix(col, warmLift, 0.88 * (1.0 - uNvgBlend));

        if (uAlarmTint > 0.005) {
          float alarmEdge = smoothstep(0.22, 0.88, dist);
          col = mix(col, col * vec3(1.22, 0.72, 0.72) + vec3(0.26, 0.02, 0.03), uAlarmTint * (0.32 + alarmEdge * 0.68));
        }

        // Authentic Military Green-Phosphor Night-Vision Goggles (ПНВ) with scanlines & binocular optic vignette!
        if (uNvgBlend > 0.001) {
          float rawLuma = dot(col, vec3(0.299, 0.587, 0.114));
          // Phosphor tube amplification: lifts dark warehouse shapes into rich NVG green while gift sack glows bright!
          float boosted = pow(clamp(rawLuma * 2.15 + 0.065, 0.0, 1.0), 0.78);
          float opticLens = 1.0 - smoothstep(0.32, 0.78, dist);
          float scanline = sin(uv.y * 360.0 + uTime * 20.0) * 0.032;
          float nvgVal = clamp(boosted * (0.28 + 0.88 * opticLens) + scanline * opticLens, 0.0, 1.0);
          vec3 darkGreen = vec3(0.02, 0.16, 0.04);
          vec3 midGreen = vec3(0.18, 0.92, 0.30);
          vec3 hotGreen = vec3(0.84, 1.0, 0.86);
          vec3 nvgCol = mix(darkGreen, midGreen, smoothstep(0.04, 0.68, nvgVal));
          nvgCol = mix(nvgCol, hotGreen, smoothstep(0.68, 1.0, nvgVal));
          nvgCol *= (0.14 + 0.86 * opticLens);
          col = mix(col, max(nvgCol, vec3(0.0)), clamp(uNvgBlend, 0.0, 1.0));
        }

        if (uRewindBlend > 0.001) {
          float g = dot(col, vec3(0.299, 0.587, 0.114));
          vec3 muted = mix(vec3(g), col, 0.24);
          vec3 sepia = vec3(
            dot(muted, vec3(0.41, 0.74, 0.19)),
            dot(muted, vec3(0.34, 0.65, 0.16)),
            dot(muted, vec3(0.24, 0.48, 0.12))
          );
          sepia = mix(vec3(0.08, 0.06, 0.04), sepia * 0.92, 0.9);
          float scan = sin(uv.y * 260.0 - uTime * 34.0) * 0.018;
          sepia += scan;
          col = mix(col, sepia, clamp(uRewindBlend, 0.0, 1.0));
        }

        float vigStrength = 0.28 + uSlowMoBlend * 0.2 + uRewindBlend * 0.34 + uMotionBlur * 0.14;
        float vig = smoothstep(0.98, 0.36, dist * (1.0 + vigStrength * 0.45));
        col *= mix(1.0 - vigStrength, 1.0, vig);

        // Subtle organic animated film grain noise (stronger in NVG & Rewind)
        float grainPower = uGrainAmount + uRewindBlend * 0.048 + uNvgBlend * 0.075;
        float noise = hash12(uv * vec2(780.0, 440.0) + fract(uTime * 19.3) * 173.0) - 0.5;
        col += vec3(noise * grainPower);

        gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
      }
    `,
  };
}

