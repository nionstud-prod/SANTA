import * as THREE from 'three';
import type { ProceduralTexturePack } from './textures';

export interface SantaRig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  hatPom: THREE.Mesh;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  angryFaceGroup: THREE.Group;
  shadow: THREE.Mesh;
  flashMaterials: THREE.MeshPhysicalMaterial[];
}

export interface FoxRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  tail: THREE.Group;
  scarfTail: THREE.Mesh;
  giftSack: THREE.Group;
  shadow: THREE.Mesh;
}

export interface BarrierRig {
  root: THREE.Group;
  beaconLeftMat: THREE.MeshStandardMaterial;
  beaconRightMat: THREE.MeshStandardMaterial;
}

/**
 * Authentic molded LEGO minifigure C-claw hand using beveled ExtrudeGeometry
 * (classic curved U-shaped LEGO pincer with flat sides and rounded tips — NOT a ring!).
 */
function createMinifigClawHand(material: THREE.Material, xSign = 1): THREE.Group {
  const g = new THREE.Group();

  // Cylindrical wrist peg connecting cleanly into sleeve cuff
  const wrist = new THREE.Mesh(
    new THREE.CylinderGeometry(0.082, 0.088, 0.16, 12),
    material,
  );
  wrist.position.y = -0.06;
  g.add(wrist);

  // Molded LEGO C-claw profile in XY plane (opening faces downward -Y with a wide LEGO pincer gap!)
  const clawShape = new THREE.Shape();
  const outerR = 0.165;
  const innerR = 0.092;
  const midR = (outerR + innerR) * 0.5;
  const tipR = (outerR - innerR) * 0.5;
  // Open downward around -PI/2 (-1.57 rad): solid arch spans from -0.82 rad around top to PI + 0.82 rad
  const startA = -0.82;
  const endA = Math.PI + 0.82;

  clawShape.absarc(0, 0, outerR, startA, endA, false);
  // Smooth semicircular left prong tip
  clawShape.absarc(
    Math.cos(endA) * midR,
    Math.sin(endA) * midR,
    tipR,
    endA,
    endA + Math.PI,
    false,
  );
  clawShape.absarc(0, 0, innerR, endA, startA, true);
  // Smooth semicircular right prong tip
  clawShape.absarc(
    Math.cos(startA) * midR,
    Math.sin(startA) * midR,
    tipR,
    startA + Math.PI,
    startA + Math.PI * 2,
    false,
  );
  clawShape.closePath();

  const clawGeo = new THREE.ExtrudeGeometry(clawShape, {
    depth: 0.115,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 18,
  });
  clawGeo.translate(0, 0, -0.0575);

  const claw = new THREE.Mesh(clawGeo, material);
  claw.position.set(0, -0.23, 0);
  // Slight natural LEGO minifigure wrist turn so the iconic C-silhouette reads clearly from behind & 3/4 front!
  claw.rotation.y = xSign * -0.32;
  claw.rotation.z = xSign * 0.14;
  claw.castShadow = true;
  g.add(claw);

  return g;
}

/**
 * Creates the Hero Santa "ОХРАНА" Minifigure matching both uploaded reference images:
 * - Red Santa hat tilted slightly left with white fur brim & pom-pom
 * - Yellow minifigure head with black sunglasses & fluffy white beard/moustache
 * - Red suit with black tactical security vest + "ОХРАНА" front & back badges + MOLLE pouches + walkie-talkie
 * - Blocky articulating red minifigure legs with white boot cuffs & rear hollow cavities
 * - Glowing electric-cyan snowflake candy-cane staff with chrome hook
 */
export function createSantaHero(textures: ProceduralTexturePack): SantaRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Materials calibrated for rich candy-red ABS plastic vs matte tactical fabric vs brushed chrome
  const redPlastic = new THREE.MeshPhysicalMaterial({
    color: 0xc91418,
    roughness: 0.24,
    metalness: 0.04,
    clearcoat: 0.65,
    clearcoatRoughness: 0.18,
  });
  const yellowPlastic = new THREE.MeshPhysicalMaterial({
    color: 0xffc812,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });
  const whiteFur = new THREE.MeshStandardMaterial({
    color: 0xf4f7ff,
    roughness: 0.88,
    metalness: 0.0,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0x161a24,
    roughness: 0.62,
    metalness: 0.12,
  });
  const darkRecess = new THREE.MeshStandardMaterial({
    color: 0x6e090c,
    roughness: 0.58,
    metalness: 0.05,
  });
  const patchMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.ohranaPatch,
    roughness: 0.55,
    metalness: 0.04,
  });
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.santaFace,
    roughness: 0.26,
    metalness: 0.02,
    clearcoat: 0.5,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e2430,
    roughness: 0.36,
    metalness: 0.72,
  });

  // Soft contact shadow grounded at y = 0.02
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 1.75),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Hips / Waist block
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.2, 0.48), redPlastic);
  hips.position.y = 0.84;
  hips.castShadow = true;
  body.add(hips);

  // Articulated Minifigure Legs (pivot at hip y = 0.8)
  const makeLeg = (xSign: number): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xSign * 0.245, 0.8, 0);

    // Upper thigh cylinder joint
    const joint = new THREE.Mesh(
      new THREE.CylinderGeometry(0.19, 0.19, 0.4, 14),
      redPlastic,
    );
    joint.rotation.z = Math.PI / 2;
    joint.position.y = -0.06;
    legGroup.add(joint);

    // Main blocky red leg
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.62, 0.44), redPlastic);
    shin.position.set(0, -0.37, 0.0);
    shin.castShadow = true;
    legGroup.add(shin);

    // Iconic minifigure back leg rectangular cavity (visible when running away from camera!)
    const backRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.26, 0.08),
      darkRecess,
    );
    backRecess.position.set(0, -0.35, 0.2);
    legGroup.add(backRecess);

    // White fluffy boot cuff
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.14, 0.46), whiteFur);
    cuff.position.set(0, -0.58, 0.0);
    legGroup.add(cuff);

    // Red boot foot extending forward (-Z is forward!)
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.56), redPlastic);
    foot.position.set(0, -0.72, -0.06);
    foot.castShadow = true;
    legGroup.add(foot);

    return legGroup;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Torso group (pivot at waist y = 0.92)
  const torso = new THREE.Group();
  torso.position.y = 0.92;
  body.add(torso);

  // Trapezoidal minifigure red torso core
  const torsoGeo = new THREE.CylinderGeometry(0.42, 0.52, 0.78, 4, 1);
  torsoGeo.rotateY(Math.PI / 4);
  torsoGeo.scale(1.26, 1, 0.72);
  const torsoCore = new THREE.Mesh(torsoGeo, redPlastic);
  torsoCore.position.y = 0.39;
  torsoCore.castShadow = true;
  torso.add(torsoCore);

  // Black Tactical Security Vest ("ОХРАНА")
  const vestGeo = new THREE.CylinderGeometry(0.46, 0.56, 0.72, 4, 1);
  vestGeo.rotateY(Math.PI / 4);
  vestGeo.scale(1.26, 1, 0.8);
  const vestMesh = new THREE.Mesh(vestGeo, vestMat);
  vestMesh.position.y = 0.38;
  vestMesh.castShadow = true;
  torso.add(vestMesh);

  // Shoulder tactical straps
  for (const sx of [-0.26, 0.26]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.5), vestMat);
    strap.position.set(sx, 0.76, 0);
    torso.add(strap);
  }

  // MOLLE tactical belt & pouches around waist
  const molleBelt = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.16, 0.58), vestMat);
  molleBelt.position.set(0, 0.14, 0);
  torso.add(molleBelt);
  for (const px of [-0.32, -0.1, 0.12]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.12), vestMat);
    pouch.position.set(px, 0.15, -0.31);
    torso.add(pouch);
  }
  // Tactical walkie-talkie radio on right hip/flank (matching reference!)
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), gunmetalMat);
  radio.position.set(0.46, 0.2, 0.14);
  torso.add(radio);
  const antenna = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.02, 0.28, 8),
    gunmetalMat,
  );
  antenna.position.set(0.48, 0.44, 0.14);
  torso.add(antenna);

  // Crisp "ОХРАНА" Patch on BACK (+Z faces camera during gameplay!)
  const backPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.25), patchMat);
  backPatch.position.set(0, 0.48, 0.315);
  torso.add(backPatch);

  // Crisp "ОХРАНА" Patch on FRONT (-Z faces forward / title camera!)
  const frontPatch = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.25), patchMat);
  frontPatch.position.set(0, 0.48, -0.315);
  frontPatch.rotation.y = Math.PI;
  torso.add(frontPatch);

  // Articulated Arms
  const makeArm = (xSign: number): THREE.Group => {
    const armGroup = new THREE.Group();
    armGroup.position.set(xSign * 0.56, 0.66, 0);

    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 12),
      redPlastic,
    );
    armGroup.add(shoulder);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.135, 0.15, 0.52, 14),
      redPlastic,
    );
    sleeve.position.set(xSign * 0.08, -0.24, 0);
    sleeve.rotation.z = xSign * 0.22;
    sleeve.castShadow = true;
    armGroup.add(sleeve);

    const hand = createMinifigClawHand(yellowPlastic, xSign);
    hand.position.set(xSign * 0.14, -0.49, 0);
    hand.rotation.z = xSign * 0.18;
    armGroup.add(hand);

    return armGroup;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Head Group (mounted atop torso)
  const head = new THREE.Group();
  head.position.y = 0.82;
  torso.add(head);

  // Yellow neck stud
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, 0.14, 16),
    yellowPlastic,
  );
  neck.position.y = 0.05;
  head.add(neck);

  // Cylindrical minifigure head: u = 0.5 faces -Z (FORWARD!) when rotation.y === 0!
  // That keeps the back of Santa's head (+Z) clean smooth Lego yellow, and sunglasses on the front (-Z)!
  const headCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.48, 24),
    faceMat,
  );
  headCyl.position.y = 0.32;
  headCyl.rotation.y = 0;
  headCyl.castShadow = true;
  head.add(headCyl);

  // Rounded top bevel of Lego head
  const headCapTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    yellowPlastic,
  );
  headCapTop.position.y = 0.48;
  headCapTop.scale.y = 0.45;
  head.add(headCapTop);

  // Sculpted Fluffy White Santa Beard & Moustache (front -Z)
  const beardMain = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 16, 14),
    whiteFur,
  );
  beardMain.scale.set(1.22, 0.95, 0.72);
  beardMain.position.set(0, 0.12, -0.24);
  head.add(beardMain);
  for (const bx of [-0.14, 0.14]) {
    const stache = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), whiteFur);
    stache.scale.set(1.4, 0.65, 0.75);
    stache.position.set(bx, 0.2, -0.34);
    stache.rotation.z = bx < 0 ? 0.25 : -0.25;
    head.add(stache);
  }

  // Smooth Sculpted Tilted Red Santa Hat (zero segmented steps — continuous tapered loft!)
  const hatGroup = new THREE.Group();
  hatGroup.position.y = 0.52;
  head.add(hatGroup);

  const hatBrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.105, 14, 24),
    whiteFur,
  );
  hatBrim.rotation.x = Math.PI / 2;
  hatBrim.position.y = 0.02;
  hatBrim.castShadow = true;
  hatGroup.add(hatBrim);

  const hatCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.02, 0),
    new THREE.Vector3(-0.02, 0.34, 0.02),
    new THREE.Vector3(-0.22, 0.54, 0.04),
    new THREE.Vector3(-0.46, 0.38, 0.07),
    new THREE.Vector3(-0.56, 0.16, 0.09),
  ]);
  const hatGeo = new THREE.TubeGeometry(hatCurve, 26, 0.32, 18, false);
  // Smoothly taper radius along the tube from plush base (1.0) to narrow tip (0.16)!
  const hPos = hatGeo.attributes.position;
  const ringVerts = 19; // radialSegments + 1
  const tubularSegs = 26;
  const centerPt = new THREE.Vector3();
  const vertPt = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    hatCurve.getPointAt(t, centerPt);
    // Smooth cosine-tapered Santa hat cone silhouette
    const scaleFactor = Math.max(0.14, Math.pow(1 - t, 0.85));
    for (let j = 0; j < ringVerts; j++) {
      const idx = i * ringVerts + j;
      vertPt.fromBufferAttribute(hPos, idx);
      vertPt.sub(centerPt).multiplyScalar(scaleFactor).add(centerPt);
      hPos.setXYZ(idx, vertPt.x, vertPt.y, vertPt.z);
    }
  }
  hatGeo.computeVertexNormals();
  const hatMesh = new THREE.Mesh(hatGeo, redPlastic);
  hatMesh.castShadow = true;
  hatGroup.add(hatMesh);

  const hatPom = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), whiteFur);
  hatPom.position.set(-0.57, 0.13, 0.09);
  hatPom.castShadow = true;
  hatGroup.add(hatPom);

  // Expressive Angry Grimace Overlay (thick furrowed white brows + clenched teeth scowl for close-up & SnorriCam!)
  const angryFaceGroup = new THREE.Group();
  angryFaceGroup.visible = false;
  const angryScowlMat = new THREE.MeshStandardMaterial({
    color: 0x3b0b0e,
    roughness: 0.45,
  });
  const angryTeethMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
  });
  const browGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
  });
  for (const bx of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.085), browGlowMat);
    brow.position.set(bx * 0.135, 0.435, -0.325);
    // V-shaped angry slant inward toward nose bridge!
    brow.rotation.z = bx * 0.38;
    brow.rotation.y = -bx * 0.18;
    angryFaceGroup.add(brow);
  }
  const scowlBack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.06), angryScowlMat);
  scowlBack.position.set(0, 0.155, -0.365);
  angryFaceGroup.add(scowlBack);
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.062, 0.066), angryTeethMat);
  teeth.position.set(0, 0.158, -0.372);
  angryFaceGroup.add(teeth);
  head.add(angryFaceGroup);

  return {
    root,
    body,
    torso,
    head,
    hatPom,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    angryFaceGroup,
    shadow,
    flashMaterials: [redPlastic, yellowPlastic, faceMat],
  };
}

/**
 * Creates the Clever Fox Minifigure Villain matching the reference sheet & screenshot:
 * - Glossy orange fox with pointy black-tipped ears, white cheeks/muzzle
 * - Olive-green explorer vest, brown leather crossbody strap, belt & satchel
 * - Red knitted winter scarf with trailing fluttering end
 * - Big bushy orange tail with white tip
 * - Carrying a bundle of 4 wooden planks bound with criss-cross rope!
 */
export function createFoxVillain(textures: ProceduralTexturePack): FoxRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const orangeFur = new THREE.MeshPhysicalMaterial({
    color: 0xe8610c,
    roughness: 0.3,
    metalness: 0.02,
    clearcoat: 0.48,
    clearcoatRoughness: 0.24,
  });
  const whiteFur = new THREE.MeshStandardMaterial({
    color: 0xfff8ef,
    roughness: 0.76,
    metalness: 0.0,
  });
  const blackBoot = new THREE.MeshPhysicalMaterial({
    color: 0x161820,
    roughness: 0.38,
    metalness: 0.08,
    clearcoat: 0.3,
  });
  const oliveVest = new THREE.MeshStandardMaterial({
    color: 0x4b5c25,
    roughness: 0.7,
    metalness: 0.05,
  });
  const leatherBrown = new THREE.MeshStandardMaterial({
    color: 0x64391a,
    roughness: 0.6,
    metalness: 0.1,
  });
  const scarfRed = new THREE.MeshStandardMaterial({
    color: 0xc91d23,
    roughness: 0.84,
    metalness: 0.0,
  });
  const foxFaceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.foxFace,
    roughness: 0.32,
    clearcoat: 0.4,
  });
  const sackRedMat = new THREE.MeshPhysicalMaterial({
    color: 0xb61420,
    roughness: 0.78,
    metalness: 0.02,
    clearcoat: 0.1,
  });
  const sackDarkFoldMat = new THREE.MeshStandardMaterial({
    color: 0x870d16,
    roughness: 0.86,
    metalness: 0.02,
  });
  const goldCordMat = new THREE.MeshStandardMaterial({
    color: 0xf4c236,
    roughness: 0.42,
    metalness: 0.35,
  });
  const giftGreenMat = new THREE.MeshPhysicalMaterial({
    color: 0x169442,
    roughness: 0.3,
    clearcoat: 0.45,
  });
  const giftBlueMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a6be0,
    roughness: 0.3,
    clearcoat: 0.45,
  });
  const giftGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6b818,
    roughness: 0.28,
    clearcoat: 0.45,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.65, 1.65),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Scale fox slightly compact & nimble relative to Santa
  body.scale.setScalar(0.92);

  // Hips
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.18, 0.44), orangeFur);
  hips.position.y = 0.78;
  body.add(hips);

  // Legs with black winter boots
  const makeLeg = (xSign: number): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(xSign * 0.22, 0.74, 0);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.42, 0.4), orangeFur);
    upper.position.y = -0.22;
    upper.castShadow = true;
    leg.add(upper);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 0.48), blackBoot);
    boot.position.set(0, -0.57, -0.04);
    boot.castShadow = true;
    leg.add(boot);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  body.add(leftLeg, rightLeg);

  // Torso with olive vest, crossbody strap, belt & satchel
  const torso = new THREE.Group();
  torso.position.y = 0.86;
  body.add(torso);

  const vestGeo = new THREE.CylinderGeometry(0.4, 0.48, 0.72, 4, 1);
  vestGeo.rotateY(Math.PI / 4);
  vestGeo.scale(1.2, 1, 0.72);
  const vest = new THREE.Mesh(vestGeo, oliveVest);
  vest.position.y = 0.36;
  vest.castShadow = true;
  torso.add(vest);

  // Belt + brown satchel pouch
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.13, 0.52), leatherBrown);
  belt.position.y = 0.12;
  torso.add(belt);
  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.16), leatherBrown);
  satchel.position.set(-0.42, 0.08, 0.1);
  torso.add(satchel);

  // Crossbody diagonal strap
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.54), leatherBrown);
  strap.position.set(0, 0.38, 0);
  strap.rotation.z = -0.58;
  torso.add(strap);

  // Red Knit Scarf around neck + fluttering tail end behind!
  const scarfRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.27, 0.095, 10, 20),
    scarfRed,
  );
  scarfRing.rotation.x = Math.PI / 2;
  scarfRing.position.y = 0.76;
  torso.add(scarfRing);

  const scarfTail = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.1, 0.58),
    scarfRed,
  );
  scarfTail.position.set(-0.14, 0.74, 0.36);
  scarfTail.rotation.x = 0.18;
  torso.add(scarfTail);

  // Arms with black gloved LEGO claw hands posed over his shoulders gripping the gift sack!
  const makeArm = (xSign: number): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(xSign * 0.48, 0.62, 0);
    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.13, 0.48, 12),
      orangeFur,
    );
    sleeve.position.set(xSign * 0.05, -0.22, 0);
    sleeve.rotation.z = xSign * 0.16;
    arm.add(sleeve);

    const hand = createMinifigClawHand(blackBoot, xSign);
    hand.position.set(xSign * 0.09, -0.45, 0);
    hand.rotation.z = xSign * 0.12;
    hand.rotation.x = 0.22;
    arm.add(hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  // Natural over-the-shoulder sack-holding default pose: both arms angled FORWARD & UP gripping the golden shoulder straps in front!
  leftArm.rotation.set(1.75, 0, 0.36);
  rightArm.rotation.set(1.75, 0, -0.36);
  torso.add(leftArm, rightArm);

  // Bushy Orange & White Fox Tail (big curved teardrop wagger tucked neatly below the gift sack!)
  const tail = new THREE.Group();
  tail.position.set(0, 0.86, 0.28);
  body.add(tail);

  const tailBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 16, 14),
    orangeFur,
  );
  tailBase.scale.set(0.95, 0.85, 1.5);
  tailBase.position.set(0, -0.06, 0.36);
  tailBase.rotation.x = -0.35;
  tailBase.castShadow = true;
  tail.add(tailBase);

  const tailTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.5, 14),
    whiteFur,
  );
  tailTip.position.set(0, 0.0, 0.84);
  tailTip.rotation.x = Math.PI * 0.46;
  tail.add(tailTip);

  // Stolen Festive Holiday Gift Sack slung over the Fox's back, held tightly by both black paws!
  const giftSack = new THREE.Group();
  giftSack.position.set(0, 0.42, 0.48);
  torso.add(giftSack);

  // Plump, bulging crimson sack body stuffed with presents
  const sackMain = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 16), sackRedMat);
  sackMain.scale.set(1.04, 1.15, 0.94);
  sackMain.position.set(0, -0.02, 0.14);
  sackMain.castShadow = true;
  giftSack.add(sackMain);

  // Subtle lumpy gift bulges pressing out from inside the sack
  const bulgeL = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), sackRedMat);
  bulgeL.position.set(-0.27, -0.1, 0.12);
  bulgeL.castShadow = true;
  giftSack.add(bulgeL);

  const bulgeR = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), sackRedMat);
  bulgeR.position.set(0.26, -0.14, 0.16);
  bulgeR.castShadow = true;
  giftSack.add(bulgeR);

  const bottomRoll = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), sackDarkFoldMat);
  bottomRoll.scale.set(1.45, 0.56, 0.92);
  bottomRoll.position.set(0, -0.38, 0.16);
  giftSack.add(bottomRoll);

  // Gathered cinched sack neck & braided golden drawstring cord
  const sackNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.21, 0.34, 0.24, 14),
    sackDarkFoldMat,
  );
  sackNeck.position.set(0, 0.45, 0.04);
  sackNeck.rotation.x = -0.22;
  giftSack.add(sackNeck);

  const cordTie = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 10, 20), goldCordMat);
  cordTie.rotation.x = Math.PI / 2 - 0.22;
  cordTie.position.set(0, 0.52, 0.02);
  giftSack.add(cordTie);

  // Flared open ruffled top of sack above the drawstring
  const sackRuffle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.2, 0.22, 14, 1, true),
    sackRedMat,
  );
  (sackRuffle.material as THREE.MeshPhysicalMaterial).side = THREE.DoubleSide;
  sackRuffle.position.set(0, 0.62, 0.01);
  sackRuffle.rotation.x = -0.22;
  giftSack.add(sackRuffle);

  // Braided golden shoulder-straps looping from the cinched sack neck OVER both shoulders directly into the Fox's forward-held LEGO claw paws!
  for (const sx of [-1, 1]) {
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.16, 0.5, 0.02),
      new THREE.Vector3(sx * 0.32, 0.47, -0.46),
      new THREE.Vector3(sx * 0.35, 0.36, -1.08),
      new THREE.Vector3(sx * 0.34, 0.02, -0.42),
      new THREE.Vector3(sx * 0.26, -0.14, 0.04),
    ]);
    const handleMesh = new THREE.Mesh(
      new THREE.TubeGeometry(handleCurve, 20, 0.042, 8, false),
      goldCordMat,
    );
    handleMesh.castShadow = true;
    giftSack.add(handleMesh);
  }

  // Colorful stolen Christmas gift boxes peeking cleanly out of the open sack top!
  const makeMiniGift = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    ribMat: THREE.Material,
  ): THREE.Group => {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    box.castShadow = true;
    g.add(box);
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, h + 0.02, d * 0.24), ribMat));
    g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, h + 0.02, d + 0.02), ribMat));
    return g;
  };

  const peekGreen = makeMiniGift(0.27, 0.27, 0.25, giftGreenMat, goldCordMat);
  peekGreen.position.set(-0.15, 0.78, 0.06);
  peekGreen.rotation.set(-0.22, 0.32, 0.22);
  giftSack.add(peekGreen);

  const peekBlue = makeMiniGift(0.25, 0.29, 0.25, giftBlueMat, whiteFur);
  peekBlue.position.set(0.15, 0.8, 0.08);
  peekBlue.rotation.set(-0.26, -0.28, -0.18);
  giftSack.add(peekBlue);

  const peekGold = makeMiniGift(0.22, 0.22, 0.22, giftGoldMat, scarfRed);
  peekGold.position.set(0.0, 0.85, 0.02);
  peekGold.rotation.set(-0.12, 0.5, 0.1);
  giftSack.add(peekGold);

  // Fox Head with Pointy Black-Tipped Ears & White Cheek Tufts
  const head = new THREE.Group();
  head.position.y = 0.84;
  torso.add(head);

  // SphereGeometry u=0.5 faces +X by default; rotateY(Math.PI / 2) aligns fox face onto -Z (snout/forward)
  // leaving the back of the fox's head (+Z) smooth clean orange fur!
  const headSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.39, 20, 16),
    foxFaceMat,
  );
  headSphere.scale.set(1.12, 0.96, 1.0);
  headSphere.position.y = 0.32;
  headSphere.rotation.y = Math.PI / 2;
  headSphere.castShadow = true;
  head.add(headSphere);

  // Cute protruding snout + glossy black nose
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), whiteFur);
  snout.scale.set(1.15, 0.78, 1.2);
  snout.position.set(0, 0.24, -0.37);
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), blackBoot);
  nose.position.set(0, 0.28, -0.52);
  head.add(nose);

  // Cheek fluff tufts on sides
  for (const cx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 8), whiteFur);
    cheek.position.set(cx * 0.42, 0.22, -0.06);
    cheek.rotation.z = -cx * 1.25;
    head.add(cheek);
  }

  // Pointy Fox Ears solidly attached by their bases deep into the top of the head sphere!
  for (const ex of [-1, 1]) {
    const earGroup = new THREE.Group();
    // Root embedded cleanly inside headSphere (center y=0.32, radiusY=0.37 -> top ~0.69)
    earGroup.position.set(ex * 0.23, 0.51, 0.01);
    earGroup.rotation.z = -ex * 0.25;
    earGroup.rotation.x = 0.05;

    // Rounded ear-base root blending smoothly into the orange skull contour
    const earBase = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 12, 10),
      orangeFur,
    );
    earBase.scale.set(1.0, 0.72, 0.65);
    earBase.position.y = 0.02;
    earGroup.add(earBase);

    const earOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.175, 0.44, 10),
      orangeFur,
    );
    earOuter.scale.set(1, 1, 0.58);
    earOuter.position.y = 0.2;
    earOuter.castShadow = true;
    earGroup.add(earOuter);

    const earTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.088, 0.19, 10),
      blackBoot,
    );
    earTip.scale.set(1, 1, 0.6);
    earTip.position.y = 0.34;
    earGroup.add(earTip);

    const earInner = new THREE.Mesh(
      new THREE.ConeGeometry(0.095, 0.26, 8),
      whiteFur,
    );
    earInner.scale.set(1, 1, 0.32);
    earInner.position.set(0, 0.17, -0.062);
    earGroup.add(earInner);

    head.add(earGroup);
  }

  return {
    root,
    body,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    tail,
    scarfTail,
    giftSack,
    shadow,
  };
}

/**
 * Red Lego-Style Winter Express Train matching the left-lane train in the screenshot:
 * - Rich crimson locomotive + 2 passenger carriages
 * - Rounded thick snow blankets on every roof
 * - Bright glowing warm-white center cyclops headlight + twin amber lower bumper lamps with soft glow halos
 * - Dark recessed cab windows & charcoal chassis/bogies
 */
export function createWinterTrain(
  textures: ProceduralTexturePack,
  isMoving = false,
): THREE.Group {
  const root = new THREE.Group();

  const redPaint = new THREE.MeshPhysicalMaterial({
    color: isMoving ? 0xd4141e : 0xc6181c,
    roughness: 0.26,
    metalness: 0.08,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
  });
  const darkChassis = new THREE.MeshStandardMaterial({
    color: 0x1d212e,
    roughness: 0.58,
    metalness: 0.35,
  });
  const snowRoofMat = new THREE.MeshStandardMaterial({
    color: 0xeaf2ff,
    roughness: 0.88,
    metalness: 0.0,
  });
  const cabGlassMat = new THREE.MeshStandardMaterial({
    color: 0x131826,
    roughness: 0.14,
    metalness: 0.45,
    emissive: new THREE.Color(0x2e2112),
    emissiveIntensity: 0.35,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0xffe49e,
    emissive: new THREE.Color(0xffb84d),
    emissiveIntensity: 0.72,
    roughness: 0.2,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(isMoving ? 0xfff0a0 : 0xffe69c),
    emissiveIntensity: isMoving ? 1.85 : 1.55,
    roughness: 0.1,
  });
  const lowerLightMat = new THREE.MeshStandardMaterial({
    color: 0xfff2ba,
    emissive: new THREE.Color(0xffb732),
    emissiveIntensity: 1.6,
    roughness: 0.15,
  });
  const warmGlowMat = new THREE.MeshBasicMaterial({
    map: textures.snowParticle,
    color: 0xffd268,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Ground contact shadow strip
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 18.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.52,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  const loco = new THREE.Group();
  loco.position.z = 5.3;
  root.add(loco);

  const locoBase = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.62, 5.8), darkChassis);
  locoBase.position.y = 0.42;
  locoBase.castShadow = true;
  loco.add(locoBase);

  const locoNose = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.55, 2.5), redPaint);
  locoNose.position.set(0, 1.48, 1.55);
  locoNose.castShadow = true;
  loco.add(locoNose);

  const locoCab = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.48, 3.2), redPaint);
  locoCab.position.set(0, 1.95, -1.15);
  locoCab.castShadow = true;
  loco.add(locoCab);

  for (const wx of [-0.54, 0.54]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.72, 0.12), cabGlassMat);
    win.position.set(wx, 2.52, 0.46);
    loco.add(win);
  }
  for (const sx of [-1.23, 1.23]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 1.3), cabGlassMat);
    sw.position.set(sx, 2.52, -1.0);
    loco.add(sw);
  }

  const cabSnow = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.42, 3.32), snowRoofMat);
  cabSnow.position.set(0, 3.34, -1.15);
  loco.add(cabSnow);
  const noseSnow = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.24, 2.3), snowRoofMat);
  noseSnow.position.set(0, 2.34, 1.48);
  loco.add(noseSnow);

  // Iconic Big Round Center Headlight + warm glow bloom halo!
  const hlRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.44, 0.22, 20),
    darkChassis,
  );
  hlRim.rotation.x = Math.PI / 2;
  hlRim.position.set(0, 1.72, 2.84);
  loco.add(hlRim);
  const hlBulb = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.16, 20),
    headlightMat,
  );
  hlBulb.rotation.x = Math.PI / 2;
  hlBulb.position.set(0, 1.72, 2.91);
  loco.add(hlBulb);

  const hlGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), warmGlowMat);
  hlGlow.position.set(0, 1.72, 3.04);
  loco.add(hlGlow);

  // Twin Lower Amber Bumper Headlights
  for (const lx of [-0.76, 0.76]) {
    const lowBulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 0.16, 16),
      lowerLightMat,
    );
    lowBulb.rotation.x = Math.PI / 2;
    lowBulb.position.set(lx, 0.96, 2.86);
    loco.add(lowBulb);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.16, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wz of [-1.8, 0, 1.8]) {
    for (const wx of [-1.26, 1.26]) {
      const wheel = new THREE.Mesh(wheelGeo, darkChassis);
      wheel.position.set(wx, 0.32, wz);
      loco.add(wheel);
    }
  }

  for (const carZ of [-0.6, -6.1]) {
    const car = new THREE.Group();
    car.position.z = carZ;

    const cBase = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.56, 5.1), darkChassis);
    cBase.position.y = 0.4;
    car.add(cBase);

    const cBody = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.32, 4.95), redPaint);
    cBody.position.y = 1.84;
    cBody.castShadow = true;
    car.add(cBody);

    const cSnow = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.38, 5.08), snowRoofMat);
    cSnow.position.y = 3.16;
    car.add(cSnow);

    for (const wz of [-1.3, 0, 1.3]) {
      for (const sx of [-1.2, 1.2]) {
        const pw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.85), warmWindowMat);
        pw.position.set(sx, 2.05, wz);
        car.add(pw);
      }
    }
    root.add(car);
  }

  return root;
}

/**
 * Red-and-White Diagonal Striped Lego Roadblock Barrier with twin glowing amber warning lights
 * (exact match to right lane obstacle in reference screenshot!).
 */
export function createRoadblockBarrier(textures: ProceduralTexturePack): BarrierRig {
  const root = new THREE.Group();

  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x1e222f,
    roughness: 0.48,
    metalness: 0.35,
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.hazardStripe,
    roughness: 0.3,
    clearcoat: 0.45,
  });
  const redCapMat = new THREE.MeshPhysicalMaterial({
    color: 0xc91a1a,
    roughness: 0.28,
    clearcoat: 0.55,
  });
  const beaconLeftMat = new THREE.MeshStandardMaterial({
    color: 0xffb824,
    emissive: new THREE.Color(0xff8c00),
    emissiveIntensity: 1.55,
    roughness: 0.16,
  });
  const beaconRightMat = new THREE.MeshStandardMaterial({
    color: 0xffb824,
    emissive: new THREE.Color(0xff8c00),
    emissiveIntensity: 1.55,
    roughness: 0.16,
  });
  const amberHaloMat = new THREE.MeshBasicMaterial({
    map: textures.snowParticle,
    color: 0xffa61a,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Ground shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.7, 1.5),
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

  for (const lx of [-0.82, 0.82]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.84), darkMetal);
    foot.position.set(lx, 0.11, 0);
    foot.castShadow = true;
    root.add(foot);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.58, 0.38), darkMetal);
    post.position.set(lx, 0.48, 0);
    post.castShadow = true;
    root.add(post);
  }

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.66, 0.36), stripeMat);
  board.position.set(0, 0.96, 0);
  board.castShadow = true;
  root.add(board);

  for (let i = -3; i <= 3; i++) {
    const stud = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.07, 10),
      redCapMat,
    );
    stud.position.set(i * 0.34, 1.32, 0);
    root.add(stud);
  }

  const lampConfigs: Array<[number, THREE.MeshStandardMaterial]> = [
    [-0.78, beaconLeftMat],
    [0.78, beaconRightMat],
  ];
  for (const [bx, bMat] of lampConfigs) {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.22, 0.14, 14),
      darkMetal,
    );
    base.position.set(bx, 1.36, 0);
    root.add(base);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), bMat);
    dome.position.set(bx, 1.56, 0);
    root.add(dome);

    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), amberHaloMat);
    halo.position.set(bx, 1.58, 0.25);
    root.add(halo);
  }

  return { root, beaconLeftMat, beaconRightMat };
}

/**
 * Overhead Winter Railway Crossing Gate — clear "SLIDE UNDER" obstacle!
 */
export function createHighGate(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x222c44,
    roughness: 0.44,
    metalness: 0.55,
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.hazardStripe,
    roughness: 0.3,
    clearcoat: 0.45,
  });
  const icicleMat = new THREE.MeshPhysicalMaterial({
    color: 0xa4ecff,
    emissive: new THREE.Color(0x1688c2),
    emissiveIntensity: 0.42,
    roughness: 0.14,
    clearcoat: 0.85,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xeef5ff,
    roughness: 0.88,
  });

  for (const sx of [-1.32, 1.32]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.6), steelMat);
    foot.position.set(sx, 0.13, 0);
    root.add(foot);

    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.1, 0.28), steelMat);
    pole.position.set(sx, 1.65, 0);
    pole.castShadow = true;
    root.add(pole);
  }

  const beam = new THREE.Mesh(new THREE.BoxGeometry(2.96, 1.25, 0.38), stripeMat);
  beam.position.set(0, 2.25, 0);
  beam.castShadow = true;
  root.add(beam);

  const topSnow = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.26, 0.46), snowMat);
  topSnow.position.set(0, 2.98, 0);
  root.add(topSnow);

  for (let i = -3; i <= 3; i++) {
    const len = 0.26 + (Math.abs(i) % 2) * 0.12;
    const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.08, len, 6), icicleMat);
    icicle.rotation.x = Math.PI;
    icicle.position.set(i * 0.36, 1.56 - len * 0.45, 0);
    root.add(icicle);
  }

  return root;
}

/**
 * Snow-Topped Fallen Pine Log with Concentric Timber Rings (exact match to foreground right of reference!)
 */
export function createLogPile(textures: ProceduralTexturePack): THREE.Group {
  const root = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.pineBark,
    roughness: 0.86,
  });
  const cutEndMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.logCutEnd,
    roughness: 0.78,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf0f6ff,
    roughness: 0.86,
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 1.7),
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

  // Main chunky round pine log lying across the lane (slight natural diagonal angle like reference!)
  const logGeo = new THREE.CylinderGeometry(0.48, 0.52, 2.38, 16);
  logGeo.rotateZ(Math.PI / 2);
  const logMesh = new THREE.Mesh(logGeo, [barkMat, cutEndMat, cutEndMat]);
  logMesh.position.set(0, 0.48, 0);
  logMesh.rotation.y = 0.24;
  logMesh.castShadow = true;
  root.add(logMesh);

  // Sculpted snow blanket resting along the top ridge of the pine log
  for (let i = -2; i <= 2; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), snowMat);
    puff.scale.set(1.35, 0.56, 1.05);
    const lx = i * 0.42;
    puff.position.set(lx * Math.cos(0.24), 0.92 + (i % 2 === 0 ? 0.04 : 0), -lx * Math.sin(0.24));
    root.add(puff);
  }

  // Little snow banks hugging the log base
  for (const sx of [-0.75, 0.65]) {
    const drift = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), snowMat);
    drift.scale.set(1.2, 0.42, 0.95);
    drift.position.set(sx, 0.12, 0.45);
    root.add(drift);
  }

  return root;
}

/**
 * Festive 3D Pickup Mesh:
 * - Standard pickup: Sculpted Emerald Glass Champagne Bottle with Gold Foil Neck, Cork & Festive Label!
 * - Frost Crystal: Glowing Cyan Octahedron + Halo
 * - Heart Life Pickup: Beveled Ruby-Red 3D Heart + Warm Rose Glow Ring
 */
export function createPickupMesh(
  _textures: ProceduralTexturePack,
  isFrostCrystal = false,
  isHeartPickup = false,
): THREE.Group {
  const g = new THREE.Group();

  if (isHeartPickup) {
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, -0.44);
    heartShape.bezierCurveTo(0.08, -0.34, 0.52, -0.04, 0.52, 0.24);
    heartShape.bezierCurveTo(0.52, 0.48, 0.3, 0.58, 0.14, 0.48);
    heartShape.bezierCurveTo(0.05, 0.42, 0.02, 0.35, 0, 0.28);
    heartShape.bezierCurveTo(-0.02, 0.35, -0.05, 0.42, -0.14, 0.48);
    heartShape.bezierCurveTo(-0.3, 0.58, -0.52, 0.48, -0.52, 0.24);
    heartShape.bezierCurveTo(-0.52, -0.04, -0.08, -0.34, 0, -0.44);

    const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.09,
      bevelThickness: 0.09,
    });
    heartGeo.center();

    const rubyMat = new THREE.MeshPhysicalMaterial({
      color: 0xff1e38,
      emissive: new THREE.Color(0xc40822),
      emissiveIntensity: 0.95,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const heartMesh = new THREE.Mesh(heartGeo, rubyMat);
    heartMesh.castShadow = true;
    g.add(heartMesh);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff8ea6,
      transparent: true,
      opacity: 0.85,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 10, 26), haloMat);
    g.add(halo);
    return g;
  }

  if (isFrostCrystal) {
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0x3ef5ff,
      emissive: new THREE.Color(0x00b8ff),
      emissiveIntensity: 1.5,
      roughness: 0.12,
      metalness: 0.15,
      clearcoat: 1.0,
    });
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), crystalMat);
    core.scale.set(0.85, 1.35, 0.85);
    g.add(core);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.055, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0x99f8ff }),
    );
    g.add(halo);
    return g;
  }

  // Festive 3D Champagne Bottle (LatheGeometry emerald glass + gold foil + cork + crimson/gold label!)
  const bottleGroup = new THREE.Group();
  bottleGroup.rotation.z = -0.22; // Celebratory jaunty tilt!

  const profile = [
    new THREE.Vector2(0.0, -0.58),
    new THREE.Vector2(0.24, -0.58),
    new THREE.Vector2(0.26, -0.52),
    new THREE.Vector2(0.26, -0.02),
    new THREE.Vector2(0.22, 0.16),
    new THREE.Vector2(0.11, 0.36),
    new THREE.Vector2(0.095, 0.56),
    new THREE.Vector2(0.115, 0.59),
    new THREE.Vector2(0.085, 0.61),
  ];
  const bottleGeo = new THREE.LatheGeometry(profile, 18);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x106b34,
    emissive: new THREE.Color(0x063819),
    emissiveIntensity: 0.35,
    roughness: 0.14,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const bottleMesh = new THREE.Mesh(bottleGeo, glassMat);
  bottleMesh.castShadow = true;
  bottleGroup.add(bottleMesh);

  // Shimmering Gold Foil Neck Wrap
  const foilMat = new THREE.MeshStandardMaterial({
    color: 0xffcf3d,
    emissive: new THREE.Color(0xb87600),
    emissiveIntensity: 0.55,
    roughness: 0.2,
    metalness: 0.85,
  });
  const foilNeck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.106, 0.165, 0.31, 16),
    foilMat,
  );
  foilNeck.position.y = 0.44;
  bottleGroup.add(foilNeck);

  // Champagne Cork + Golden Wire Cap
  const corkMat = new THREE.MeshStandardMaterial({
    color: 0xd9a86c,
    roughness: 0.78,
    metalness: 0.05,
  });
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.082, 0.16, 14), corkMat);
  cork.position.y = 0.67;
  bottleGroup.add(cork);

  const foilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.116, 0.114, 0.055, 14), foilMat);
  foilCap.position.y = 0.73;
  bottleGroup.add(foilCap);

  // Festive Cream & Crimson Holiday Label Band
  const labelMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d4,
    emissive: new THREE.Color(0xc99c38),
    emissiveIntensity: 0.22,
    roughness: 0.42,
    metalness: 0.12,
  });
  const labelBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.268, 0.268, 0.32, 18, 1, true),
    labelMat,
  );
  labelBand.position.y = -0.22;
  bottleGroup.add(labelBand);

  const goldRibbon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.274, 0.274, 0.055, 18, 1, true),
    foilMat,
  );
  goldRibbon.position.y = -0.07;
  bottleGroup.add(goldRibbon);

  // Subtle celebratory golden sparkle ring so bottles pop crisply against snow!
  const sparkleHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.026, 8, 22),
    new THREE.MeshBasicMaterial({
      color: 0xffe478,
      transparent: true,
      opacity: 0.72,
    }),
  );
  sparkleHalo.rotation.x = Math.PI / 2;
  sparkleHalo.position.y = -0.42;
  g.add(sparkleHalo);

  g.add(bottleGroup);
  return g;
}

/**
 * Chunky 3-Tier Snow-Capped Evergreen Pine Tree (deep emerald pine + crisp snow caps!)
 */
export function createWinterTree(scale = 1, festiveLights = false): THREE.Group {
  const tree = new THREE.Group();

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4d2a16,
    roughness: 0.9,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x105c2c,
    roughness: 0.72,
    metalness: 0.02,
    flatShading: true,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xe6f0ff,
    roughness: 0.85,
    metalness: 0.0,
    flatShading: true,
  });

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 1.35, 8),
    trunkMat,
  );
  trunk.position.y = 0.675;
  trunk.castShadow = true;
  tree.add(trunk);

  const tiers: Array<[number, number, number]> = [
    [1.85, 1.95, 1.85],
    [3.2, 1.5, 1.75],
    [4.45, 1.05, 1.55],
  ];
  const bulbMat = festiveLights
    ? new THREE.MeshStandardMaterial({
        color: 0xfff0a0,
        emissive: new THREE.Color(0xffb830),
        emissiveIntensity: 2.2,
      })
    : null;
  const bulbGeo = festiveLights ? new THREE.SphereGeometry(0.11, 6, 6) : null;

  for (const [ty, radius, height] of tiers) {
    const foliage = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 8),
      pineMat,
    );
    foliage.position.y = ty;
    foliage.castShadow = true;
    tree.add(foliage);

    const snowCap = new THREE.Mesh(
      new THREE.ConeGeometry(radius * 0.78, height * 0.56, 8),
      snowCapMat,
    );
    snowCap.position.y = ty + height * 0.25;
    tree.add(snowCap);

    if (festiveLights && bulbMat && bulbGeo) {
      for (let b = 0; b < 5; b++) {
        const ang = (b / 5) * Math.PI * 2 + ty;
        const r = radius * 0.78;
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(Math.cos(ang) * r, ty - height * 0.26, Math.sin(ang) * r);
        tree.add(bulb);
      }
    }
  }

  tree.scale.setScalar(scale);
  return tree;
}

/**
 * Shimmering Northern Lights (Aurora Borealis) Ribbon Shader Backdrop
 * + Sculpted Alpine Mountain Ridge + Full Moon with Santa Sleigh!
 */
export function createWinterBackdrop(textures: ProceduralTexturePack): {
  group: THREE.Group;
  auroraMaterial: THREE.ShaderMaterial;
  skyDomeMaterial: THREE.MeshBasicMaterial;
  mountainMaterials: Array<{ mat: THREE.MeshBasicMaterial; dayHex: number; nightHex: number }>;
} {
  const group = new THREE.Group();

  const skyDomeMaterial = new THREE.MeshBasicMaterial({
    map: textures.skyDome,
    color: 0xffffff,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(260, 28, 18),
    skyDomeMaterial,
  );
  group.add(skyDome);

  // Shimmering Emerald -> Cyan -> Magenta Aurora Curtain Ribbons
  const auroraMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        vUv = uv;
        vec3 pos = position;
        pos.z += sin(pos.x * 0.04 + uTime * 0.55) * 4.5;
        pos.y += cos(pos.x * 0.032 - uTime * 0.4) * 2.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      void main() {
        float wave1 = sin(vUv.x * 16.0 + uTime * 0.65) * 0.5 + 0.5;
        float wave2 = sin(vUv.x * 31.0 - uTime * 1.05) * 0.5 + 0.5;
        float verticalStreaks = pow(wave1 * 0.6 + wave2 * 0.4, 1.8);
        float curtain = smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.18, vUv.y);
        float edges = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        vec3 emerald = vec3(0.05, 0.98, 0.68);
        vec3 cyan = vec3(0.14, 0.86, 1.0);
        vec3 magenta = vec3(0.72, 0.24, 0.94);
        vec3 col = mix(emerald, cyan, smoothstep(0.22, 0.65, vUv.y));
        col = mix(col, magenta, smoothstep(0.55, 0.96, vUv.y) * 0.85);
        float alpha = curtain * edges * (0.22 + verticalStreaks * 0.62);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });

  const auroraPlane1 = new THREE.Mesh(new THREE.PlaneGeometry(185, 40, 44, 4), auroraMaterial);
  auroraPlane1.position.set(-10, 35, -155);
  group.add(auroraPlane1);

  const auroraPlane2 = new THREE.Mesh(new THREE.PlaneGeometry(155, 30, 32, 4), auroraMaterial);
  auroraPlane2.position.set(14, 43, -168);
  auroraPlane2.rotation.z = -0.05;
  group.add(auroraPlane2);

  // Full Cream Moon with Santa's Sleigh Silhouette cleanly placed in upper-right sky (clear of HUD!)
  const moonMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(31, 31),
    new THREE.MeshBasicMaterial({
      map: textures.moonSleigh,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  moonMesh.position.set(42, 39, -142);
  group.add(moonMesh);

  const mountainMaterials: Array<{ mat: THREE.MeshBasicMaterial; dayHex: number; nightHex: number }> = [];

  // Continuous Layered Jagged Alpine Mountain Range (far more natural than identical cones!)
  const buildRidge = (
    zPos: number,
    baseY: number,
    heights: number[],
    colorHex: number,
    nightHex: number,
  ): THREE.Mesh => {
    const shape = new THREE.Shape();
    const totalW = 300;
    const step = totalW / (heights.length - 1);
    shape.moveTo(-totalW / 2, baseY - 12);
    for (let i = 0; i < heights.length; i++) {
      shape.lineTo(-totalW / 2 + i * step, baseY + heights[i]);
    }
    shape.lineTo(totalW / 2, baseY - 12);
    shape.closePath();

    const geo = new THREE.ShapeGeometry(shape);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      fog: false,
    });
    mountainMaterials.push({ mat, dayHex: colorHex, nightHex });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0, 0, zPos);
    return mesh;
  };

  // Back snowy moonlit peaks
  group.add(
    buildRidge(
      -156,
      2,
      [14, 24, 17, 29, 20, 14, 22, 16, 12, 19, 25, 17, 27, 18],
      0x4d6dc9,
      0x131e3f,
    ),
  );
  // Mid deep twilight blue alpine ridge
  group.add(
    buildRidge(
      -148,
      0,
      [11, 18, 12, 21, 15, 10, 15, 11, 8, 13, 18, 13, 21, 13],
      0x2b49a2,
      0x0b1229,
    ),
  );
  // Subtle snow ridge highlights
  group.add(
    buildRidge(
      -155.5,
      2.6,
      [14, 24, 16, 29, 19, 13, 22, 15, 11, 19, 25, 16, 27, 17],
      0x99b8ff,
      0x2e457d,
    ),
  );

  return { group, auroraMaterial, skyDomeMaterial, mountainMaterials };
}
