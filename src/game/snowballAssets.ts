import * as THREE from 'three';
import {
  SNOWBALL_CEILING_HEIGHT,
  SNOWBALL_FLOOR_EDGE_X,
  SNOWBALL_LANE_WIDTH,
  SNOWBALL_WALL_CENTER_X,
  computeSnowballCrossSectionPose,
  sampleSnowballWallPoint,
} from './snowballRules';
import type { ProceduralTexturePack } from './textures';
import type {
  AttachedSkier,
  LaneIndex,
  SnowballHazardKind,
  SnowballSectionKind,
} from './types';

export interface SnowballHeroRig {
  root: THREE.Group;
  spinGroup: THREE.Group;
  attachedGroup: THREE.Group;
  shadow: THREE.Mesh;
  attachedMap: Map<number, THREE.Group>;
}

export interface SnowballTrailEntry {
  group: THREE.Group;
  dist: number;
  active: boolean;
}

const JACKET_COLORS = [0xe8253a, 0x1ea8e8, 0xf2b705, 0x26c485, 0x9b51e0];

/**
 * Multi-part composite Giant Snowball Hero Rig:
 * - Slightly organic sculpted bumpy snow sphere + packed snow collar bands
 * - Comedic protruding hints of Santa's red hat/pom-pom & Fox's bushy orange tail peeking out!
 * - Rotating `attachedGroup` where skiers & snowboarders stick radially with skis/snowboards poking outward!
 */
export function createSnowballHeroRig(textures: ProceduralTexturePack): SnowballHeroRig {
  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  root.add(spinGroup);

  // Subtle organic displacement on a unit sphere so rolling motion is unmistakably readable!
  const coreGeo = new THREE.IcosahedronGeometry(1.0, 3);
  const posAttr = coreGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const lump =
      1.0 +
      Math.sin(vx * 5.2 + vy * 3.1) * 0.045 +
      Math.cos(vz * 4.8 - vy * 4.1) * 0.038;
    posAttr.setXYZ(i, vx * lump, vy * lump, vz * lump);
  }
  coreGeo.computeVertexNormals();

  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf4f9ff,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.09,
    roughness: 0.78,
    metalness: 0.04,
  });

  const coreMesh = new THREE.Mesh(coreGeo, snowMat);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  spinGroup.add(coreMesh);

  // Packed frosty snow ridges wrapping the sphere so forward rolling spin pops clearly
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0xdcecff,
    roughness: 0.84,
    metalness: 0.02,
  });
  for (let i = 0; i < 10; i++) {
    const patch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.07, 1), ridgeMat);
    const theta = i * 2.39996;
    const phi = 0.55 + ((i * 0.71) % 2.05);
    patch.position.set(
      Math.sin(phi) * Math.cos(theta) * 0.86,
      Math.cos(phi) * 0.86,
      Math.sin(phi) * Math.sin(theta) * 0.86,
    );
    patch.scale.set(1.2, 0.55, 1.1);
    patch.lookAt(0, 0, 0);
    spinGroup.add(patch);
  }

  // Comedic protruding Santa Boot + Red Hat Pom-Pom + Fox Orange Tail Tip peeking out of the rolling snowball!
  const santaRedMat = new THREE.MeshStandardMaterial({ color: 0xdf1e26, roughness: 0.52 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x1a1e2b, roughness: 0.58 });
  const furWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const foxOrangeMat = new THREE.MeshStandardMaterial({ color: 0xf26b16, roughness: 0.65 });

  // Santa boot poking out at +X/+Y
  const santaBoot = new THREE.Group();
  const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.36, 8), bootMat);
  bootShaft.position.y = 0.16;
  santaBoot.add(bootShaft);
  const bootToe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.32), bootMat);
  bootToe.position.set(0, 0.32, 0.08);
  santaBoot.add(bootToe);
  const redCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 8), santaRedMat);
  redCuff.position.y = 0.02;
  santaBoot.add(redCuff);
  santaBoot.position.set(0.84, 0.42, 0.2);
  santaBoot.rotation.set(0.2, 0.3, -1.05);
  spinGroup.add(santaBoot);

  // Fox fluffy orange tail with white tip poking out on opposite side
  const foxTail = new THREE.Group();
  const tailBase = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.56, 8), foxOrangeMat);
  tailBase.position.y = 0.25;
  foxTail.add(tailBase);
  const tailTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.24, 8), furWhiteMat);
  tailTip.position.y = 0.48;
  foxTail.add(tailTip);
  foxTail.position.set(-0.78, -0.35, -0.36);
  foxTail.rotation.set(-0.4, 0.2, 1.95);
  spinGroup.add(foxTail);

  // Santa hat tip peeking out on top-back
  const hatPeek = new THREE.Group();
  const hatCone = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.42, 8), santaRedMat);
  hatCone.position.y = 0.18;
  hatPeek.add(hatCone);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), furWhiteMat);
  pom.position.y = 0.4;
  hatPeek.add(pom);
  hatPeek.position.set(0.18, 0.86, -0.32);
  hatPeek.rotation.set(-0.35, 0, -0.18);
  spinGroup.add(hatPeek);

  const attachedGroup = new THREE.Group();
  spinGroup.add(attachedGroup);

  // Soft contact shadow disc (hidden on walls/ceiling)
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.32, 20),
    new THREE.MeshBasicMaterial({
      color: 0x0a1c42,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  return {
    root,
    spinGroup,
    attachedGroup,
    shadow,
    attachedMap: new Map(),
  };
}

/**
 * Builds a comic skier, snowboarder, grizzly bear, or antlered moose mesh mounted radially
 * onto the snowball surface with skis, paws, or antlers unmistakably protruding outward!
 */
export function createAttachedSkierMesh(attached: AttachedSkier): THREE.Group {
  const g = new THREE.Group();

  if (attached.kind === 'bear') {
    const furMat = new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.88 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: 0xa67449, roughness: 0.82 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1310, roughness: 0.55 });

    // Chunky bear rump/shoulders buried in snow with big head & 4 paws poking straight out!
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), furMat);
    body.scale.set(1.05, 0.95, 1.15);
    body.position.y = 0.08;
    g.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), furMat);
    head.position.set(0, 0.38, 0.14);
    g.add(head);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.18), muzzleMat);
    muzzle.position.set(0, 0.35, 0.33);
    g.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), darkMat);
    nose.position.set(0, 0.38, 0.43);
    g.add(nose);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), furMat);
      ear.position.set(s * 0.18, 0.57, 0.1);
      g.add(ear);

      // Thick fuzzy paws waving outward radially!
      const forePaw = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.42, 8), furMat);
      forePaw.position.set(s * 0.28, 0.34, 0.04);
      forePaw.rotation.z = -s * 0.48;
      g.add(forePaw);

      const hindPaw = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.44, 8), furMat);
      hindPaw.position.set(s * 0.22, 0.28, -0.22);
      hindPaw.rotation.z = -s * 0.28;
      hindPaw.rotation.x = -0.35;
      g.add(hindPaw);
    }
  } else if (attached.kind === 'moose') {
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.86 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x614732, roughness: 0.85 });
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0xe6d4b3, roughness: 0.58 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.65 });

    // Moose neck & elongated snout sticking out with wide branching cream antlers!
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.42, 8), coatMat);
    neck.position.set(0, 0.18, 0.06);
    g.add(neck);

    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.44), coatMat);
    snout.position.set(0, 0.42, 0.22);
    snout.rotation.x = 0.22;
    g.add(snout);

    const beard = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), coatMat);
    beard.position.set(0, 0.26, 0.24);
    beard.rotation.x = Math.PI;
    g.add(beard);

    // Wide unmistakable branching moose antlers protruding far beyond the snow surface!
    for (const s of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.52, 6), antlerMat);
      beam.position.set(s * 0.26, 0.62, 0.05);
      beam.rotation.z = -s * 0.92;
      g.add(beam);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.28), antlerMat);
      palm.position.set(s * 0.48, 0.74, 0.02);
      palm.rotation.z = -s * 0.35;
      g.add(palm);

      for (const tineIdx of [-1, 0, 1]) {
        const tine = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 5), antlerMat);
        tine.position.set(s * (0.44 + Math.abs(tineIdx) * 0.1), 0.86, tineIdx * 0.1);
        tine.rotation.z = -s * 0.2;
        g.add(tine);
      }

      // Long spindly moose legs + hooves sticking out behind head!
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.56, 6), legMat);
      leg.position.set(s * 0.2, 0.34, -0.24);
      leg.rotation.x = -0.35;
      g.add(leg);
      const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.13), hoofMat);
      hoof.position.set(s * 0.2, 0.62, -0.34);
      g.add(hoof);
    }
  } else {
    const jacketColor = JACKET_COLORS[attached.colorIdx % JACKET_COLORS.length];
    const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.48 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1a2644, roughness: 0.65 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xf6f8fc, roughness: 0.32 });
    const goggleMat = new THREE.MeshStandardMaterial({ color: 0xff8f1f, roughness: 0.18, metalness: 0.2 });
    const skiMat = new THREE.MeshStandardMaterial({
      color: attached.kind === 'skier' ? 0xffe23b : 0x1ee6ff,
      roughness: 0.26,
      metalness: 0.15,
    });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.22), jacketMat);
    torso.position.y = 0.04;
    g.add(torso);

    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.32, 0.11), jacketMat);
      arm.position.set(s * 0.23, 0.12, 0.05);
      arm.rotation.z = -s * 0.65;
      g.add(arm);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), helmetMat);
    head.position.set(0, 0.06, 0.18);
    g.add(head);
    const goggle = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), goggleMat);
    goggle.position.set(0, 0.08, 0.29);
    g.add(goggle);

    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.44, 0.13), pantsMat);
      leg.position.set(s * 0.11, 0.38, 0);
      leg.rotation.z = s * 0.14;
      g.add(leg);
    }

    if (attached.kind === 'skier') {
      for (const s of [-1, 1]) {
        const ski = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 1.38), skiMat);
        ski.position.set(s * 0.14, 0.58, 0.02);
        ski.rotation.y = s * 0.24;
        g.add(ski);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.015, 0.85, 5),
          new THREE.MeshStandardMaterial({ color: 0xd9e4f5, metalness: 0.4, roughness: 0.3 }),
        );
        pole.position.set(s * 0.34, 0.44, -0.05);
        pole.rotation.z = -s * 0.45;
        g.add(pole);
      }
    } else {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.055, 1.32), skiMat);
      board.position.set(0, 0.58, 0);
      board.rotation.y = 0.28;
      g.add(board);
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.37, 0.06, 0.26),
        new THREE.MeshStandardMaterial({ color: 0xff2b55, roughness: 0.35 }),
      );
      stripe.position.set(0, 0.585, 0);
      stripe.rotation.y = 0.28;
      g.add(stripe);
    }
  }

  // Mount radially outward on unit sphere
  const dir = new THREE.Vector3(
    Math.sin(attached.phi) * Math.cos(attached.theta),
    Math.cos(attached.phi),
    Math.sin(attached.phi) * Math.sin(attached.theta),
  ).normalize();
  g.position.copy(dir).multiplyScalar(0.92);
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  g.rotateY(attached.spinRoll);

  return g;
}

/**
 * Synchronizes the snowball's mounted skier/snowboarder meshes with `attachedSkiers`
 * (supports both adding newly stuck skiers and removing them cleanly during Time Rewind!).
 */
export function syncAttachedSkiersOnRig(
  rig: SnowballHeroRig,
  attachedSkiers: AttachedSkier[],
): void {
  const activeIds = new Set<number>();
  for (const sk of attachedSkiers) {
    activeIds.add(sk.id);
    if (!rig.attachedMap.has(sk.id)) {
      const mesh = createAttachedSkierMesh(sk);
      rig.attachedGroup.add(mesh);
      rig.attachedMap.set(sk.id, mesh);
    }
  }
  for (const [id, mesh] of rig.attachedMap.entries()) {
    if (!activeIds.has(id)) {
      rig.attachedGroup.remove(mesh);
      rig.attachedMap.delete(id);
    }
  }
}

/**
 * Pressed Snow Groove Trail Pool:
 * Reusable recessed snow imprint + raised snow rim segments stamped directly behind the snowball
 * on floor, curved side walls, OR ceiling!
 */
export function createSnowballTrailPool(count: number): {
  root: THREE.Group;
  entries: SnowballTrailEntry[];
} {
  const root = new THREE.Group();
  const entries: SnowballTrailEntry[] = [];

  const grooveGeo = new THREE.PlaneGeometry(2.05, 3.6);
  const grooveMat = new THREE.MeshStandardMaterial({
    color: 0xa2c4eb,
    roughness: 0.92,
    metalness: 0.02,
    transparent: true,
    opacity: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const rimGeo = new THREE.BoxGeometry(0.24, 0.12, 3.55);
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xf7fbff,
    roughness: 0.85,
  });

  for (let i = 0; i < count; i++) {
    const group = new THREE.Group();
    const groove = new THREE.Mesh(grooveGeo, grooveMat);
    groove.rotation.x = -Math.PI / 2;
    groove.position.y = 0.03;
    group.add(groove);

    for (const s of [-1, 1]) {
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(s * 1.12, 0.06, 0);
      group.add(rim);
    }
    group.visible = false;
    root.add(group);
    entries.push({ group, dist: -999, active: false });
  }

  return { root, entries };
}

/**
 * Generates an extruded/lofted curved cross-section mesh for a Stage 2 mountain slope section:
 * - `floor_with_walls`: seamless deep untouched snow floor (NO lane markings!) smoothly curving up into both side walls!
 * - `cliff_gap`: deep snow deck with unguarded open abyssal holes cut out of `gapLanes` (NO railings!).
 * - `wall_only_left` / `wall_only_right`: bottom track drops cleanly into abyss while the curved side wall continues!
 * - `ceiling_arch`: dramatic overhanging snowy/icy cavern ceiling arch above open mountain abyss!
 */
export function createSnowballSectionGeometryGroup(
  kind: SnowballSectionKind,
  length: number,
  textures: ProceduralTexturePack,
  gapLanes?: LaneIndex[],
  prevKind?: SnowballSectionKind,
  nextKind?: SnowballSectionKind,
): THREE.Group {
  const group = new THREE.Group();

  const deepSnowMat = new THREE.MeshStandardMaterial({
    color: 0xf2f7ff,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.055,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });

  const curvedWallSnowMat = new THREE.MeshStandardMaterial({
    color: 0xd9e8ff,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.07,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const cliffRockMat = new THREE.MeshStandardMaterial({
    color: 0x3b4863,
    roughness: 0.92,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const iceCeilingMat = new THREE.MeshStandardMaterial({
    color: 0xa8e0ff,
    emissive: new THREE.Color(0x1b4e8a),
    emissiveIntensity: 0.25,
    bumpMap: textures.snowBumpMap,
    bumpScale: 0.06,
    roughness: 0.34,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });

  const smoothstep01 = (v: number): number => {
    const c = Math.max(0, Math.min(1, v));
    return c * c * (3 - 2 * c);
  };

  // Loft a Z-varying 2D cross-section profile `profileAt(f)` for f ∈ [0 (entry/startDist) .. 1 (exit/endDist)]
  const buildVariableLoft = (
    profileAt: (f: number) => Array<[number, number]>,
    mat: THREE.Material,
    zSteps: number,
  ): THREE.Mesh => {
    const sample0 = profileAt(0);
    const segs = sample0.length - 1;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let zi = 0; zi <= zSteps; zi++) {
      const f = zi / zSteps;
      const z = length * 0.5 - f * length;
      const prof = zi === 0 ? sample0 : profileAt(f);
      for (let pi = 0; pi <= segs; pi++) {
        const [px, py] = prof[pi];
        positions.push(px, py, z);
        uvs.push((pi / segs) * 2.4, f * (length / 10));
      }
    }

    const row = segs + 1;
    for (let zi = 0; zi < zSteps; zi++) {
      for (let pi = 0; pi < segs; pi++) {
        const a = zi * row + pi;
        const b = a + 1;
        const c = (zi + 1) * row + pi;
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  };

  const buildLoft = (profile: Array<[number, number]>, mat: THREE.Material): THREE.Mesh =>
    buildVariableLoft(() => profile, mat, Math.max(2, Math.ceil(length / 18)));

  // Unified CONCAVE side-wall wing profile using `sampleSnowballWallPoint` (100% flush with floor at ±5.70!)
  const makeConcaveSideWallProfile = (side: -1 | 1): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    const steps = 10;
    const maxTheta = Math.PI * 0.56;
    for (let i = 0; i <= steps; i++) {
      const theta = (i / steps) * maxTheta;
      const wp = sampleSnowballWallPoint(side, theta);
      pts.push([wp.x, wp.y]);
    }
    // Outer alpine forest snow ridge shelf extending gracefully beyond the concave wall rim
    const topWp = sampleSnowballWallPoint(side, maxTheta);
    pts.push([topWp.x + side * 1.9, topWp.y + 0.75]);
    pts.push([topWp.x + side * 22.0, topWp.y + 3.4]);
    return side === -1 ? pts.reverse() : pts;
  };

  if (kind === 'floor_with_walls') {
    const floorProfile: Array<[number, number]> = [
      [-SNOWBALL_FLOOR_EDGE_X, 0],
      [-SNOWBALL_LANE_WIDTH * 0.75, -0.04],
      [0, -0.06],
      [SNOWBALL_LANE_WIDTH * 0.75, -0.04],
      [SNOWBALL_FLOOR_EDGE_X, 0],
    ];
    group.add(buildLoft(floorProfile, deepSnowMat));
    group.add(buildLoft(makeConcaveSideWallProfile(-1), curvedWallSnowMat));
    group.add(buildLoft(makeConcaveSideWallProfile(1), curvedWallSnowMat));
  } else if (kind === 'cliff_gap') {
    const gaps = new Set(gapLanes ?? []);
    const allLanes: LaneIndex[] = [-1, 0, 1];
    for (const lane of allLanes) {
      if (gaps.has(lane)) {
        const lx = lane * SNOWBALL_LANE_WIDTH;
        const leftRim = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 11, length),
          cliffRockMat,
        );
        leftRim.position.set(lx - SNOWBALL_LANE_WIDTH * 0.48, -5.6, 0);
        group.add(leftRim);
        const rightRim = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 11, length),
          cliffRockMat,
        );
        rightRim.position.set(lx + SNOWBALL_LANE_WIDTH * 0.48, -5.6, 0);
        group.add(rightRim);
      } else {
        const cx = lane * SNOWBALL_LANE_WIDTH;
        const deck = new THREE.Mesh(
          new THREE.BoxGeometry(SNOWBALL_LANE_WIDTH + 0.14, 1.4, length),
          deepSnowMat,
        );
        deck.position.set(cx, -0.7, 0);
        deck.receiveShadow = true;
        group.add(deck);
        const cliffUnder = new THREE.Mesh(
          new THREE.BoxGeometry(SNOWBALL_LANE_WIDTH - 0.1, 10, length),
          cliffRockMat,
        );
        cliffUnder.position.set(cx, -6.2, 0);
        group.add(cliffUnder);
      }
    }
    group.add(buildLoft(makeConcaveSideWallProfile(-1), curvedWallSnowMat));
    group.add(buildLoft(makeConcaveSideWallProfile(1), curvedWallSnowMat));
  } else if (kind === 'wall_only_left' || kind === 'wall_only_right') {
    const side: -1 | 1 = kind === 'wall_only_left' ? -1 : 1;
    const fromFloor = prevKind === 'floor_with_walls' || prevKind === 'cliff_gap';
    const toFloor = nextKind === 'floor_with_walls' || nextKind === 'cliff_gap';
    const blendDist = Math.min(26, length * 0.34);

    // Compute smooth concave C-chute profile that seamlessly morphs from the bottom floor into the curved right/left wall
    // (and back to floor or flush into ceiling_arch at the exit!).
    const computeChuteSlice = (f: number, rockShellOffset = 0): Array<[number, number]> => {
      const distFromStart = f * length;
      const distToEnd = (1 - f) * length;

      // floorOpenness = 1 means full bottom floor spans [-5.70..+5.70]; 0 means narrowed down to curved wall lip!
      let floorOpenness = 0;
      if (fromFloor && distFromStart < blendDist) {
        floorOpenness = Math.max(floorOpenness, 1 - smoothstep01(distFromStart / blendDist));
      }
      if (toFloor && distToEnd < blendDist) {
        floorOpenness = Math.max(floorOpenness, 1 - smoothstep01(distToEnd / blendDist));
      }

      // Sweep bottom floor inner edge from opposite side (-side * 5.70) smoothly to curved chute lip (+side * 2.85)!
      const floorStartX =
        (-side * SNOWBALL_FLOOR_EDGE_X) * floorOpenness + (side * 2.85) * (1 - floorOpenness);

      // Upper concave wall sweep rises smoothly from 0.56π (at floor_with_walls) up to full π (flush with ceiling at y=8.40!)
      const thetaMax = Math.PI * (0.56 + 0.44 * (1 - floorOpenness));

      const pts: Array<[number, number]> = [];
      // 3 bottom transition floor segments leading seamlessly into (side * 5.70, 0)
      const floorEndX = side * SNOWBALL_FLOOR_EDGE_X;
      const floorSteps = 3;
      for (let i = 0; i < floorSteps; i++) {
        const u = i / floorSteps;
        const fx = floorStartX + (floorEndX - floorStartX) * u;
        const fy = -0.04 * (1 - u) - rockShellOffset * 0.85;
        pts.push([fx, fy]);
      }

      // 14 concave wall arc points via unified `sampleSnowballWallPoint` (ALWAYS bows OUTWARD so interior is CONCAVE!)
      const arcSteps = 14;
      for (let i = 0; i <= arcSteps; i++) {
        const theta = (i / arcSteps) * thetaMax;
        const wp = sampleSnowballWallPoint(side, theta);
        // Push outer rock shell outward along negative inward normal (-nx, -ny)
        pts.push([wp.x - wp.nx * rockShellOffset, wp.y - wp.ny * rockShellOffset]);
      }

      return side === -1 ? pts.reverse() : pts;
    };

    const zSteps = Math.max(16, Math.ceil(length / 4));
    // Smooth bright snow interior of the concave half-pipe wall!
    group.add(buildVariableLoft((f) => computeChuteSlice(f, 0), curvedWallSnowMat, zSteps));
    // Sculpted dark alpine rock cliff shell backing behind the concave snow wall so it reads solidly in 3D!
    group.add(buildVariableLoft((f) => computeChuteSlice(f, 1.35), cliffRockMat, zSteps));

    // Low rocky chasm floor ridge far below the abyss so the mountain sky stays wide open
    const farCliff = new THREE.Mesh(
      new THREE.BoxGeometry(10, 8, length),
      cliffRockMat,
    );
    farCliff.position.set(-side * 19.5, -12.5, 0);
    group.add(farCliff);
  } else if (kind === 'ceiling_arch') {
    // Concave snowy/icy overhanging ceiling arch flush with wall tops at (±5.70, 8.40) and gently domed to 8.82 at center!
    const archProfile: Array<[number, number]> = [];
    // Left upper concave cheek connecting from theta = 0.68π up to π (±5.70, 8.40)
    for (let i = 0; i <= 4; i++) {
      const theta = Math.PI * (0.68 + (i / 4) * 0.32);
      const wp = sampleSnowballWallPoint(-1, theta);
      archProfile.push([wp.x, wp.y]);
    }
    // Main ceiling vault spanning [-5.70 .. +5.70]
    const steps = 12;
    for (let i = 1; i < steps; i++) {
      const u = (i / steps) * 2 - 1;
      const x = u * SNOWBALL_FLOOR_EDGE_X;
      const y = SNOWBALL_CEILING_HEIGHT + (1 - u * u) * 0.42;
      archProfile.push([x, y]);
    }
    // Right upper concave cheek connecting from π down to 0.68π
    for (let i = 0; i <= 4; i++) {
      const theta = Math.PI * (1.0 - (i / 4) * 0.32);
      const wp = sampleSnowballWallPoint(1, theta);
      archProfile.push([wp.x, wp.y]);
    }
    group.add(buildLoft(archProfile, iceCeilingMat));

    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(SNOWBALL_WALL_CENTER_X * 2.15, 2.2, length),
      deepSnowMat,
    );
    roofCap.position.set(0, SNOWBALL_CEILING_HEIGHT + 1.85, 0);
    group.add(roofCap);

    // Glowing ice ribs hugging the concave ceiling arch!
    const ribMat = new THREE.MeshStandardMaterial({
      color: 0xdbf4ff,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 0.42,
      roughness: 0.25,
    });
    const ribCount = Math.max(2, Math.floor(length / 26));
    for (let r = 0; r < ribCount; r++) {
      const rz = length * 0.5 - ((r + 0.5) / ribCount) * length;
      const rib = new THREE.Mesh(
        new THREE.TorusGeometry(SNOWBALL_FLOOR_EDGE_X * 1.15, 0.2, 6, 16, Math.PI * 0.68),
        ribMat,
      );
      rib.position.set(0, SNOWBALL_CEILING_HEIGHT - 2.6, rz);
      rib.rotation.z = Math.PI * 0.16;
      group.add(rib);
    }
  }

  return group;
}

/**
 * Builds a crystalline 6-branch 3D Snowflake collectible (replaces champagne bottles in Stage 2!).
 */
export function createSnowflakePickupMesh(): THREE.Group {
  const g = new THREE.Group();
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xe6faff,
    emissive: new THREE.Color(0x38d9ff),
    emissiveIntensity: 0.85,
    roughness: 0.15,
    metalness: 0.25,
  });

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
  g.add(core);

  const armGeo = new THREE.BoxGeometry(0.11, 1.38, 0.08);
  const barbGeo = new THREE.BoxGeometry(0.08, 0.34, 0.07);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Mesh(armGeo, crystalMat);
    arm.rotation.z = (i * Math.PI) / 3;
    g.add(arm);

    for (const dir of [-1, 1]) {
      const barb = new THREE.Mesh(barbGeo, crystalMat);
      const ang = (i * Math.PI) / 3;
      barb.position.set(-Math.sin(ang) * dir * 0.42, Math.cos(ang) * dir * 0.42, 0);
      barb.rotation.z = ang + Math.PI / 4;
      g.add(barb);
    }
  }

  return g;
}

/**
 * Builds Stage 2 hazards: snow-laden alpine pine tree, jagged rocky cliff outcrop,
 * ceiling icicle pillar, or darting forest skier/snowboarder.
 */
export function createSnowballHazardMesh(
  kind: SnowballHazardKind,
  textures: ProceduralTexturePack,
  variantIdx = 0,
): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'pine_tree') {
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.48, 2.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c371d, roughness: 0.9 }),
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({ color: 0x165a3c, roughness: 0.82 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xf0f7ff, roughness: 0.84 });
    const tiers = [
      { y: 2.3, r: 1.85, h: 2.4 },
      { y: 3.9, r: 1.45, h: 2.1 },
      { y: 5.3, r: 0.95, h: 1.7 },
    ];
    for (const tier of tiers) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 8), leafMat);
      cone.position.y = tier.y;
      cone.castShadow = true;
      g.add(cone);

      const cap = new THREE.Mesh(
        new THREE.ConeGeometry(tier.r * 0.72, tier.h * 0.46, 8),
        snowCapMat,
      );
      cap.position.y = tier.y + tier.h * 0.3;
      g.add(cap);
    }
  } else if (kind === 'rock_cliff') {
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x4b5a75,
      bumpMap: textures.snowBumpMap,
      bumpScale: 0.08,
      roughness: 0.9,
      metalness: 0.08,
    });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xedf5ff, roughness: 0.86 });

    const mainRock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.55, 0), rockMat);
    mainRock.scale.set(1.15, 1.45, 1.05);
    mainRock.position.y = 1.5;
    mainRock.rotation.set(0.2, variantIdx * 0.9, 0.15);
    mainRock.castShadow = true;
    g.add(mainRock);

    const sideSpire = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.8, 6), rockMat);
    sideSpire.position.set(0.85, 1.35, -0.2);
    sideSpire.rotation.z = -0.22;
    g.add(sideSpire);

    const snowTop = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), snowMat);
    snowTop.scale.set(1.2, 0.42, 1.0);
    snowTop.position.set(-0.05, 3.05, 0.05);
    g.add(snowTop);
  } else if (kind === 'icicle_pillar') {
    // Hanging crystalline stalactite pillar protruding DOWN from the icy ceiling!
    const iceMat = new THREE.MeshStandardMaterial({
      color: 0x7be0ff,
      emissive: new THREE.Color(0x165da8),
      emissiveIntensity: 0.35,
      roughness: 0.22,
      metalness: 0.18,
    });
    const mainSpike = new THREE.Mesh(new THREE.ConeGeometry(0.82, 3.3, 7), iceMat);
    mainSpike.rotation.x = Math.PI; // points straight DOWN into ceiling lane!
    mainSpike.position.y = -1.65;
    g.add(mainSpike);

    const flankSpike = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.1, 6), iceMat);
    flankSpike.rotation.x = Math.PI;
    flankSpike.position.set(0.55, -1.05, 0.2);
    g.add(flankSpike);
  } else if (kind === 'bear') {
    // Lumbering Alpine Grizzly Bear (rich multi-part composite, faces +Z for cross-slope movement!)
    const furMat = new THREE.MeshStandardMaterial({ color: 0x5c361c, roughness: 0.88 });
    const bellyMat = new THREE.MeshStandardMaterial({ color: 0x7a4c2a, roughness: 0.88 });
    const muzzleMat = new THREE.MeshStandardMaterial({ color: 0xb28052, roughness: 0.82 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x17110e, roughness: 0.55 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.92, 1.75), furMat);
    torso.position.set(0, 1.05, 0);
    torso.castShadow = true;
    g.add(torso);

    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.56, 10, 8), bellyMat);
    hump.scale.set(1.0, 0.82, 1.05);
    hump.position.set(0, 1.48, 0.28);
    g.add(hump);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), furMat);
    head.position.set(0, 1.38, 1.08);
    head.castShadow = true;
    g.add(head);

    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.34), muzzleMat);
    muzzle.position.set(0, 1.28, 1.42);
    g.add(muzzle);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), darkMat);
    nose.position.set(0, 1.33, 1.59);
    g.add(nose);

    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), furMat);
    tail.position.set(0, 1.15, -0.92);
    g.add(tail);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), furMat);
      ear.position.set(s * 0.28, 1.72, 1.02);
      g.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), darkMat);
      eye.position.set(s * 0.16, 1.46, 1.42);
      g.add(eye);

      for (const zOff of [-0.55, 0.55]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.72, 8), furMat);
        leg.position.set(s * 0.38, 0.36, zOff);
        leg.castShadow = true;
        g.add(leg);
      }
    }
  } else if (kind === 'moose') {
    // Tall Alpine Moose with wide branching cream-tan antlers!
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.86 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x6b503a, roughness: 0.84 });
    const antlerMat = new THREE.MeshStandardMaterial({ color: 0xebd8b7, roughness: 0.54 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181310, roughness: 0.55 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.92, 1.95), coatMat);
    body.position.set(0, 1.52, -0.05);
    body.castShadow = true;
    g.add(body);

    const shoulderHump = new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 8), coatMat);
    shoulderHump.scale.set(0.9, 1.05, 1.0);
    shoulderHump.position.set(0, 1.95, 0.55);
    g.add(shoulderHump);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.82, 8), coatMat);
    neck.position.set(0, 2.02, 1.02);
    neck.rotation.x = 0.42;
    g.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.78), coatMat);
    head.position.set(0, 2.25, 1.45);
    head.rotation.x = 0.2;
    head.castShadow = true;
    g.add(head);

    const dewlap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 6), coatMat);
    dewlap.position.set(0, 1.92, 1.28);
    dewlap.rotation.x = Math.PI;
    g.add(dewlap);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), coatMat);
      ear.position.set(s * 0.22, 2.48, 1.18);
      ear.rotation.z = -s * 0.45;
      g.add(ear);

      // Wide iconic palmate antlers!
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.72, 6), antlerMat);
      beam.position.set(s * 0.44, 2.66, 1.16);
      beam.rotation.z = -s * 0.95;
      g.add(beam);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.08, 0.42), antlerMat);
      palm.position.set(s * 0.82, 2.86, 1.12);
      palm.rotation.z = -s * 0.32;
      g.add(palm);

      for (const ti of [-1, 0, 1]) {
        const tine = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.34, 5), antlerMat);
        tine.position.set(s * (0.76 + Math.abs(ti) * 0.16), 3.06, 1.12 + ti * 0.14);
        tine.rotation.z = -s * 0.18;
        g.add(tine);
      }

      for (const zOff of [-0.72, 0.65]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 1.16, 6), legMat);
        leg.position.set(s * 0.32, 0.58, zOff);
        leg.castShadow = true;
        g.add(leg);

        const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.2), darkMat);
        hoof.position.set(s * 0.32, 0.06, zOff + 0.04);
        g.add(hoof);
      }
    }
  } else {
    // Live darting skier or snowboarder emerging from the forest!
    const jacketColor = JACKET_COLORS[variantIdx % JACKET_COLORS.length];
    const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.5 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x16223d, roughness: 0.65 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffd7b5, roughness: 0.6 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32 });
    const gearMat = new THREE.MeshStandardMaterial({
      color: kind === 'skier' ? 0xffe033 : 0x22e3ff,
      roughness: 0.28,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.34), jacketMat);
    body.position.y = 1.15;
    body.castShadow = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), headMat);
    head.position.y = 1.72;
    g.add(head);

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      helmetMat,
    );
    helmet.position.y = 1.75;
    g.add(helmet);

    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.2), pantsMat);
      leg.position.set(s * 0.16, 0.42, 0);
      g.add(leg);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.55, 0.15), jacketMat);
      arm.position.set(s * 0.36, 1.12, 0.15);
      arm.rotation.x = -0.5;
      g.add(arm);
    }

    if (kind === 'skier') {
      for (const s of [-1, 1]) {
        const ski = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 1.85), gearMat);
        ski.position.set(s * 0.2, 0.04, 0);
        g.add(ski);
      }
    } else {
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 1.72), gearMat);
      board.position.set(0, 0.05, 0);
      board.rotation.y = 0.25;
      g.add(board);
    }
  }

  return g;
}

/**
 * Helper: positions an object on the curved Stage 2 cross-section at `(slotPos, ceilingBlend)`
 * relative to a slope-local Z coordinate.
 */
export function placeOnSnowballSurface(
  obj: THREE.Object3D,
  slotPos: number,
  ceilingBlend: number,
  surfaceOffset: number,
  z: number,
): void {
  const pose = computeSnowballCrossSectionPose(slotPos, ceilingBlend, surfaceOffset);
  obj.position.set(pose.x, pose.y, z);
}

/**
 * Creates a glistening melt puddle + rising steam puffs & Matrix bullet-time shockwave rings
 * for the Stage 2 victory finale cutscene!
 */
export function createFinaleEffectsRig(): {
  root: THREE.Group;
  meltPuddle: THREE.Mesh;
  matrixRings: THREE.Mesh[];
  steamPuffs: THREE.Mesh[];
} {
  const root = new THREE.Group();

  const meltPuddle = new THREE.Mesh(
    new THREE.CircleGeometry(2.8, 28),
    new THREE.MeshStandardMaterial({
      color: 0x6fd8ff,
      emissive: new THREE.Color(0x1b6ca8),
      emissiveIntensity: 0.35,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.85,
    }),
  );
  meltPuddle.rotation.x = -Math.PI / 2;
  meltPuddle.position.y = 0.04;
  meltPuddle.scale.setScalar(0.01);
  root.add(meltPuddle);

  const matrixRings: THREE.Mesh[] = [];
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x4dff88,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.92, 32), ringMat.clone());
    ring.visible = false;
    root.add(ring);
    matrixRings.push(ring);
  }

  const steamPuffs: THREE.Mesh[] = [];
  const steamMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  for (let i = 0; i < 8; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), steamMat.clone());
    puff.visible = false;
    root.add(puff);
    steamPuffs.push(puff);
  }

  return { root, meltPuddle, matrixRings, steamPuffs };
}
