import * as THREE from 'three';
import { LANE_WIDTH, WALL_RUN_HEIGHT, rampSurfaceHeightAtT } from './rules';
import { applyTrackHillAndSparkleShader, type SharedShaderUniforms } from './shaders';
import type { ProceduralTexturePack } from './textures';

/**
 * Helper: Wrapped festive Christmas Gift Box with ribbon & top bow.
 */
function createGiftBox(
  w: number,
  h: number,
  d: number,
  boxColor: number,
  ribbonColor: number,
): THREE.Group {
  const g = new THREE.Group();
  const boxMat = new THREE.MeshPhysicalMaterial({
    color: boxColor,
    roughness: 0.32,
    clearcoat: 0.45,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: ribbonColor,
    roughness: 0.28,
    metalness: 0.25,
    emissive: new THREE.Color(ribbonColor),
    emissiveIntensity: 0.14,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
  body.position.y = h / 2;
  body.castShadow = true;
  g.add(body);

  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.03, d * 0.2), ribMat);
  r1.position.y = h / 2;
  g.add(r1);

  const r2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.2, h + 0.03, d + 0.03), ribMat);
  r2.position.y = h / 2;
  g.add(r2);

  for (const sx of [-1, 1]) {
    const bow = new THREE.Mesh(
      new THREE.TorusGeometry(Math.min(w, d) * 0.18, 0.035, 6, 12),
      ribMat,
    );
    bow.position.set(sx * w * 0.14, h + 0.08, 0);
    bow.rotation.z = sx * -0.4;
    g.add(bow);
  }
  return g;
}

/**
 * Festive Holiday Gift Pile staged in the opening cinematic cutscene before the Fox steals them!
 */
export function createCutsceneGiftPile(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 3.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const specs: Array<[number, number, number, number, number, number, number, number, number]> = [
    [-0.72, 0, 0.25, 0.86, 0.78, 0.82, 0xd81920, 0xffd236, 0.18],
    [0.58, 0, 0.3, 0.78, 0.72, 0.74, 0x168f3c, 0xffd236, -0.22],
    [-0.08, 0, -0.45, 0.92, 0.84, 0.86, 0x1b68e0, 0xffffff, 0.06],
    [0.85, 0, -0.35, 0.58, 0.52, 0.58, 0xf2b416, 0xd61920, 0.34],
    [-0.95, 0, -0.38, 0.56, 0.54, 0.56, 0xa822d4, 0xffd84d, -0.3],
    [-0.22, 0.78, 0.04, 0.66, 0.58, 0.64, 0xe8242c, 0xffffff, -0.15],
    [0.36, 0.72, -0.06, 0.52, 0.48, 0.52, 0x149e52, 0xffd236, 0.28],
  ];

  for (const [x, y, z, w, h, d, col, rib, rotY] of specs) {
    const box = createGiftBox(w, h, d, col, rib);
    box.position.set(x, y, z);
    box.rotation.y = rotY;
    root.add(box);
  }

  return root;
}

/**
 * Cracked Glowing Arctic Ice Patch (left foreground in reference image!)
 * Powered by custom GLSL Voronoi fracture + Fresnel shimmer shader.
 */
export function createCrackedIcePatch(
  textures: ProceduralTexturePack,
  iceShaderMat: THREE.ShaderMaterial,
): THREE.Group {
  const root = new THREE.Group();

  const icePlane = new THREE.Mesh(new THREE.PlaneGeometry(2.75, 4.7), iceShaderMat);
  icePlane.rotation.x = -Math.PI / 2;
  icePlane.position.y = 0.055;
  root.add(icePlane);

  // Fluffy snow cushions clinging to the fractured ice borders (matching reference!)
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf0f6ff,
    roughness: 0.86,
  });
  const puffGeo = new THREE.SphereGeometry(0.45, 9, 7);
  const edgeCoords: Array<[number, number, number, number]> = [
    [-1.12, 1.35, 1.35, 0.42],
    [-1.24, 0.2, 1.15, 0.36],
    [-0.95, -1.55, 1.25, 0.38],
    [1.05, 1.65, 1.1, 0.34],
    [1.18, -0.35, 1.05, 0.32],
    [0.82, -1.85, 1.2, 0.35],
    [0.15, 2.05, 1.15, 0.32],
  ];
  for (const [px, pz, sx, sy] of edgeCoords) {
    const puff = new THREE.Mesh(puffGeo, snowMat);
    puff.position.set(px, 0.09, pz);
    puff.scale.set(sx, sy, sx * 0.9);
    root.add(puff);
  }

  // Subtle cyan icy glow puddle underneath
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 4.9),
    new THREE.MeshBasicMaterial({
      map: textures.snowParticle,
      color: 0x24d2ff,
      transparent: true,
      opacity: 0.34,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.03;
  root.add(glow);

  return root;
}

/**
 * Wooden X-Braced Shipping Crate Stack with Wrapped Christmas Gifts in Front!
 * Exact match to the left lane crates & presents in the reference image.
 */
export function createCrateGifts(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();

  const crateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.crateWood,
    roughness: 0.78,
    metalness: 0.04,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf0f6ff,
    roughness: 0.86,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.9, 2.3),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  // Bottom left crate
  const c1 = new THREE.Mesh(new THREE.BoxGeometry(1.08, 1.04, 1.06), crateMat);
  c1.position.set(-0.62, 0.52, -0.15);
  c1.castShadow = true;
  root.add(c1);

  // Bottom right crate
  const c2 = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.98, 1.02), crateMat);
  c2.position.set(0.56, 0.49, -0.22);
  c2.castShadow = true;
  root.add(c2);

  // Top stacked crate
  const c3 = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.96, 1.0), crateMat);
  c3.position.set(-0.08, 1.48, -0.2);
  c3.rotation.y = 0.14;
  c3.castShadow = true;
  root.add(c3);

  // Snow drifts resting on top of crates
  const sTop = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 1.02), snowMat);
  sTop.position.set(-0.08, 2.0, -0.2);
  sTop.rotation.y = 0.14;
  root.add(sTop);

  const sRight = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.9), snowMat);
  sRight.position.set(0.62, 1.02, -0.22);
  root.add(sRight);

  // Festive wrapped Christmas gift boxes sitting in front!
  const giftRed = createGiftBox(0.72, 0.74, 0.68, 0xd81920, 0xffd236);
  giftRed.position.set(0.08, 0, 0.56);
  giftRed.rotation.y = 0.12;
  root.add(giftRed);

  const giftGreen = createGiftBox(0.54, 0.5, 0.52, 0x168f3c, 0xffd236);
  giftGreen.position.set(0.76, 0, 0.64);
  giftGreen.rotation.y = -0.18;
  root.add(giftGreen);

  return root;
}

/**
 * Cheerful Winter Snowman with Black Top Hat, Carrot Nose, Red Scarf & Twig Arms!
 * Exact match to the mid-right snowman in the reference image.
 */
export function createSnowman(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();

  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f8ff,
    roughness: 0.78,
    metalness: 0.02,
  });
  const coalMat = new THREE.MeshPhysicalMaterial({
    color: 0x141720,
    roughness: 0.34,
    clearcoat: 0.4,
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: 0xd41a22,
    roughness: 0.82,
  });
  const carrotMat = new THREE.MeshPhysicalMaterial({
    color: 0xff6e12,
    roughness: 0.38,
    clearcoat: 0.3,
  });
  const twigMat = new THREE.MeshStandardMaterial({
    color: 0x5c3419,
    roughness: 0.88,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.1),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.48,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  // 3 stacked snowballs
  const baseBall = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 14), snowMat);
  baseBall.scale.set(1.06, 0.86, 1.02);
  baseBall.position.y = 0.6;
  baseBall.castShadow = true;
  root.add(baseBall);

  const midBall = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 14), snowMat);
  midBall.position.y = 1.42;
  midBall.castShadow = true;
  root.add(midBall);

  const headBall = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), snowMat);
  headBall.position.y = 2.12;
  headBall.castShadow = true;
  root.add(headBall);

  // 3 coal belly buttons facing camera (+Z!)
  for (const by of [1.2, 1.44, 1.66]) {
    const btn = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), coalMat);
    btn.position.set(0, by, 0.54);
    root.add(btn);
  }

  // Red winter scarf + hanging end
  const scarfRing = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.09, 10, 20), scarfMat);
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 1.78;
  root.add(scarfRing);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.09), scarfMat);
  scarfTail.position.set(-0.22, 1.54, 0.42);
  scarfTail.rotation.z = 0.24;
  root.add(scarfTail);

  // Coal eyes & smile + protruding orange carrot nose (+Z facing Santa!)
  for (const ex of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), coalMat);
    eye.position.set(ex, 2.22, 0.37);
    root.add(eye);
  }
  const carrot = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 10), carrotMat);
  carrot.rotation.x = Math.PI / 2;
  carrot.position.set(0, 2.11, 0.54);
  root.add(carrot);

  for (let i = -2; i <= 2; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), coalMat);
    dot.position.set(i * 0.08, 1.97 + Math.abs(i) * 0.025, 0.38);
    root.add(dot);
  }

  // Cheerful twig arms
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.85, 6), twigMat);
    arm.position.set(sx * 0.78, 1.62, 0);
    arm.rotation.z = sx * -1.05;
    root.add(arm);
  }

  // Classic Black Top Hat with Red Ribbon & Holly!
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 18), coalMat);
  hatBrim.position.y = 2.48;
  root.add(hatBrim);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.12, 16), scarfMat);
  hatBand.position.y = 2.57;
  root.add(hatBand);

  const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.33, 0.48, 16), coalMat);
  hatCrown.position.y = 2.82;
  hatCrown.castShadow = true;
  root.add(hatCrown);

  return root;
}

/**
 * Detailed Lego-Style Winter Vehicles matching all 4 vehicles in the reference image:
 * - 'red_suv': Candy-red Santa SUV with white stripes & stacked wrapped Christmas gifts on roof!
 * - 'yellow_jeep': Bright yellow 4x4 off-road Jeep with roof spotlights!
 * - 'blue_car': Sleek cobalt-blue winter coupe with dual white racing stripes!
 * - 'gift_van': White holiday gift delivery van with red gift box side decal!
 */
export function createWinterCar(
  textures: ProceduralTexturePack,
  variant: 'red_suv' | 'yellow_jeep' | 'blue_car' | 'gift_van',
): THREE.Group {
  const root = new THREE.Group();

  const bodyHex =
    variant === 'red_suv'
      ? 0xd61920
      : variant === 'yellow_jeep'
        ? 0xf5b814
        : variant === 'blue_car'
          ? 0x165ce0
          : 0xedf3ff;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: bodyHex,
    roughness: 0.24,
    metalness: 0.1,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
  });
  const darkTrim = new THREE.MeshStandardMaterial({
    color: 0x1a1f2b,
    roughness: 0.54,
    metalness: 0.32,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdce6f5,
    roughness: 0.2,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d2b4c,
    roughness: 0.12,
    metalness: 0.35,
    clearcoat: 0.9,
  });
  const whiteStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf7faff,
    roughness: 0.35,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8d6,
    emissive: new THREE.Color(0xffc845),
    emissiveIntensity: 1.6,
    roughness: 0.12,
  });
  const glowHaloMat = new THREE.MeshBasicMaterial({
    map: textures.snowParticle,
    color: 0xffd268,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Ground shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 5.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.022;
  root.add(shadow);

  const isVan = variant === 'gift_van';
  const isCoupe = variant === 'blue_car';
  const length = isVan ? 4.75 : isCoupe ? 4.3 : 4.45;
  const width = isVan ? 2.26 : 2.18;

  // Dark undercarriage chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(width, 0.42, length), darkTrim);
  chassis.position.y = 0.45;
  root.add(chassis);

  // 4 chunky tires with silver rims
  const wheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.32, 12);
  rimGeo.rotateZ(Math.PI / 2);
  for (const wz of [-length * 0.32, length * 0.32]) {
    for (const wx of [-width * 0.5, width * 0.5]) {
      const wheel = new THREE.Mesh(wheelGeo, darkTrim);
      wheel.position.set(wx, 0.42, wz);
      root.add(wheel);
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      rim.position.set(wx, 0.42, wz);
      root.add(rim);
    }
  }

  // Front chrome bumper + radiator grille (+Z faces camera/Santa!)
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(width + 0.14, 0.28, 0.32), chromeMat);
  bumper.position.set(0, 0.48, length / 2 + 0.08);
  root.add(bumper);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.44, 0.12), darkTrim);
  grille.position.set(0, 0.92, length / 2 + 0.02);
  root.add(grille);

  // Twin bright glowing headlights (+Z)
  for (const hx of [-0.72, 0.72]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 14), headlightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 0.94, length / 2 + 0.04);
    root.add(hl);

    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), glowHaloMat);
    halo.position.set(hx, 0.94, length / 2 + 0.18);
    root.add(halo);
  }

  if (isVan) {
    // Tall White Gift Delivery Van with red gift decal on sides!
    const sideMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.giftVanSide,
      roughness: 0.3,
      clearcoat: 0.4,
    });
    const vanBody = new THREE.Mesh(new THREE.BoxGeometry(width, 1.72, length - 0.1), [
      sideMat,
      sideMat,
      paintMat,
      darkTrim,
      paintMat,
      paintMat,
    ]);
    vanBody.position.y = 1.46;
    vanBody.castShadow = true;
    root.add(vanBody);

    // Front windshield
    const ws = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.68, 0.12), glassMat);
    ws.position.set(0, 1.66, length / 2 - 0.04);
    root.add(ws);

    // Snowy van roof cap
    const snowRoof = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.08, 0.2, length - 0.2),
      whiteStripeMat,
    );
    snowRoof.position.y = 2.4;
    root.add(snowRoof);
  } else {
    // Lower main hood/body
    const lowerBody = new THREE.Mesh(
      new THREE.BoxGeometry(width, isCoupe ? 0.64 : 0.78, length),
      paintMat,
    );
    lowerBody.position.y = isCoupe ? 0.94 : 1.02;
    lowerBody.castShadow = true;
    root.add(lowerBody);

    // Upper cabin
    const cabH = isCoupe ? 0.58 : 0.82;
    const cabL = isCoupe ? 2.15 : 2.45;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width - 0.22, cabH, cabL), paintMat);
    cabin.position.set(0, isCoupe ? 1.52 : 1.78, -0.35);
    cabin.castShadow = true;
    root.add(cabin);

    // Front & side cabin windows
    const frontGlass = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.42, cabH - 0.14, 0.1),
      glassMat,
    );
    frontGlass.position.set(0, isCoupe ? 1.54 : 1.78, -0.35 + cabL / 2 + 0.02);
    root.add(frontGlass);

    for (const sx of [-(width - 0.2) / 2, (width - 0.2) / 2]) {
      const sideGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, cabH - 0.18, cabL - 0.42),
        glassMat,
      );
      sideGlass.position.set(sx, isCoupe ? 1.54 : 1.78, -0.35);
      root.add(sideGlass);
    }

    // Racing stripes on Red SUV & Blue Sport Coupe
    if (variant === 'red_suv' || variant === 'blue_car') {
      for (const sx of [-0.26, 0.26]) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.22, 0.04, length * 0.42),
          whiteStripeMat,
        );
        stripe.position.set(sx, isCoupe ? 1.27 : 1.43, length * 0.27);
        root.add(stripe);
      }
    }

    // Red SUV signature stacked wrapped Christmas presents on roof (matching reference!)
    if (variant === 'red_suv') {
      const g1 = createGiftBox(0.68, 0.56, 0.64, 0x169440, 0xffd236);
      g1.position.set(-0.36, 2.2, -0.45);
      g1.rotation.y = 0.15;
      root.add(g1);

      const g2 = createGiftBox(0.64, 0.62, 0.62, 0xe02028, 0xffd236);
      g2.position.set(0.32, 2.2, -0.2);
      g2.rotation.y = -0.12;
      root.add(g2);

      const g3 = createGiftBox(0.52, 0.44, 0.52, 0x2072e8, 0xffffff);
      g3.position.set(0.0, 2.2, -0.82);
      root.add(g3);
    }

    // Yellow Off-Road Jeep roof lightbar (4 glowing yellow/white rally pods!)
    if (variant === 'yellow_jeep') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.14), darkTrim);
      bar.position.set(0, 2.24, 0.65);
      root.add(bar);
      for (const lx of [-0.54, -0.18, 0.18, 0.54]) {
        const pod = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10),
          headlightMat,
        );
        pod.rotation.x = Math.PI / 2;
        pod.position.set(lx, 2.34, 0.68);
        root.add(pod);
      }
    }
  }

  return root;
}

/**
 * Arched Wooden Ski-Jump Launch Ramp with Glowing Animated Boost Chevrons (>>>)!
 * Exact match to the mid-right curved wooden ramp in the reference photo.
 */
export function createWoodenRamp(
  textures: ProceduralTexturePack,
  chevronShaderMat: THREE.ShaderMaterial,
): THREE.Group {
  const root = new THREE.Group();

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlank,
    roughness: 0.78,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a17,
    roughness: 0.85,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef5ff,
    roughness: 0.86,
  });

  // Curved sloped deck geometry (entry at z = +3.2 -> launch crest at z = -3.2)
  // Uses exact shared `rampSurfaceHeightAtT` from rules.ts so visuals & physics match 1:1!
  const segs = 14;
  const rampW = 2.64;
  const rampL = 6.4;
  const deckGeo = new THREE.PlaneGeometry(rampW, rampL, 1, segs);
  deckGeo.rotateX(-Math.PI / 2);
  const pos = deckGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((rampL / 2 - z) / rampL, 0, 1);
    pos.setY(i, rampSurfaceHeightAtT(t));
  }
  deckGeo.computeVertexNormals();
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.castShadow = true;
  deck.receiveShadow = true;
  root.add(deck);

  // Solid wooden under-deck side skirts so the ramp is visibly opaque & sturdy from every angle!
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-rampL / 2, 0);
  for (let k = 0; k <= segs; k++) {
    const t = k / segs;
    const z = rampL / 2 - t * rampL;
    skirtShape.lineTo(z, rampSurfaceHeightAtT(t));
  }
  skirtShape.lineTo(-rampL / 2, rampSurfaceHeightAtT(1));
  skirtShape.lineTo(-rampL / 2, 0);
  skirtShape.closePath();

  const skirtGeo = new THREE.ShapeGeometry(skirtShape);
  skirtGeo.rotateY(-Math.PI / 2);
  for (const sx of [-rampW / 2 + 0.04, rampW / 2 - 0.04]) {
    const skirt = new THREE.Mesh(skirtGeo, darkWoodMat);
    skirt.position.x = sx;
    skirt.material = darkWoodMat.clone();
    (skirt.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    root.add(skirt);
  }
  // Rear vertical back wall closing the launch end cleanly
  const backWall = new THREE.Mesh(
    new THREE.BoxGeometry(rampW, rampSurfaceHeightAtT(1), 0.16),
    darkWoodMat,
  );
  backWall.position.set(0, rampSurfaceHeightAtT(1) / 2, -rampL / 2 + 0.08);
  root.add(backWall);

  // Glowing scrolling boost chevrons hovering 0.05m above wooden ramp surface!
  const chevronGeo = deckGeo.clone();
  const chevMesh = new THREE.Mesh(chevronGeo, chevronShaderMat);
  chevMesh.position.y = 0.055;
  root.add(chevMesh);

  // Chunky wooden support pillars & side railings following the exact ramp curve
  for (const sx of [-rampW / 2 - 0.08, rampW / 2 + 0.08]) {
    const railPts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++) {
      const t = k / 6;
      const z = rampL / 2 - t * rampL;
      const y = rampSurfaceHeightAtT(t);
      railPts.push(new THREE.Vector3(sx, y + 0.36, z));

      if (k > 0) {
        const postH = y + 0.36;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, postH, 0.18), darkWoodMat);
        post.position.set(sx, postH / 2, z);
        root.add(post);
      }
    }
    const railCurve = new THREE.CatmullRomCurve3(railPts);
    const railTube = new THREE.Mesh(
      new THREE.TubeGeometry(railCurve, 14, 0.095, 6, false),
      darkWoodMat,
    );
    root.add(railTube);
  }

  // Snow cap trim at the launch lip
  const snowLip = new THREE.Mesh(new THREE.BoxGeometry(rampW + 0.2, 0.12, 0.32), snowMat);
  snowLip.position.set(0, rampSurfaceHeightAtT(1) + 0.04, -rampL / 2 + 0.15);
  root.add(snowLip);

  return root;
}

/**
 * Multi-Story Brick Apartment Building flanking the track for Parkour Wall-Running!
 * - Warm terracotta brick walls + illuminated golden apartment windows
 * - Snow-covered roof cornice & balconies
 * - Glowing electric-cyan parkour wall-run rail stripe at y = WALL_RUN_HEIGHT so players spot it instantly!
 */
export function createBrickBuilding(
  textures: ProceduralTexturePack,
  side: -1 | 1,
  length = 22,
): THREE.Group {
  const root = new THREE.Group();
  const buildingWidth = 6.4;
  const buildingHeight = 14.8;

  // Position inner wall face snugly along outer edge of the track!
  const innerFaceX = side * (LANE_WIDTH * 1.5 + 0.95);
  const centerX = innerFaceX + side * (buildingWidth / 2);

  const brickTex = textures.brickFacade.clone();
  brickTex.needsUpdate = true;
  brickTex.wrapS = THREE.RepeatWrapping;
  brickTex.wrapT = THREE.RepeatWrapping;
  brickTex.repeat.set(Math.max(1, Math.round(length / 7)), 2);

  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brickTex,
    roughness: 0.82,
    metalness: 0.05,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x3b4254,
    roughness: 0.86,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef5ff,
    roughness: 0.86,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1c212e,
    roughness: 0.45,
    metalness: 0.65,
  });
  const parkourGlowMat = new THREE.MeshStandardMaterial({
    color: 0x62f7ff,
    emissive: new THREE.Color(0x00d9ff),
    emissiveIntensity: 1.45,
    roughness: 0.2,
  });

  // Main multi-story brick volume
  const mainBody = new THREE.Mesh(
    new THREE.BoxGeometry(buildingWidth, buildingHeight, length),
    brickMat,
  );
  mainBody.position.set(centerX, buildingHeight / 2 + 0.6, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  root.add(mainBody);

  // Dark stone foundation plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(buildingWidth + 0.24, 1.4, length + 0.24),
    plinthMat,
  );
  plinth.position.set(centerX, 0.7, 0);
  root.add(plinth);

  // Protruding roof cornice + thick snow roof blanket
  const cornice = new THREE.Mesh(
    new THREE.BoxGeometry(buildingWidth + 0.6, 0.55, length + 0.6),
    plinthMat,
  );
  cornice.position.set(centerX, buildingHeight + 0.75, 0);
  root.add(cornice);

  const roofSnow = new THREE.Mesh(
    new THREE.BoxGeometry(buildingWidth + 0.5, 0.48, length + 0.5),
    snowMat,
  );
  roofSnow.position.set(centerX, buildingHeight + 1.2, 0);
  root.add(roofSnow);

  // Rooftop chimneys
  for (const cz of [-length * 0.28, length * 0.25]) {
    const chim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 1.1), plinthMat);
    chim.position.set(centerX, buildingHeight + 1.9, cz);
    root.add(chim);
  }

  // Glowing Cyan Parkour Wall-Run Guide Strip right along the runnable height facing the track!
  const stripX = innerFaceX - side * 0.05;
  const runStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.26, length - 1.2),
    parkourGlowMat,
  );
  runStrip.position.set(stripX, WALL_RUN_HEIGHT, 0);
  root.add(runStrip);

  // Upper decorative wrought-iron fire-escape balcony rails (above wall-run height)
  for (const by of [6.4, 10.2]) {
    const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.16, length * 0.75), ironMat);
    ledge.position.set(innerFaceX - side * 0.28, by, 0);
    root.add(ledge);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, length * 0.75), ironMat);
    rail.position.set(innerFaceX - side * 0.55, by + 0.4, 0);
    root.add(rail);
  }

  return root;
}

/**
 * Elevated Glowing Winter Parkour Billboard flanking the outer lane!
 * Players can leap onto and run horizontally across the illuminated billboard face!
 */
export function createWinterBillboard(
  textures: ProceduralTexturePack,
  side: -1 | 1,
  length = 18,
): THREE.Group {
  const root = new THREE.Group();
  const faceX = side * (LANE_WIDTH * 1.5 + 1.18);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x26314a,
    roughness: 0.46,
    metalness: 0.65,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef6ff,
    roughness: 0.86,
  });
  const posterMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.billboardPoster,
    emissive: new THREE.Color(0x1f62e0),
    emissiveMap: textures.billboardPoster,
    emissiveIntensity: 0.65,
    roughness: 0.28,
  });
  const neonTrimMat = new THREE.MeshStandardMaterial({
    color: 0x55f6ff,
    emissive: new THREE.Color(0x00dcff),
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const spotLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff4c2,
    emissive: new THREE.Color(0xffc94a),
    emissiveIntensity: 1.65,
  });

  // Heavy structural steel billboard backing frame
  const panelHeight = 4.4;
  const panelCenterY = WALL_RUN_HEIGHT + 0.45;
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, panelHeight, length),
    steelMat,
  );
  frame.position.set(faceX + side * 0.24, panelCenterY, 0);
  frame.castShadow = true;
  root.add(frame);

  // Illuminated Festive Billboard Poster Plane facing inward toward the track!
  const posterPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(length - 0.5, panelHeight - 0.45),
    posterMat,
  );
  posterPlane.position.set(faceX - side * 0.02, panelCenterY, 0);
  posterPlane.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
  root.add(posterPlane);

  // Glowing neon cyan top & bottom parkour rails
  for (const ry of [panelCenterY - panelHeight / 2 + 0.14, panelCenterY + panelHeight / 2 - 0.14]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, length), neonTrimMat);
    trim.position.set(faceX - side * 0.04, ry, 0);
    root.add(trim);
  }

  // Thick snow cap atop the billboard frame
  const snowCap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, length + 0.2), snowMat);
  snowCap.position.set(faceX + side * 0.24, panelCenterY + panelHeight / 2 + 0.14, 0);
  root.add(snowCap);

  // Steel truss support legs anchored into the snow bank
  for (const lz of [-length * 0.36, 0, length * 0.36]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, panelCenterY + 1.2, 0.36), steelMat);
    leg.position.set(faceX + side * 0.58, (panelCenterY + 1.2) / 2 - 0.6, lz);
    root.add(leg);

    // Overhead warm spotlight fixture overhanging top of billboard!
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.08), steelMat);
    arm.position.set(faceX - side * 0.2, panelCenterY + panelHeight / 2 + 0.12, lz);
    root.add(arm);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), spotLampMat);
    bulb.position.set(faceX - side * 0.58, panelCenterY + panelHeight / 2 + 0.04, lz);
    root.add(bulb);
  }

  return root;
}

/**
 * Festive Stone Arched Railway Tunnel with Christmas Wreath, Red Bow, Warm Fairy Lights
 * & Overhead Wooden Truss Bridge (exact centerpiece landmark from the reference image!).
 */
export function createStoneTunnel(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xc2cce0,
    map: textures.stoneTunnel,
    roughness: 0.85,
  });
  const darkInteriorMat = new THREE.MeshStandardMaterial({
    color: 0x161d34,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef5ff,
    roughness: 0.86,
  });
  const wreathMat = new THREE.MeshStandardMaterial({
    color: 0x136e2c,
    roughness: 0.72,
  });
  const bowMat = new THREE.MeshPhysicalMaterial({
    color: 0xe01a22,
    roughness: 0.28,
    clearcoat: 0.5,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5c0,
    emissive: new THREE.Color(0xffbe3b),
    emissiveIntensity: 1.75,
  });
  const woodBridgeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlank,
    roughness: 0.8,
  });

  const innerRadius = 7.6;
  const outerRadius = 9.4;
  const tunnelDepth = 13.0;

  // Extruded Stone Portal Arch (front + back wall cleanly clearing all 3 lanes!)
  const archShape = new THREE.Shape();
  archShape.moveTo(-outerRadius, 0);
  archShape.lineTo(-outerRadius, 3.6);
  archShape.absarc(0, 3.6, outerRadius, Math.PI, 0, true);
  archShape.lineTo(outerRadius, 0);
  archShape.lineTo(innerRadius, 0);
  archShape.lineTo(innerRadius, 3.2);
  archShape.absarc(0, 3.2, innerRadius, 0, Math.PI, false);
  archShape.lineTo(-innerRadius, 0);
  archShape.closePath();

  const portalGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: tunnelDepth,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.15,
    bevelSegments: 2,
    curveSegments: 18,
  });
  portalGeo.translate(0, 0, -tunnelDepth / 2);
  const portalMesh = new THREE.Mesh(portalGeo, stoneMat);
  portalMesh.castShadow = true;
  portalMesh.receiveShadow = true;
  root.add(portalMesh);

  // Dark inner vault lining + warm amber ceiling lamps down the tunnel!
  const vaultGeo = new THREE.CylinderGeometry(
    innerRadius - 0.08,
    innerRadius - 0.08,
    tunnelDepth - 0.2,
    18,
    1,
    true,
    0,
    Math.PI,
  );
  vaultGeo.rotateZ(Math.PI / 2);
  vaultGeo.rotateY(Math.PI / 2);
  const vault = new THREE.Mesh(vaultGeo, darkInteriorMat);
  vault.position.set(0, 3.2, 0);
  root.add(vault);

  for (const lz of [-4.2, -1.4, 1.4, 4.2]) {
    const ceilingLamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bulbMat);
    ceilingLamp.position.set(0, 3.2 + innerRadius - 0.35, lz);
    root.add(ceilingLamp);
  }

  // Thick fluffy snow blanket crowning the arched portal top!
  const snowArch = new THREE.Mesh(
    new THREE.TorusGeometry(outerRadius + 0.1, 0.52, 8, 22, Math.PI),
    snowMat,
  );
  snowArch.position.set(0, 3.65, tunnelDepth / 2 + 0.1);
  root.add(snowArch);

  // Lush Green Christmas Wreath + Red Bow mounted at front keystone (+Z)!
  const wreathY = 3.2 + innerRadius + 0.78;
  const wreathZ = tunnelDepth / 2 + 0.36;
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.34, 10, 20), wreathMat);
  wreath.position.set(0, wreathY, wreathZ);
  root.add(wreath);

  // Red bow loops on top of wreath
  for (const sx of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), bowMat);
    loop.scale.set(1.25, 0.72, 0.55);
    loop.position.set(sx * 0.38, wreathY + 0.85, wreathZ + 0.18);
    loop.rotation.z = sx * -0.35;
    root.add(loop);
  }
  const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), bowMat);
  bowCenter.position.set(0, wreathY + 0.82, wreathZ + 0.25);
  root.add(bowCenter);

  // Glowing golden festive fairy-light string draped along the front stone arch!
  const bulbGeo = new THREE.SphereGeometry(0.16, 8, 8);
  for (let i = 0; i <= 14; i++) {
    const ang = (i / 14) * Math.PI;
    const r = innerRadius + 0.55;
    const bx = Math.cos(ang) * r;
    const by = 3.2 + Math.sin(ang) * r;
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(bx, by, tunnelDepth / 2 + 0.32);
    root.add(bulb);
  }

  // Iconic Overhead Wooden Truss Bridge spanning high above the stone tunnel!
  const bridgeY = outerRadius + 4.4;
  const bridgeSpan = 34;
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan, 0.55, 2.2), woodBridgeMat);
  bridgeDeck.position.set(0, bridgeY, 0);
  root.add(bridgeDeck);

  const bridgeSnow = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan + 0.2, 0.22, 2.3), snowMat);
  bridgeSnow.position.set(0, bridgeY + 0.36, 0);
  root.add(bridgeSnow);

  // Upper truss chord & diagonal timber struts
  const topChord = new THREE.Mesh(new THREE.BoxGeometry(bridgeSpan * 0.78, 0.34, 0.34), woodBridgeMat);
  topChord.position.set(0, bridgeY + 2.3, 1.0);
  root.add(topChord);
  for (let i = -4; i <= 4; i++) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.3, 0.26), woodBridgeMat);
    strut.position.set(i * 2.4, bridgeY + 1.15, 1.0);
    root.add(strut);
    if (i < 4) {
      const diag = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.1, 0.22), woodBridgeMat);
      diag.position.set(i * 2.4 + 1.2, bridgeY + 1.15, 1.0);
      diag.rotation.z = i % 2 === 0 ? 0.72 : -0.72;
      root.add(diag);
    }
  }

  return root;
}

/**
 * Cozy Snow-Roofed Timber Winter Cabin with Glowing Amber Windows & Stone Chimney!
 * Exact match to the left village cabin in the reference photo.
 */
export function createWinterCabin(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();

  const logMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlank,
    roughness: 0.82,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf0f6ff,
    roughness: 0.86,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfff0aa,
    emissive: new THREE.Color(0xffaa24),
    emissiveIntensity: 1.65,
    roughness: 0.2,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x45250f,
    roughness: 0.88,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x7b8599,
    map: textures.stoneTunnel,
    roughness: 0.9,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 4.6), logMat);
  body.position.y = 1.6;
  body.castShadow = true;
  root.add(body);

  // Steep snow-covered gable roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.6, 4), snowMat);
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1.12, 1.0, 1.02);
  roof.position.y = 4.35;
  root.add(roof);

  // Warm glowing cabin windows on front & sides
  const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 0.14), windowGlowMat);
  frontWin.position.set(0, 1.65, 2.32);
  root.add(frontWin);

  // Dark window crossbar mullions
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.24, 0.18), darkWoodMat);
  m1.position.set(0, 1.65, 2.34);
  const m2 = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.1, 0.18), darkWoodMat);
  m2.position.set(0, 1.65, 2.34);
  root.add(m1, m2);

  for (const sx of [-2.62, 2.62]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 1.3), windowGlowMat);
    sw.position.set(sx, 1.65, 0.2);
    root.add(sw);
  }

  // Stone chimney with snow rim
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.92, 2.1, 0.92), stoneMat);
  chimney.position.set(1.3, 4.6, -0.6);
  root.add(chimney);

  return root;
}

/**
 * Giant Red-and-White Striped Festive Candy Cane along the Track!
 */
export function createCandyCane(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.candyCane,
    roughness: 0.24,
    clearcoat: 0.65,
  });
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 2.4, 0),
    new THREE.Vector3(0.28, 3.05, 0),
    new THREE.Vector3(0.85, 2.95, 0),
    new THREE.Vector3(1.02, 2.42, 0),
  ]);
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.24, 10, false), mat);
  mesh.castShadow = true;
  root.add(mesh);
  return root;
}

/**
 * Warm Vintage Winter Street Lamppost with Glowing Lantern & Additive Glow Halo!
 */
export function createLamppost(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1a202e,
    roughness: 0.45,
    metalness: 0.7,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff4bd,
    emissive: new THREE.Color(0xffb52e),
    emissiveIntensity: 1.75,
    roughness: 0.15,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    map: textures.snowParticle,
    color: 0xffb433,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.55, 8), ironMat);
  base.position.y = 0.27;
  root.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.2, 8), ironMat);
  pole.position.y = 1.9;
  root.add(pole);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.58, 6), lampMat);
  glass.position.y = 3.65;
  root.add(glass);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.28, 6), ironMat);
  cap.position.y = 4.08;
  root.add(cap);

  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.25), haloMat);
  halo.position.set(0, 3.65, 0.25);
  root.add(halo);

  return root;
}

/**
 * Rustic Snow-Capped Wooden Post & Rope Fence Segment lining the snowy winter track!
 */
export function createRoadsideFence(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlank,
    roughness: 0.84,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xd9ae6c,
    roughness: 0.88,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf0f6ff,
    roughness: 0.86,
  });

  for (const pz of [-2.4, 2.4]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.35, 0.28), woodMat);
    post.position.set(0, 0.67, pz);
    root.add(post);

    const snowCap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), snowMat);
    snowCap.scale.set(1.1, 0.55, 1.1);
    snowCap.position.set(0, 1.38, pz);
    root.add(snowCap);
  }

  const ropeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.05, -2.4),
    new THREE.Vector3(0, 0.72, 0),
    new THREE.Vector3(0, 1.05, 2.4),
  ]);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 10, 0.06, 6, false), ropeMat);
  root.add(rope);

  return root;
}

/**
 * Scenic Alpine Waterfall Cliff & Flowing Icy Blue River Pool (right flank in reference!)
 * Powered by custom cascading GLSL waterfall shader!
 */
export function createWaterfallCliff(
  waterfallShaderMat: THREE.ShaderMaterial,
): THREE.Group {
  const root = new THREE.Group();

  const cliffMat = new THREE.MeshStandardMaterial({
    color: 0x3f5482,
    roughness: 0.88,
    flatShading: true,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef5ff,
    roughness: 0.84,
  });

  // Layered icy granite cliff blocks
  const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(6.4, 1), cliffMat);
  mainRock.scale.set(1.1, 1.45, 1.35);
  mainRock.position.set(5.5, 5.2, 0);
  root.add(mainRock);

  const snowShelf = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.2, 1.2, 10), snowMat);
  snowShelf.position.set(5.2, 11.4, 0);
  root.add(snowShelf);

  // Cascading animated GLSL waterfall sheet!
  const fallMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 11.8, 1, 12), waterfallShaderMat);
  fallMesh.position.set(0.4, 5.6, 1.2);
  fallMesh.rotation.y = -0.58;
  root.add(fallMesh);

  // Glowing icy blue river stream & splash pool extending along the right flank!
  const riverMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 24), waterfallShaderMat);
  riverMesh.rotation.x = -Math.PI / 2;
  riverMesh.position.set(-1.2, 0.08, 1.5);
  root.add(riverMesh);

  return root;
}

/**
 * Continuous Curved Steel Railway Siding Spur curving smoothly from the distant horizon
 * (|x| = 104m into the winter fog) onto outer lane (-1 or +1) with gravel ballast,
 * wooden sleepers, dual steel rails, and catenary poles — ZERO cut-off stubs!
 */
export function createRailwaySpur(
  textures: ProceduralTexturePack,
  side: -1 | 1,
  mode: 'rail_enter' | 'rail_exit',
  shared?: SharedShaderUniforms,
): THREE.Group {
  const root = new THREE.Group();

  const ballastMat = new THREE.MeshStandardMaterial({
    color: 0x383e50,
    roughness: 0.94,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb8c7df,
    roughness: 0.3,
    metalness: 0.86,
  });
  const sleeperMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodPlank,
    roughness: 0.88,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xffd040,
    emissive: new THREE.Color(0xff9a00),
    emissiveIntensity: 1.9,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x20283a,
    roughness: 0.5,
    metalness: 0.6,
  });

  if (shared) {
    for (const mat of [ballastMat, steelMat, sleeperMat, beaconMat, postMat]) {
      applyTrackHillAndSparkleShader(mat, shared, false, false, false);
    }
  }

  const laneX = side * LANE_WIDTH;
  const farX = side * (LANE_WIDTH + 13.5);
  const segCount = 18;
  const zSpan = 34;
  const railGaugeHalf = 0.82;

  // Build continuous spine points:
  // 1) Long far diagonal/outer extension from |x| = 104m smoothly into the spur curve (no abrupt end!)
  // 2) Exact S-curve matching `updateDynamicObstacleMotion` in rules.ts!
  // 3) Smooth straight lead-in/lead-out along the outer road lane so rails never look chopped off!
  const spinePts: Array<{ x: number; z: number; dx: number; dz: number }> = [];

  if (mode === 'rail_enter') {
    // Far approach running from deep off-side (farX + side * 86, z = -zSpan/2 - 58) straight into (-zSpan/2, farX)
    const extSteps = 18;
    for (let i = extSteps; i >= 1; i--) {
      const f = i / extSteps;
      const x = farX + side * f * 86;
      const z = -zSpan / 2 - f * 48;
      spinePts.push({ x, z, dx: -side * 86, dz: 48 });
    }
  } else {
    // Straight lead-in along outer track lane before curving off to the side
    for (let i = 6; i >= 1; i--) {
      spinePts.push({ x: laneX, z: -zSpan / 2 - i * 3.2, dx: 0, dz: 1 });
    }
  }

  // Exact S-curve matching updateDynamicObstacleMotion
  for (let i = 0; i <= segCount; i++) {
    const u = i / segCount;
    const smooth = u * u * (3 - 2 * u);
    const x =
      mode === 'rail_enter'
        ? farX + (laneX - farX) * smooth
        : laneX + (farX - laneX) * smooth;
    const z = -zSpan / 2 + u * zSpan;

    const uNext = Math.min(1, u + 0.02);
    const sNext = uNext * uNext * (3 - 2 * uNext);
    const xNext =
      mode === 'rail_enter'
        ? farX + (laneX - farX) * sNext
        : laneX + (farX - laneX) * sNext;
    spinePts.push({ x, z, dx: xNext - x, dz: zSpan * 0.02 });
  }

  if (mode === 'rail_enter') {
    // Smooth straight continuation down the outer track lane
    for (let i = 1; i <= 7; i++) {
      spinePts.push({ x: laneX, z: zSpan / 2 + i * 3.2, dx: 0, dz: 1 });
    }
  } else {
    // Long far exit continuation from (+zSpan/2, farX) all the way out to |x| = 104m into fog!
    const extSteps = 18;
    for (let i = 1; i <= extSteps; i++) {
      const f = i / extSteps;
      const x = farX + side * f * 86;
      const z = zSpan / 2 + f * 48;
      spinePts.push({ x, z, dx: side * 86, dz: 48 });
    }
  }

  const leftRailPts: THREE.Vector3[] = [];
  const rightRailPts: THREE.Vector3[] = [];
  const centerPts: THREE.Vector3[] = [];

  for (let idx = 0; idx < spinePts.length; idx++) {
    const pt = spinePts[idx];
    const invLen = 1 / Math.max(0.001, Math.hypot(pt.dx, pt.dz));
    const nx = pt.dz * invLen;
    const nz = -pt.dx * invLen;

    centerPts.push(new THREE.Vector3(pt.x, 0.03, pt.z));
    leftRailPts.push(new THREE.Vector3(pt.x - nx * railGaugeHalf, 0.14, pt.z - nz * railGaugeHalf));
    rightRailPts.push(new THREE.Vector3(pt.x + nx * railGaugeHalf, 0.14, pt.z + nz * railGaugeHalf));

    const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.36), sleeperMat);
    sleeper.position.set(pt.x, 0.07, pt.z);
    sleeper.rotation.y = Math.atan2(pt.dx, pt.dz);
    root.add(sleeper);
  }

  // Continuous gravel ballast ribbon & dual gleaming steel rails along entire horizon-to-track spline
  const ballastCurve = new THREE.CatmullRomCurve3(centerPts);
  const ballastRibbon = new THREE.Mesh(
    new THREE.TubeGeometry(ballastCurve, 64, 1.55, 6, false),
    ballastMat,
  );
  ballastRibbon.scale.set(1, 0.06, 1);
  ballastRibbon.position.y = 0.02;
  root.add(ballastRibbon);

  for (const pts of [leftRailPts, rightRailPts]) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.07, 6, false), steelMat);
    root.add(rail);
  }

  // Railway switch signal lamp post beside the junction + distant siding poles into fog
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.8, 8), postMat);
  signPost.position.set(side * (LANE_WIDTH * 1.5 + 1.4), 1.4, 0);
  root.add(signPost);

  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), beaconMat);
  lamp.position.set(side * (LANE_WIDTH * 1.5 + 1.4), 2.85, 0);
  root.add(lamp);

  for (let k = 1; k <= 3; k++) {
    const f = k * 0.28;
    const px = farX + side * f * 86;
    const pz = (mode === 'rail_enter' ? -zSpan / 2 - f * 48 : zSpan / 2 + f * 48) - 2.6;
    const catPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.8, 7), postMat);
    catPole.position.set(px, 2.4, pz);
    root.add(catPole);
  }

  return root;
}

export interface RoadCrossingRig {
  root: THREE.Group;
  signalMatA: THREE.MeshStandardMaterial;
  signalMatB: THREE.MeshStandardMaterial;
}

/**
 * Perpendicular Winter Highway Intersection OR Railway Level Crossing spanning across
 * all 3 widened lanes AND continuing uninterrupted out to ±145m (well past fog horizon)!
 */
export function createRoadCrossing(
  textures: ProceduralTexturePack,
  kind: 'highway_crossing' | 'railway_crossing' | 'ski_crossing',
  shared?: SharedShaderUniforms,
): RoadCrossingRig {
  const root = new THREE.Group();
  const spanX = 290;
  const roadEdgeX = LANE_WIDTH * 1.5 + 1.55;
  const bendMat = <T extends THREE.MeshStandardMaterial>(mat: T): T => {
    if (shared) {
      applyTrackHillAndSparkleShader(mat, shared, false, false, false);
    }
    return mat;
  };

  const signalMatA = bendMat(
    new THREE.MeshStandardMaterial({
      color:
        kind === 'railway_crossing'
          ? 0xff3b3b
          : kind === 'ski_crossing'
            ? 0x26d9ff
            : 0xffbe2b,
      emissive: new THREE.Color(
        kind === 'railway_crossing'
          ? 0xff1c1c
          : kind === 'ski_crossing'
            ? 0x0ea8e8
            : 0xff9d00,
      ),
      emissiveIntensity: 1.85,
      roughness: 0.15,
    }),
  );
  const signalMatB = bendMat(
    new THREE.MeshStandardMaterial({
      color: kind === 'railway_crossing' ? 0xff3b3b : 0x3cff9a,
      emissive: new THREE.Color(kind === 'railway_crossing' ? 0xff1c1c : 0x10d96b),
      emissiveIntensity: 1.65,
      roughness: 0.15,
    }),
  );
  const poleMat = bendMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d2332,
      roughness: 0.48,
      metalness: 0.62,
    }),
  );
  const stripeMat = bendMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.hazardStripe,
      roughness: 0.34,
    }),
  );
  const haloMat = bendMat(
    new THREE.MeshStandardMaterial({
      map: textures.snowParticle,
      color: 0x000000,
      emissive: new THREE.Color(
        kind === 'railway_crossing' ? 0xff3838 : kind === 'ski_crossing' ? 0x38e4ff : 0xffc13b,
      ),
      emissiveIntensity: 1.4,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const snowBermMat = bendMat(
    new THREE.MeshStandardMaterial({
      color: 0xdce8ff,
      roughness: 0.86,
    }),
  );
  const streetLampMat = bendMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff2be,
      emissive: new THREE.Color(0xffb838),
      emissiveIntensity: 1.75,
      roughness: 0.16,
    }),
  );

  if (kind === 'ski_crossing') {
    // Stage 2 Alpine Forest Perpendicular Groomed Ski Trail Crossing!
    const groomedSnowMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0xeaf4ff,
        roughness: 0.62,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const grooveMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0x8fb8ef,
        roughness: 0.45,
      }),
    );
    const flagRedMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0xe62935,
        emissive: new THREE.Color(0x5a060c),
        emissiveIntensity: 0.35,
        roughness: 0.35,
      }),
    );
    const flagBlueMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0x1990ff,
        emissive: new THREE.Color(0x093a82),
        emissiveIntensity: 0.35,
        roughness: 0.35,
      }),
    );
    const timberMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0x7b4724,
        map: textures.woodPlank,
        roughness: 0.85,
      }),
    );

    const deck = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.24, 9.6), groomedSnowMat);
    deck.position.y = 0.08;
    deck.receiveShadow = true;
    root.add(deck);

    // Parallel carved ski-track ruts running smoothly across X
    for (const gz of [-2.8, -2.2, 2.2, 2.8]) {
      const rut = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.04, 0.18), grooveMat);
      rut.position.set(0, 0.21, gz);
      root.add(rut);
    }

    // Slalom flags & snow berms extending deep into the alpine pine forest!
    for (const side of [-1, 1]) {
      const extLen = spanX / 2 - roadEdgeX;
      const extCenterX = side * (roadEdgeX + extLen / 2);
      for (const bz of [-5.2, 5.2]) {
        const berm = new THREE.Mesh(new THREE.BoxGeometry(extLen, 0.42, 1.25), snowBermMat);
        berm.position.set(extCenterX, 0.18, bz);
        root.add(berm);
      }
      for (let gx = roadEdgeX + 2; gx <= 122; gx += 10) {
        const px = side * gx;
        const fMat = Math.round(gx) % 20 === 0 ? flagRedMat : flagBlueMat;
        for (const fz of [-4.6, 4.6]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.2, 6), timberMat);
          pole.position.set(px, 1.1, fz);
          root.add(pole);
          const pennant = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.05), fMat);
          pennant.position.set(px + side * 0.32, 1.9, fz);
          root.add(pennant);
        }
      }
    }

    // Trailhead wooden crossing signposts with bright icy beacons
    for (const sx of [-roadEdgeX, roadEdgeX]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.0, 8), timberMat);
      post.position.set(sx, 2.0, 5.0);
      root.add(post);
      const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.55, 0.12), flagBlueMat);
      board.position.set(sx, 3.4, 5.05);
      root.add(board);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), signalMatA);
      beacon.position.set(sx, 4.15, 5.0);
      root.add(beacon);
    }
  } else if (kind === 'highway_crossing') {
    const asphaltMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0x242c3e,
        roughness: 0.84,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const shoulderMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0x39455e,
        roughness: 0.88,
      }),
    );
    const yellowLineMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0xffcf33,
        emissive: new THREE.Color(0x8a5b00),
        emissiveIntensity: 0.25,
        roughness: 0.45,
      }),
    );
    const whiteLineMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4f8ff,
        roughness: 0.48,
      }),
    );

    // Raised thick slab (top y = 0.20) so curved icy lane rails never poke through asphalt!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.26, 10.6), asphaltMat);
    deck.position.y = 0.07;
    deck.receiveShadow = true;
    root.add(deck);

    for (const side of [-1, 1]) {
      const extLen = spanX / 2 - roadEdgeX;
      const extCenterX = side * (roadEdgeX + extLen / 2);
      for (const bz of [-5.8, 5.8]) {
        const shoulder = new THREE.Mesh(new THREE.BoxGeometry(extLen, 0.2, 1.15), shoulderMat);
        shoulder.position.set(extCenterX, 0.06, bz);
        root.add(shoulder);

        const guardrail = new THREE.Mesh(new THREE.BoxGeometry(extLen, 0.14, 0.12), whiteLineMat);
        guardrail.position.set(extCenterX, 0.66, bz + Math.sign(bz) * 0.42);
        root.add(guardrail);

        const snowBerm = new THREE.Mesh(new THREE.BoxGeometry(extLen, 0.28, 0.9), snowBermMat);
        snowBerm.position.set(extCenterX, 0.14, bz + Math.sign(bz) * 0.92);
        root.add(snowBerm);
      }

      for (let gx = roadEdgeX + 6; gx <= 126; gx += 12) {
        const px = side * gx;
        for (const bz of [-6.22, 6.22]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.14), poleMat);
          post.position.set(px, 0.4, bz);
          root.add(post);
        }
        if (Math.round(gx) % 24 === 14 || gx === roadEdgeX + 6) {
          const lampZ = side === -1 ? -6.35 : 6.35;
          const lampPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.4, 8), poleMat);
          lampPole.position.set(px, 2.7, lampZ);
          root.add(lampPole);

          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.5), poleMat);
          arm.position.set(px, 5.25, lampZ - Math.sign(lampZ) * 0.75);
          root.add(arm);

          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.34), streetLampMat);
          bulb.position.set(px, 5.14, lampZ - Math.sign(lampZ) * 1.45);
          root.add(bulb);
        }
      }
    }

    for (const bz of [-4.85, 4.85]) {
      const border = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.04, 0.24), whiteLineMat);
      border.position.set(0, 0.21, bz);
      root.add(border);
    }

    for (let x = -138; x <= 138; x += 4.6) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.22), yellowLineMat);
      dash.position.set(x, 0.21, 0);
      root.add(dash);
    }

    for (const zc of [-5.6, 5.6]) {
      for (let bx = -LANE_WIDTH * 1.3; bx <= LANE_WIDTH * 1.3; bx += 1.4) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 1.35), whiteLineMat);
        bar.position.set(bx, 0.19, zc);
        root.add(bar);
      }
    }

    for (const sx of [-roadEdgeX, roadEdgeX]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 5.2, 10), poleMat);
      mast.position.set(sx, 2.6, 5.4);
      root.add(mast);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.45, 0.45), poleMat);
      housing.position.set(sx, 4.45, 5.4);
      root.add(housing);

      const lightTop = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), signalMatA);
      lightTop.position.set(sx, 4.78, 5.66);
      root.add(lightTop);

      const lightBot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), signalMatB);
      lightBot.position.set(sx, 4.12, 5.66);
      root.add(lightBot);

      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), haloMat);
      halo.position.set(sx, 4.78, 5.82);
      root.add(halo);
    }
  } else {
    const ballastMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0x3b3f4f,
        roughness: 0.94,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    const sleeperMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: textures.woodPlank,
        roughness: 0.88,
      }),
    );
    const steelMat = bendMat(
      new THREE.MeshStandardMaterial({
        color: 0xc2d2eb,
        roughness: 0.28,
        metalness: 0.88,
      }),
    );

    const ballast = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.22, 5.8), ballastMat);
    ballast.position.y = 0.06;
    ballast.receiveShadow = true;
    root.add(ballast);

    for (let x = -138; x <= 138; x += 1.55) {
      const sleeper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.11, 3.0), sleeperMat);
      sleeper.position.set(x, 0.17, 0);
      root.add(sleeper);
    }

    for (const rz of [-0.95, 0.95]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(spanX, 0.12, 0.15), steelMat);
      rail.position.set(0, 0.24, rz);
      root.add(rail);
    }

    for (const side of [-1, 1]) {
      for (let px = roadEdgeX + 12; px <= 126; px += 22) {
        const catPole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 5.6, 8), poleMat);
        catPole.position.set(side * px, 2.8, -3.2);
        root.add(catPole);

        const catArm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.4), poleMat);
        catArm.position.set(side * px, 5.2, -1.6);
        root.add(catArm);
      }
    }

    for (const sx of [-roadEdgeX, roadEdgeX]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 4.4, 10), poleMat);
      post.position.set(sx, 2.2, 3.2);
      root.add(post);

      for (const rot of [-0.72, 0.72]) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.24, 0.1), stripeMat);
        blade.position.set(sx, 3.85, 3.32);
        blade.rotation.z = rot;
        root.add(blade);
      }

      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.14), poleMat);
      bar.position.set(sx, 2.95, 3.26);
      root.add(bar);

      const lampL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), signalMatA);
      lampL.position.set(sx - 0.42, 2.95, 3.4);
      root.add(lampL);

      const lampR = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), signalMatB);
      lampR.position.set(sx + 0.42, 2.95, 3.4);
      root.add(lampR);

      const haloL = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), haloMat);
      haloL.position.set(sx - 0.42, 2.95, 3.55);
      root.add(haloL);

      const haloR = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), haloMat);
      haloR.position.set(sx + 0.42, 2.95, 3.55);
      root.add(haloR);
    }
  }

  return { root, signalMatA, signalMatB };
}

/**
 * Dramatic Wall-Only Frozen Ravine / Broken Road Chasm spanning all 3 lanes!
 * Clearly telegraphs that the road is broken ahead and Santa MUST wall-run on `requiredWallSide` (-1 Left or +1 Right).
 */
export function createWallOnlyChasm(
  textures: ProceduralTexturePack,
  length: number,
  requiredWallSide: -1 | 1,
  iceShaderMat: THREE.ShaderMaterial,
): THREE.Group {
  const root = new THREE.Group();
  const trackSpanW = LANE_WIDTH * 3 + 2.2;

  const abyssVoidMat = new THREE.MeshStandardMaterial({
    color: 0x020816,
    emissive: new THREE.Color(0x04173b),
    emissiveIntensity: 0.75,
    roughness: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const cliffWallMat = new THREE.MeshStandardMaterial({
    color: 0x16294f,
    roughness: 0.9,
  });
  const snowEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff,
    roughness: 0.82,
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.hazardStripe,
    roughness: 0.32,
    clearcoat: 0.4,
  });
  const postMat = new THREE.MeshStandardMaterial({
    color: 0x1b2130,
    roughness: 0.45,
    metalness: 0.65,
  });
  const warningBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xffc12e,
    emissive: new THREE.Color(0xff7700),
    emissiveIntensity: 2.0,
    roughness: 0.16,
  });
  const arrowGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7ef9ff,
    emissive: new THREE.Color(0x18e0ff),
    emissiveIntensity: 1.9,
    roughness: 0.18,
  });
  const iceSpikeMat = new THREE.MeshPhysicalMaterial({
    color: 0x52dcff,
    emissive: new THREE.Color(0x0d79c4),
    emissiveIntensity: 0.55,
    roughness: 0.16,
    clearcoat: 0.85,
  });

  // TRUE OPEN VERTICAL CHASM HOLE (no flat deck covering the hole! Track road surface is discarded by shader!)
  const pitDepth = 13.5;
  const rockLedgeMat = new THREE.MeshStandardMaterial({
    color: 0x102246,
    emissive: new THREE.Color(0x051430),
    emissiveIntensity: 0.45,
    roughness: 0.92,
  });

  // 1) Abyssal dark canyon floor + shimmering glacial river far below at y = -12.4
  const abyssFloor = new THREE.Mesh(
    new THREE.BoxGeometry(trackSpanW + 1.4, 0.5, length + 1.2),
    abyssVoidMat,
  );
  abyssFloor.position.y = -pitDepth + 0.25;
  root.add(abyssFloor);

  const riverPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(trackSpanW * 0.96, length * 0.94),
    iceShaderMat,
  );
  riverPlane.rotation.x = -Math.PI / 2;
  riverPlane.position.y = -12.35;
  root.add(riverPlane);

  // 2) Four deep vertical canyon cliff walls enclosing the open pit down to y = -13.5
  for (const edgeSign of [-1, 1]) {
    const cliffFB = new THREE.Mesh(
      new THREE.BoxGeometry(trackSpanW + 1.4, pitDepth, 0.95),
      cliffWallMat,
    );
    cliffFB.position.set(0, -pitDepth * 0.5, edgeSign * (length / 2 + 0.35));
    root.add(cliffFB);

    // Stepped jagged rock/ice ledges along front & back vertical walls for unmistakable depth perspective
    for (const ly of [-2.8, -6.2, -9.6]) {
      const ledge = new THREE.Mesh(
        new THREE.BoxGeometry(trackSpanW * 0.92, 0.85, 0.72),
        rockLedgeMat,
      );
      ledge.position.set(0, ly, edgeSign * (length / 2 - 0.1));
      root.add(ledge);
    }

    // Hanging frozen icicles under the broken road lip!
    for (let x = -trackSpanW * 0.44; x <= trackSpanW * 0.44; x += 1.85) {
      const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.55, 5), iceSpikeMat);
      icicle.position.set(x, -0.82, edgeSign * (length / 2 - 0.16));
      icicle.rotation.x = Math.PI;
      root.add(icicle);
    }
  }

  for (const sideSign of [-1, 1]) {
    const cliffLR = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, pitDepth, length + 1.2),
      cliffWallMat,
    );
    cliffLR.position.set(sideSign * (trackSpanW / 2 + 0.35), -pitDepth * 0.5, 0);
    root.add(cliffLR);

    for (const ly of [-3.4, -7.4]) {
      const sideLedge = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.78, length * 0.88),
        rockLedgeMat,
      );
      sideLedge.position.set(sideSign * (trackSpanW / 2 - 0.08), ly, 0);
      root.add(sideLedge);
    }
  }

  // BOLD STRIPED ROAD GUARDRAILS & WARNING BARRIERS ("дорожные ограждения") on BOTH broken edges!
  for (const edgeSign of [-1, 1]) {
    const ez = edgeSign * (length / 2 + 0.35);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(trackSpanW + 0.8, 0.32, 0.78), stripeMat);
    lip.position.set(0, 0.16, edgeSign * (length / 2));
    root.add(lip);

    // Continuous red-and-white striped road guardrail beams across all 3 broken lanes (leaving only the lead-in launch side gap!)
    const railSections: Array<{ cx: number; w: number }> = [
      { cx: -LANE_WIDTH, w: 3.4 },
      { cx: 0, w: 3.6 },
      { cx: LANE_WIDTH, w: 3.4 },
    ];
    for (const sec of railSections) {
      // Top & lower reflective red/white guardrail rails
      const upperRail = new THREE.Mesh(new THREE.BoxGeometry(sec.w, 0.34, 0.18), stripeMat);
      upperRail.position.set(sec.cx, 1.05, ez);
      upperRail.castShadow = true;
      root.add(upperRail);

      const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(sec.w, 0.22, 0.14), stripeMat);
      lowerRail.position.set(sec.cx, 0.56, ez);
      root.add(lowerRail);

      // Sturdy dark metal A-frame barricade legs + glowing amber warning flashers on top!
      for (const legOff of [-sec.w * 0.42, sec.w * 0.42]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.24, 0.2), postMat);
        post.position.set(sec.cx + legOff, 0.64, ez);
        root.add(post);

        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.78), postMat);
        foot.position.set(sec.cx + legOff, 0.08, ez);
        root.add(foot);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), warningBeaconMat);
        beacon.position.set(sec.cx + legOff, 1.34, ez);
        root.add(beacon);
      }
    }

    // Fractured ice crystals & snow rubble along chasm rim
    for (let x = -trackSpanW * 0.44; x <= trackSpanW * 0.44; x += 2.1) {
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 5), iceSpikeMat);
      shard.position.set(x, 0.42, edgeSign * (length / 2 - 0.5));
      shard.rotation.x = -edgeSign * 0.45;
      root.add(shard);

      const snowChunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), snowEdgeMat);
      snowChunk.scale.set(1.2, 0.45, 0.85);
      snowChunk.position.set(x + 0.5, 0.18, ez + edgeSign * 0.48);
      root.add(snowChunk);
    }
  }

  // Glowing cyan directional guide chevrons right in front of the chasm pointing unmistakably toward requiredWallSide!
  for (let i = 0; i < 3; i++) {
    const chevron = new THREE.Group();
    const cz = length / 2 + 3.0 + i * 2.1;
    const cx = requiredWallSide * (1.2 + i * 1.15);
    chevron.position.set(cx, 0.26, cz);
    const legA = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.28), arrowGlowMat);
    legA.position.set(0, 0, -0.34);
    legA.rotation.y = requiredWallSide * 0.52;
    const legB = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 0.28), arrowGlowMat);
    legB.position.set(0, 0, 0.34);
    legB.rotation.y = -requiredWallSide * 0.52;
    chevron.add(legA, legB);
    root.add(chevron);
  }

  return root;
}

/**
 * Stage 2 Alpine Forest Skier Obstacle — stylized playful winter skier carving on twin skis with poles!
 */
export function createWinterSkier(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();
  const palette = [0x1c78f2, 0xe82a44, 0x16a868, 0xf28d18];
  const jacketColor = palette[Math.floor(Math.random() * palette.length)];

  const jacketMat = new THREE.MeshPhysicalMaterial({
    color: jacketColor,
    roughness: 0.34,
    clearcoat: 0.3,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1a2338,
    roughness: 0.55,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xffd147,
    roughness: 0.35,
  });
  const skiMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd22b,
    emissive: new THREE.Color(0x523400),
    emissiveIntensity: 0.2,
    roughness: 0.24,
    clearcoat: 0.7,
  });
  const goggleMat = new THREE.MeshPhysicalMaterial({
    color: 0x26e6ff,
    emissive: new THREE.Color(0x0b7aa8),
    emissiveIntensity: 0.55,
    roughness: 0.12,
    clearcoat: 0.9,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xd2e2f8,
    roughness: 0.3,
    metalness: 0.75,
  });

  // Twin curved alpine skis resting flush on y = 0.04
  for (const sx of [-0.3, 0.3]) {
    const ski = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 2.35), skiMat);
    ski.position.set(sx, 0.04, 0);
    ski.castShadow = true;
    root.add(ski);

    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.36), skiMat);
    tip.position.set(sx, 0.14, 1.24);
    tip.rotation.x = -0.52;
    root.add(tip);

    // Ski boots + bent athletic legs
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.78, 0.3), pantsMat);
    leg.position.set(sx, 0.48, -0.05);
    leg.rotation.x = 0.22;
    leg.castShadow = true;
    root.add(leg);
  }

  // Forward-leaning torso & backpack
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.88, 0.52), jacketMat);
  torso.position.set(0, 1.18, 0.04);
  torso.rotation.x = 0.28;
  torso.castShadow = true;
  root.add(torso);

  // Arms reaching forward (+Z) from shoulders to grip dual ski poles angled backward
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.66, 10), jacketMat);
    arm.position.set(side * 0.56, 1.18, 0.24);
    arm.rotation.set(-0.78, 0, side * 0.16);
    root.add(arm);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.55, 6), poleMat);
    pole.position.set(side * 0.64, 0.72, 0.04);
    pole.rotation.x = -0.62;
    root.add(pole);
  }

  // Head + bright knit beanie + reflective ski goggles
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.44, 14), skinMat);
  head.position.set(0, 1.78, 0.18);
  root.add(head);

  const beanie = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), jacketMat);
  beanie.scale.set(1.04, 0.85, 1.04);
  beanie.position.set(0, 1.96, 0.16);
  root.add(beanie);

  const pom = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xf6f9ff, roughness: 0.8 }),
  );
  pom.position.set(0, 2.24, 0.12);
  root.add(pom);

  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.14), goggleMat);
  goggles.position.set(0, 1.82, 0.42);
  root.add(goggles);

  // Soft snow wake behind skis
  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.8),
    new THREE.MeshBasicMaterial({
      map: textures.snowParticle,
      color: 0xe6f4ff,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.03, -1.2);
  root.add(wake);

  return root;
}

/**
 * Stage 2 Alpine Forest Snowboarder Obstacle — sideways carving stance on a curved neon snowboard!
 */
export function createWinterSnowboarder(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();
  const hoodieMat = new THREE.MeshPhysicalMaterial({
    color: 0xff4c29,
    roughness: 0.36,
    clearcoat: 0.28,
  });
  const boardMat = new THREE.MeshPhysicalMaterial({
    color: 0x18e0ff,
    emissive: new THREE.Color(0x074d7a),
    emissiveIntensity: 0.35,
    roughness: 0.18,
    clearcoat: 0.85,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x1f2b47,
    roughness: 0.58,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b2130,
    roughness: 0.26,
    clearcoat: 0.65,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xffc526,
    emissive: new THREE.Color(0xb86d00),
    emissiveIntensity: 0.55,
    roughness: 0.12,
    clearcoat: 0.9,
  });

  // Curved racing snowboard flush on y = 0.06
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 2.25), boardMat);
  board.position.set(0, 0.06, 0);
  board.castShadow = true;
  root.add(board);

  for (const ez of [-1.18, 1.18]) {
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.34), boardMat);
    nose.position.set(0, 0.14, ez);
    nose.rotation.x = ez > 0 ? -0.45 : 0.45;
    root.add(nose);
  }

  // Rider turned sideways in dynamic snowboarding stance
  const rider = new THREE.Group();
  rider.rotation.y = Math.PI * 0.42;
  root.add(rider);

  for (const lx of [-0.34, 0.34]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.3), pantsMat);
    leg.position.set(lx, 0.44, 0);
    leg.rotation.z = lx < 0 ? -0.18 : 0.18;
    leg.castShadow = true;
    rider.add(leg);
  }

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.86, 0.5), hoodieMat);
  torso.position.set(0, 1.12, 0);
  torso.rotation.z = -0.14;
  torso.castShadow = true;
  rider.add(torso);

  // Arms outstretched for snowboard balance!
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 10), hoodieMat);
    arm.position.set(side * 0.68, 1.24, 0.04);
    arm.rotation.z = side * 1.18;
    rider.add(arm);
  }

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), helmetMat);
  helmet.position.set(0, 1.76, 0);
  rider.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.18), visorMat);
  visor.position.set(0.24, 1.74, 0.14);
  visor.rotation.y = 0.6;
  rider.add(visor);

  const wake = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshBasicMaterial({
      map: textures.snowParticle,
      color: 0xdff2ff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  wake.rotation.x = -Math.PI / 2;
  wake.position.set(0, 0.03, -1.1);
  root.add(wake);

  return root;
}

/**
 * Stage 2 Giant Sculpted Snowdrift Bank ("сугробы") replacing city brick buildings for wall-running!
 */
export function createGiantSnowdriftWall(
  textures: ProceduralTexturePack,
  side: -1 | 1,
  length: number,
): THREE.Group {
  const root = new THREE.Group();
  const faceX = side * (LANE_WIDTH * 1.5 + 1.15);

  const snowMainMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f3ff,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.08,
    roughness: 0.62,
    clearcoat: 0.25,
  });
  const iceFacetMat = new THREE.MeshPhysicalMaterial({
    color: 0x9cd8ff,
    emissive: new THREE.Color(0x165a9c),
    emissiveIntensity: 0.28,
    roughness: 0.22,
    clearcoat: 0.78,
  });
  const guideGlowMat = new THREE.MeshStandardMaterial({
    color: 0x7ef9ff,
    emissive: new THREE.Color(0x18e0ff),
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const pineGreenMat = new THREE.MeshStandardMaterial({
    color: 0x166343,
    roughness: 0.78,
  });

  // Sculpted layered alpine snowdrift bank (organic curved silhouette with flat inner ice-packed wall-run face!)
  const driftIceBaseMat = new THREE.MeshPhysicalMaterial({
    color: 0xc2defa,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.08,
    roughness: 0.56,
    clearcoat: 0.35,
  });

  // Inner compacted ice-snow wall-run core (tapered smoothly on outer flank by overlapping snow dunes!)
  const driftCore = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 4.9, length - 2.4),
    driftIceBaseMat,
  );
  driftCore.position.set(faceX + side * 1.6, 2.45, 0);
  driftCore.castShadow = true;
  driftCore.receiveShadow = true;
  root.add(driftCore);

  // Sculpted organic front & back sloped snowdrift noses so ends taper smoothly into the ground!
  for (const endSign of [-1, 1]) {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(3.1, 14, 10), snowMainMat);
    nose.scale.set(1.15, 0.95, 1.25);
    nose.position.set(faceX + side * 2.55, 1.9, endSign * (length / 2 - 1.4));
    root.add(nose);

    const lowDrift = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 8), snowMainMat);
    lowDrift.scale.set(1.3, 0.55, 1.4);
    lowDrift.position.set(faceX + side * 2.1, 0.85, endSign * (length / 2 + 0.65));
    root.add(lowDrift);
  }

  // Rolling billowing snowdrift dunes & outer alpine slope pillows along the entire length
  const domeCount = Math.max(5, Math.floor(length / 3.4));
  for (let i = 0; i < domeCount; i++) {
    const u = i / Math.max(1, domeCount - 1);
    const dz = -length / 2 + 1.8 + u * (length - 3.6);
    const archH = Math.sin(u * Math.PI) * 1.15;

    // Main billowing crest pillow overhanging the inner wall slightly like wind-sculpted snow!
    const crest = new THREE.Mesh(new THREE.SphereGeometry(2.7, 14, 10), snowMainMat);
    crest.scale.set(1.32, 0.78, 1.25);
    crest.position.set(faceX + side * 2.45, 4.95 + archH + (i % 2) * 0.25, dz);
    root.add(crest);

    // Wide soft outer snowbank apron blending smoothly into the snowy forest floor
    const outerBank = new THREE.Mesh(new THREE.SphereGeometry(3.4, 12, 8), snowMainMat);
    outerBank.scale.set(1.25, 0.92, 1.2);
    outerBank.position.set(faceX + side * 4.5, 2.1 + archH * 0.4, dz);
    root.add(outerBank);

    // Sparkling blue icy glaze patches along the parkour wall-run face
    const icePatch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 2.7), iceFacetMat);
    icePatch.position.set(faceX - side * 0.04, 2.45, dz);
    root.add(icePatch);

    // Small snow-dusted evergreen pine saplings perched naturally on the snowdrift summit!
    if (i % 2 === 1) {
      const topPine = new THREE.Mesh(new THREE.ConeGeometry(1.05, 2.6, 7), pineGreenMat);
      topPine.position.set(faceX + side * 3.8, 7.0 + archH, dz);
      root.add(topPine);
      const topSnow = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.15, 7), snowMainMat);
      topSnow.position.set(faceX + side * 3.8, 7.9 + archH, dz);
      root.add(topSnow);
    }
  }

  // Luminous frost trail stripe showing exact wall-run sweet-spot height!
  const runStripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, length - 2.6), guideGlowMat);
  runStripe.position.set(faceX - side * 0.08, 2.55, 0);
  root.add(runStripe);

  return root;
}

export interface CutsceneVillageRig {
  root: THREE.Group;
  workshopPos: THREE.Vector3;
  chimneyTopPos: THREE.Vector3;
  fireplacePos: THREE.Vector3;
  tableSackPos: THREE.Vector3;
  guardBoothPos: THREE.Vector3;
  spyRope: THREE.Mesh;
  chimneyRopeKnot: THREE.Group;
  tableSack: THREE.Group;
  alarmBeaconMat: THREE.MeshStandardMaterial;
  alarmLight: THREE.PointLight;
  sleepZzzGroup: THREE.Group;
  fireGlowMat: THREE.MeshStandardMaterial;
  workshopLight: THREE.PointLight;
  tableSpotLight: THREE.PointLight;
  porchLight: THREE.PointLight;
  sackMat: THREE.MeshPhysicalMaterial;
  crateWaypoints: THREE.Vector3[];
}

/**
 * Full-Scale Complete 4-Wall Gift Warehouse & Santa's Village Film Set:
 * - Complete enclosed 16m x 14m x 6.4m wooden Gift Warehouse with ALL 4 walls, double warehouse doors,
 *   frosted glowing windows, complete pitched snowy roof, solid terracotta brick fireplace + tall roof chimney!
 * - Huge unobstructed interior space so the Spy Fox can hide behind crates & the First-Person POV Spy HUD
 *   has 100% clear sightlines onto the glowing Gift Sack with ZERO wall/crate/HUD overlap!
 * - Complete "ОХРАНА" Security Guard Booth beside the warehouse courtyard with rotating red alarm siren!
 */
export function createCutsceneVillageSet(
  textures: ProceduralTexturePack,
): CutsceneVillageRig {
  const root = new THREE.Group();

  const logWallMat = new THREE.MeshStandardMaterial({
    color: 0x7a4623,
    map: textures.woodPlank,
    roughness: 0.84,
  });
  const interiorWallMat = new THREE.MeshStandardMaterial({
    color: 0x62391f,
    map: textures.woodPlank,
    roughness: 0.88,
  });
  const floorWoodMat = new THREE.MeshStandardMaterial({
    color: 0x542f18,
    map: textures.woodPlank,
    roughness: 0.78,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xa6422c,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.045,
    roughness: 0.88,
  });
  const roofSnowMat = new THREE.MeshStandardMaterial({
    color: 0xedf4ff,
    roughness: 0.85,
  });
  const roofUnderMat = new THREE.MeshStandardMaterial({
    color: 0x452613,
    roughness: 0.9,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1b2233,
    roughness: 0.45,
    metalness: 0.6,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0x11131a,
    roughness: 0.75,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.crateWood,
    roughness: 0.82,
  });
  const fireGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffd268,
    emissive: new THREE.Color(0xff7718),
    emissiveIntensity: 1.75,
    roughness: 0.3,
  });
  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: new THREE.Color(0xffaa38),
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const alarmBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff2828,
    emissive: new THREE.Color(0xff0f18),
    emissiveIntensity: 0.25,
    roughness: 0.16,
  });
  const ohranaSignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.ohranaPatch,
    roughness: 0.45,
  });
  const boothWallMat = new THREE.MeshStandardMaterial({
    color: 0x1b336e,
    roughness: 0.52,
    metalness: 0.12,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x99d2ff,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.38,
  });

  // ================= 0. DEDICATED LEFT-OF-ROAD WAREHOUSE COURTYARD, PAVED PAD & PERIMETER FENCE =================
  // Main 3-lane highway occupies x ∈ [-6.1, +6.1]. Warehouse compound sits cleanly LEFT of the road (x ∈ [-31, -6.5])!
  // Courtyard snow surrounds the warehouse exterior ONLY — NEVER passes underneath the interior wood floor!
  // Warehouse footprint is x ∈ [-26.5, -10.5], z ∈ [-23.5, -9.5].
  const frontSnow = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.3, 9.0), roofSnowMat);
  frontSnow.position.set(-19.1, 0.0, -5.0);
  frontSnow.receiveShadow = true;
  root.add(frontSnow);

  const backSnow = new THREE.Mesh(new THREE.BoxGeometry(25.2, 0.3, 6.0), roofSnowMat);
  backSnow.position.set(-19.1, 0.0, -26.5);
  backSnow.receiveShadow = true;
  root.add(backSnow);

  const leftSnow = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.3, 14.0), roofSnowMat);
  leftSnow.position.set(-29.1, 0.0, -16.5);
  leftSnow.receiveShadow = true;
  root.add(leftSnow);

  const rightSnow = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.3, 14.0), roofSnowMat);
  rightSnow.position.set(-8.5, 0.0, -16.5);
  rightSnow.receiveShadow = true;
  root.add(rightSnow);

  // Paved asphalt courtyard road pad ("дорожная площадка") in front of the warehouse + connecting driveway to main road!
  const padAsphaltMat = new THREE.MeshStandardMaterial({
    color: 0x263044,
    roughness: 0.85,
    metalness: 0.06,
  });
  const padLineMat = new THREE.MeshStandardMaterial({
    color: 0xf4c83c,
    roughness: 0.45,
  });
  const courtyardPad = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.14, 7.6), padAsphaltMat);
  courtyardPad.position.set(-15.5, 0.16, -5.8);
  courtyardPad.receiveShadow = true;
  root.add(courtyardPad);

  // Access driveway seamlessly connecting courtyard pad to the main highway edge (x = -6.1)
  const accessDriveway = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 5.4), padAsphaltMat);
  accessDriveway.position.set(-7.6, 0.16, -6.0);
  accessDriveway.receiveShadow = true;
  root.add(accessDriveway);

  // Yellow loading-bay lines on the warehouse courtyard road pad
  for (const lz of [-8.8, -2.8]) {
    const padBorder = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.03, 0.16), padLineMat);
    padBorder.position.set(-15.6, 0.24, lz);
    root.add(padBorder);
  }
  for (let i = 0; i < 4; i++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.15), padLineMat);
    dash.position.set(-19.2 + i * 3.1, 0.24, -5.8);
    root.add(dash);
  }

  // Perimeter Security Fence ("ограждение") enclosing the warehouse compound with an open driveway gate onto the main road!
  const fencePostMat = new THREE.MeshStandardMaterial({
    color: 0x21293b,
    roughness: 0.5,
    metalness: 0.55,
  });
  const fencePanelMat = new THREE.MeshStandardMaterial({
    color: 0x3b4863,
    roughness: 0.65,
    metalness: 0.32,
  });
  const gateStripeMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.hazardStripe,
    roughness: 0.35,
  });
  const addFenceRun = (x0: number, z0: number, x1: number, z1: number) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.4) return;
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const ang = Math.atan2(dx, dz);

    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, len), fencePostMat);
    railTop.position.set(midX, 1.85, midZ);
    railTop.rotation.y = ang;
    root.add(railTop);

    const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len), fencePostMat);
    railMid.position.set(midX, 0.95, midZ);
    railMid.rotation.y = ang;
    root.add(railMid);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, len), fencePanelMat);
    panel.position.set(midX, 1.02, midZ);
    panel.rotation.y = ang;
    root.add(panel);

    const postSteps = Math.max(2, Math.ceil(len / 3.2));
    for (let i = 0; i <= postSteps; i++) {
      const f = i / postSteps;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.15, 0.22), fencePostMat);
      post.position.set(x0 + dx * f, 1.12, z0 + dz * f);
      root.add(post);
    }
  };

  // West, North, South perimeter runs + East roadside fence split by wide open driveway gate (z ∈ [-8.8, -3.2])
  addFenceRun(-30.6, -28.6, -30.6, -1.2);
  addFenceRun(-30.6, -28.6, -6.9, -28.6);
  addFenceRun(-30.6, -1.2, -6.9, -1.2);
  addFenceRun(-6.9, -28.6, -6.9, -8.8);
  addFenceRun(-6.9, -3.2, -6.9, -1.2);

  // Striped Security Gate Pillars flanking the open driveway entrance onto the main highway
  for (const gz of [-8.8, -3.2]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.75, 0.58), gateStripeMat);
    pillar.position.set(-6.9, 1.4, gz);
    root.add(pillar);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), windowGlowMat);
    cap.position.set(-6.9, 2.9, gz);
    root.add(cap);
  }

  // ================= 1. FULL-SCALE 4-WALL GIFT WAREHOUSE (OFF TO LEFT OF MAIN ROAD: x = -18.5, z = -16.5) =================
  const W = 16.0;
  const D = 14.0;
  const H = 6.2;
  const workshopPos = new THREE.Vector3(-18.5, 0, -16.5);
  const workshop = new THREE.Group();
  workshop.position.copy(workshopPos);
  root.add(workshop);

  // Raised timber foundation + wide warehouse floor (top y = 0.36)
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 0.4, 0.36, D + 0.4), floorWoodMat);
  floor.position.y = 0.18;
  floor.receiveShadow = true;
  workshop.add(floor);

  // ALL FOUR COMPLETE ENCLOSED WAREHOUSE WALLS!
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.46), logWallMat);
  backWall.position.set(0, H / 2, -D / 2);
  backWall.castShadow = true;
  workshop.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, H, D), logWallMat);
  leftWall.position.set(-W / 2, H / 2, 0);
  leftWall.castShadow = true;
  workshop.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.46, H, D), logWallMat);
  rightWall.position.set(W / 2, H / 2, 0);
  rightWall.castShadow = true;
  workshop.add(rightWall);

  // Complete Front Wall (+Z) with grand central warehouse double-doorway opening & glowing frosted windows!
  const frontLeftPanel = new THREE.Mesh(new THREE.BoxGeometry(5.6, H, 0.46), logWallMat);
  frontLeftPanel.position.set(-5.2, H / 2, D / 2);
  frontLeftPanel.castShadow = true;
  workshop.add(frontLeftPanel);

  const frontRightPanel = new THREE.Mesh(new THREE.BoxGeometry(5.6, H, 0.46), logWallMat);
  frontRightPanel.position.set(5.2, H / 2, D / 2);
  frontRightPanel.castShadow = true;
  workshop.add(frontRightPanel);

  // Overhead lintel beam above the double doors
  const frontLintel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.0, 0.5), logWallMat);
  frontLintel.position.set(0, H - 1.0, D / 2);
  workshop.add(frontLintel);

  // Heavy Timber Double Doors (partially swung open outward so Santa walks cleanly out!)
  for (const dSide of [-1, 1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.15, 4.15, 0.22), interiorWallMat);
    door.position.set(dSide * 2.45, 2.25, D / 2 + 0.95);
    door.rotation.y = -dSide * 1.15;
    workshop.add(door);
  }

  // Warm Glowing Frosted Warehouse Windows on front & right exterior walls
  for (const wx of [-5.2, 5.2]) {
    const winFrame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.9, 0.54), darkMetalMat);
    winFrame.position.set(wx, 3.2, D / 2);
    workshop.add(winFrame);
    const winPane = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.55, 0.58), windowGlowMat);
    winPane.position.set(wx, 3.2, D / 2);
    workshop.add(winPane);
  }
  for (const wz of [-3.5, 3.5]) {
    const sideWin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.7, 2.1), windowGlowMat);
    sideWin.position.set(W / 2, 3.2, wz);
    workshop.add(sideWin);
  }

  // Timber Roof Trusses & Complete Pitched Snowy Warehouse Roof (peak y ≈ 9.6m!)
  for (const tz of [-4.2, 0, 4.2]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.6, 0.32, 0.32), roofUnderMat);
    beam.position.set(0, H - 0.18, tz);
    workshop.add(beam);
  }
  for (const rSide of [-1, 1]) {
    const slope = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.42, D + 1.8), roofSnowMat);
    slope.position.set(rSide * 4.35, H + 1.65, 0);
    slope.rotation.z = -rSide * 0.36;
    slope.castShadow = true;
    workshop.add(slope);
  }
  // Exact-fit Triangular Timber Gables flush under the pitched snowy roof (ZERO overhang clipping!)
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-W / 2, 0);
  gableShape.lineTo(W / 2, 0);
  gableShape.lineTo(0, 3.15);
  gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.44, bevelEnabled: false });
  for (const gz of [-D / 2 - 0.22, D / 2 - 0.22]) {
    const gable = new THREE.Mesh(gableGeo, logWallMat);
    gable.position.set(0, H, gz);
    workshop.add(gable);
  }

  // Warm Glowing Porch Lantern above the Grand Double Doors + Courtyard Fill Light!
  const porchLantern = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), windowGlowMat);
  porchLantern.position.set(0, 4.95, D / 2 + 0.55);
  workshop.add(porchLantern);
  const porchLight = new THREE.PointLight(0xffcb78, 7.5, 24, 1.15);
  porchLight.position.set(0, 4.8, D / 2 + 2.4);
  workshop.add(porchLight);

  // Warm Interior Hanging Warehouse Ceiling Lanterns
  const workshopLight = new THREE.PointLight(0xffbc68, 6.8, 24, 1.2);
  workshopLight.position.set(0, 5.2, 0);
  workshop.add(workshopLight);
  const tableSpotLight = new THREE.PointLight(0xffd282, 5.4, 14, 1.25);
  tableSpotLight.position.set(3.8, 4.4, -1.6);
  workshop.add(tableSpotLight);

  // Tall HOLLOW Terracotta Brick Fireplace & Chimney (4 separate walls enclosing an ACTUAL open flue hole!)
  const chimneyCx = -4.8;
  const chimneyCz = -4.8;
  const sootMat = new THREE.MeshStandardMaterial({
    color: 0x05060a,
    roughness: 0.98,
  });

  // Hearth surround with hollow front arch opening
  const hearthBack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.0, 0.48), brickMat);
  hearthBack.position.set(chimneyCx, 1.65, chimneyCz - 0.72);
  workshop.add(hearthBack);
  for (const hx of [-1.14, 1.14]) {
    const hearthSide = new THREE.Mesh(new THREE.BoxGeometry(0.52, 3.0, 1.85), brickMat);
    hearthSide.position.set(chimneyCx + hx, 1.65, chimneyCz);
    workshop.add(hearthSide);
  }
  const hearthMantel = new THREE.Mesh(new THREE.BoxGeometry(2.88, 0.78, 1.92), brickMat);
  hearthMantel.position.set(chimneyCx, 2.76, chimneyCz);
  workshop.add(hearthMantel);

  const fireBackDark = new THREE.Mesh(new THREE.BoxGeometry(1.72, 2.15, 0.14), sootMat);
  fireBackDark.position.set(chimneyCx, 1.38, chimneyCz - 0.42);
  workshop.add(fireBackDark);

  const embers = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, 0.36), fireGlowMat);
  embers.position.set(chimneyCx, 0.48, chimneyCz - 0.12);
  workshop.add(embers);

  // HOLLOW 4-WALLED BRICK CHIMNEY SHAFT (outer 1.92m x 1.92m, inner OPEN shaft 1.36m x 1.36m!)
  const shaftH = 7.65;
  const shaftY = 6.82;
  const wallT = 0.28;
  const outerW = 1.92;
  const innerSpan = outerW - wallT * 2; // 1.36m true open hole!

  const chWallFront = new THREE.Mesh(new THREE.BoxGeometry(outerW, shaftH, wallT), brickMat);
  chWallFront.position.set(chimneyCx, shaftY, chimneyCz + (outerW - wallT) * 0.5);
  chWallFront.castShadow = true;
  workshop.add(chWallFront);

  const chWallBack = new THREE.Mesh(new THREE.BoxGeometry(outerW, shaftH, wallT), brickMat);
  chWallBack.position.set(chimneyCx, shaftY, chimneyCz - (outerW - wallT) * 0.5);
  chWallBack.castShadow = true;
  workshop.add(chWallBack);

  const chWallLeft = new THREE.Mesh(new THREE.BoxGeometry(wallT, shaftH, innerSpan), brickMat);
  chWallLeft.position.set(chimneyCx - (outerW - wallT) * 0.5, shaftY, chimneyCz);
  chWallLeft.castShadow = true;
  workshop.add(chWallLeft);

  const chWallRight = new THREE.Mesh(new THREE.BoxGeometry(wallT, shaftH, innerSpan), brickMat);
  chWallRight.position.set(chimneyCx + (outerW - wallT) * 0.5, shaftY, chimneyCz);
  chWallRight.castShadow = true;
  workshop.add(chWallRight);

  // Dark soot lining inside the open chimney mouth so the hollow depth reads unmistakably from above!
  const sootDepth = 4.2;
  const sootY = 10.65 - sootDepth * 0.5;
  const sootFront = new THREE.Mesh(new THREE.BoxGeometry(innerSpan, sootDepth, 0.04), sootMat);
  sootFront.position.set(chimneyCx, sootY, chimneyCz + innerSpan * 0.5 - 0.02);
  workshop.add(sootFront);
  const sootBack = new THREE.Mesh(new THREE.BoxGeometry(innerSpan, sootDepth, 0.04), sootMat);
  sootBack.position.set(chimneyCx, sootY, chimneyCz - innerSpan * 0.5 + 0.02);
  workshop.add(sootBack);
  const sootLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, sootDepth, innerSpan), sootMat);
  sootLeft.position.set(chimneyCx - innerSpan * 0.5 + 0.02, sootY, chimneyCz);
  workshop.add(sootLeft);
  const sootRight = new THREE.Mesh(new THREE.BoxGeometry(0.04, sootDepth, innerSpan), sootMat);
  sootRight.position.set(chimneyCx + innerSpan * 0.5 - 0.02, sootY, chimneyCz);
  workshop.add(sootRight);

  // 4 Separate Snowy Rim Strips framing the HOLLOW chimney mouth (leaving the center 1.36m x 1.36m COMPLETELY OPEN!)
  const rimY = 10.72;
  const rimT = 0.42;
  const rimOuter = 2.22;
  const rimFBGeo = new THREE.BoxGeometry(rimOuter, 0.32, rimT);
  const rimLRGeo = new THREE.BoxGeometry(rimT, 0.32, rimOuter - rimT * 2);
  for (const rz of [-1, 1]) {
    const rFB = new THREE.Mesh(rimFBGeo, roofSnowMat);
    rFB.position.set(chimneyCx, rimY, chimneyCz + rz * (rimOuter - rimT) * 0.5);
    workshop.add(rFB);
  }
  for (const rx of [-1, 1]) {
    const rLR = new THREE.Mesh(rimLRGeo, roofSnowMat);
    rLR.position.set(chimneyCx + rx * (rimOuter - rimT) * 0.5, rimY, chimneyCz);
    workshop.add(rLR);
  }

  // Taut Black Spy Grapple Rope descending straight down the hollow chimney opening + visible tied rim knot!
  const spyRope = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 10.5, 8), ropeMat);
  spyRope.position.set(chimneyCx, 5.75, chimneyCz);
  spyRope.visible = false;
  workshop.add(spyRope);

  const chimneyRopeKnot = new THREE.Group();
  chimneyRopeKnot.position.set(chimneyCx, rimY, chimneyCz);
  const knotMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d26,
    roughness: 0.72,
  });
  // Braided rope collar looping cleanly around the right chimney rim edge + anchor strap across to the center shaft!
  const rimWrap = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.065, 10, 18), knotMat);
  rimWrap.position.set(0.92, 0.04, 0);
  rimWrap.rotation.y = Math.PI / 2;
  chimneyRopeKnot.add(rimWrap);

  const rimKnotBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), knotMat);
  rimKnotBulb.position.set(0.84, 0.24, 0.06);
  chimneyRopeKnot.add(rimKnotBulb);

  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.86, 0.22, 0),
    new THREE.Vector3(0.45, 0.24, 0),
    new THREE.Vector3(0.04, 0.14, 0),
    new THREE.Vector3(0.0, -0.35, 0),
  ]);
  const bridgeCable = new THREE.Mesh(
    new THREE.TubeGeometry(bridgeCurve, 12, 0.052, 8, false),
    knotMat,
  );
  chimneyRopeKnot.add(bridgeCable);
  chimneyRopeKnot.visible = false;
  workshop.add(chimneyRopeKnot);

  // Spacious Interior Gift Warehouse Crates arranged with a clear navigable stealth lane around `spyCrateA`
  const spyCrateA = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.75, 1.7), crateMat);
  spyCrateA.position.set(-2.4, 1.22, -1.0);
  spyCrateA.castShadow = true;
  workshop.add(spyCrateA);

  const spyCrateATop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.15), crateMat);
  spyCrateATop.position.set(-2.5, 2.65, -1.05);
  spyCrateATop.rotation.y = 0.22;
  workshop.add(spyCrateATop);

  // Storage pallets stacked neatly against back & side walls
  const storageCoords: Array<[number, number, number, number]> = [
    [-6.2, 1.1, 2.6, 1.6],
    [-6.2, 2.6, 2.6, 1.2],
    [-6.2, 1.1, 4.5, 1.6],
    [0.2, 1.1, -5.4, 1.6],
    [2.0, 1.1, -5.4, 1.6],
    [1.1, 2.55, -5.4, 1.3],
    [6.1, 1.1, 3.2, 1.6],
    [6.1, 2.5, 3.2, 1.2],
  ];
  for (const [cx, cy, cz, sz] of storageCoords) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(sz, sz, sz), crateMat);
    box.position.set(cx, cy, cz);
    workshop.add(box);
  }

  // Hero Unobstructed Gift Pedestal Table in the spacious right-center aisle (local x = 4.0, z = -1.6)
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 1.8), floorWoodMat);
  tableTop.position.set(4.0, 1.22, -1.6);
  workshop.add(tableTop);
  for (const lx of [-1.2, 1.2]) {
    for (const lz of [-0.7, 0.7]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), logWallMat);
      leg.position.set(4.0 + lx, 0.68, -1.6 + lz);
      workshop.add(leg);
    }
  }

  // Hero Glowing Red Gift Sack sitting proudly on the unobstructed pedestal table!
  const tableSack = new THREE.Group();
  tableSack.position.set(4.0, 1.32, -1.6);
  const sackMat = new THREE.MeshPhysicalMaterial({
    color: 0xc81622,
    emissive: new THREE.Color(0x45080d),
    emissiveIntensity: 0.55,
    roughness: 0.7,
    clearcoat: 0.18,
  });
  const goldTieMat = new THREE.MeshStandardMaterial({
    color: 0xf7c934,
    emissive: new THREE.Color(0x9a6b00),
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.42,
  });
  const sackBody = new THREE.Mesh(new THREE.SphereGeometry(0.66, 18, 16), sackMat);
  sackBody.scale.set(1.08, 1.15, 0.96);
  sackBody.position.y = 0.64;
  sackBody.castShadow = true;
  tableSack.add(sackBody);
  const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.06, 10, 18), goldTieMat);
  sackTie.rotation.x = Math.PI / 2;
  sackTie.position.y = 1.26;
  tableSack.add(sackTie);
  const sackTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.28, 0.32, 14), sackMat);
  sackTop.position.y = 1.44;
  tableSack.add(sackTop);
  const giftGreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.36, 0.36),
    new THREE.MeshPhysicalMaterial({ color: 0x169c46, roughness: 0.28, clearcoat: 0.4 }),
  );
  giftGreen.position.set(-0.2, 1.66, 0.04);
  giftGreen.rotation.set(0.15, 0.3, 0.2);
  tableSack.add(giftGreen);
  const giftGold = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.32, 0.32),
    new THREE.MeshPhysicalMaterial({ color: 0xf8be1c, roughness: 0.28, clearcoat: 0.4 }),
  );
  giftGold.position.set(0.2, 1.68, -0.02);
  giftGold.rotation.set(-0.1, -0.25, -0.15);
  tableSack.add(giftGold);
  workshop.add(tableSack);

  // ================= 2. "ОХРАНА" SECURITY GUARD BOOTH BESIDE DRIVEWAY GATE (x = -8.8, z = -3.4) =================
  const guardBoothPos = new THREE.Vector3(-8.8, 0.18, -3.4);
  const booth = new THREE.Group();
  booth.position.copy(guardBoothPos);
  root.add(booth);

  const boothBase = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 3.2), darkMetalMat);
  boothBase.position.y = 0.12;
  booth.add(boothBase);

  const boothBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.3, 0.24), boothWallMat);
  boothBack.position.set(0, 1.65, -1.48);
  booth.add(boothBack);

  const boothRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.3, 3.2), boothWallMat);
  boothRight.position.set(1.58, 1.65, 0);
  booth.add(boothRight);

  const boothCounter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.12, 0.34), boothWallMat);
  boothCounter.position.set(0, 0.62, 1.44);
  booth.add(boothCounter);

  const boothWindowPane = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.55, 0.05), glassMat);
  boothWindowPane.position.set(0, 2.05, 1.46);
  booth.add(boothWindowPane);

  for (const sx of [-1.54, 1.54]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.3, 0.24), darkMetalMat);
    col.position.set(sx, 1.65, 1.46);
    booth.add(col);
  }

  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.3, 3.7), darkMetalMat);
  boothRoof.position.y = 3.38;
  booth.add(boothRoof);

  const boothSnow = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.24, 3.8), roofSnowMat);
  boothSnow.position.y = 3.62;
  booth.add(boothSnow);

  const ohranaMarquee = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.68, 0.14), ohranaSignMat);
  ohranaMarquee.position.set(0, 3.42, 1.88);
  booth.add(ohranaMarquee);

  const beaconBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.24, 14),
    darkMetalMat,
  );
  beaconBase.position.set(0, 3.84, 0.35);
  booth.add(beaconBase);

  const beaconDome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 14), alarmBeaconMat);
  beaconDome.position.set(0, 4.12, 0.35);
  booth.add(beaconDome);

  const alarmLight = new THREE.PointLight(0xff1424, 0, 30, 1.25);
  alarmLight.position.set(0, 4.5, 0.9);
  booth.add(alarmLight);

  const sleepZzzGroup = new THREE.Group();
  sleepZzzGroup.position.set(0.38, 2.42, 0.2);
  const zMat = new THREE.MeshStandardMaterial({
    color: 0xdbf4ff,
    emissive: new THREE.Color(0x5ac8ff),
    emissiveIntensity: 1.4,
  });
  for (let i = 0; i < 3; i++) {
    const zBlock = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 + i * 0.06, 0.18 + i * 0.06, 0.08),
      zMat,
    );
    zBlock.position.set(i * 0.28, i * 0.34, 0);
    zBlock.rotation.z = -0.2 + i * 0.12;
    sleepZzzGroup.add(zBlock);
  }
  sleepZzzGroup.visible = false;
  booth.add(sleepZzzGroup);

  const chimneyTopPos = new THREE.Vector3(workshopPos.x - 4.8, 10.8, workshopPos.z - 4.8);
  const fireplacePos = new THREE.Vector3(workshopPos.x - 4.8, 0.36, workshopPos.z - 2.6);
  const tableSackPos = new THREE.Vector3(workshopPos.x + 4.0, 2.02, workshopPos.z - 1.6);

  // Obstacle-free stealth path routing Fox AROUND `spyCrateA` (local [-3.25..-1.55] x [-1.85..-0.15]) with zero clipping!
  const crateWaypoints = [
    new THREE.Vector3(workshopPos.x - 4.8, 0.36, workshopPos.z - 2.6),
    new THREE.Vector3(workshopPos.x - 4.6, 0.36, workshopPos.z + 1.05),
    new THREE.Vector3(workshopPos.x - 2.2, 0.36, workshopPos.z + 1.35),
    new THREE.Vector3(workshopPos.x - 0.65, 0.36, workshopPos.z - 0.45),
  ];

  return {
    root,
    workshopPos,
    chimneyTopPos,
    fireplacePos,
    tableSackPos,
    guardBoothPos,
    spyRope,
    chimneyRopeKnot,
    tableSack,
    alarmBeaconMat,
    alarmLight,
    sleepZzzGroup,
    fireGlowMat,
    workshopLight,
    tableSpotLight,
    porchLight,
    sackMat,
    crateWaypoints,
  };
}
