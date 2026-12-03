import * as THREE from 'three';

export interface ProceduralTexturePack {
  ohranaPatch: THREE.CanvasTexture;
  santaFace: THREE.CanvasTexture;
  foxFace: THREE.CanvasTexture;
  caneGlow: THREE.CanvasTexture;
  coinMap: THREE.CanvasTexture;
  coinBump: THREE.CanvasTexture;
  hazardStripe: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  snowTrackMap: THREE.CanvasTexture;
  snowBumpMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  moonSleigh: THREE.CanvasTexture;
  skyDome: THREE.CanvasTexture;
  snowParticle: THREE.CanvasTexture;
  brickFacade: THREE.CanvasTexture;
  billboardPoster: THREE.CanvasTexture;
  crateWood: THREE.CanvasTexture;
  stoneTunnel: THREE.CanvasTexture;
  candyCane: THREE.CanvasTexture;
  giftVanSide: THREE.CanvasTexture;
  pineBark: THREE.CanvasTexture;
  logCutEnd: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function drawSnowflake(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lineWidth: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Two chevron branches per arm
    for (const frac of [0.46, 0.74]) {
      const y = -radius * frac;
      const bLen = radius * (frac < 0.6 ? 0.28 : 0.22);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(-bLen * 0.75, y - bLen * 0.68);
      ctx.moveTo(0, y);
      ctx.lineTo(bLen * 0.75, y - bLen * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function createProceduralTextures(
  renderer: THREE.WebGLRenderer,
): ProceduralTexturePack {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // 1. "ОХРАНА" Tactical Patch Texture
  const [patchCanvas, pCtx] = makeCanvas(512, 200);
  pCtx.fillStyle = '#14171f';
  pCtx.fillRect(0, 0, 512, 200);
  // Subtle fabric weave
  pCtx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 200; y += 4) {
    for (let x = (y % 8 === 0 ? 0 : 2); x < 512; x += 6) {
      pCtx.fillRect(x, y, 2, 2);
    }
  }
  pCtx.strokeStyle = '#ffffff';
  pCtx.lineWidth = 14;
  pCtx.beginPath();
  pCtx.roundRect(14, 14, 484, 172, 24);
  pCtx.stroke();
  pCtx.fillStyle = '#ffffff';
  pCtx.font = '900 104px Rubik, Arial, sans-serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillText('ОХРАНА', 256, 104);
  const ohranaPatch = finalizeColorTex(patchCanvas, maxAniso);

  // 2. Santa Minifigure Face (Yellow + Cool Black Sunglasses + Reflections)
  const [santaFaceCanvas, sfCtx] = makeCanvas(512, 256);
  sfCtx.fillStyle = '#ffd21a';
  sfCtx.fillRect(0, 0, 512, 256);
  // Subtle Lego cheek warmth
  const cheekGrad = sfCtx.createRadialGradient(256, 140, 20, 256, 140, 140);
  cheekGrad.addColorStop(0, 'rgba(255, 190, 20, 0.2)');
  cheekGrad.addColorStop(1, 'rgba(255, 210, 26, 0)');
  sfCtx.fillStyle = cheekGrad;
  sfCtx.fillRect(0, 0, 512, 256);
  // Eyebrows (white fluffy above shades)
  sfCtx.fillStyle = '#ffffff';
  sfCtx.beginPath();
  sfCtx.roundRect(184, 70, 54, 15, 7);
  sfCtx.roundRect(274, 70, 54, 15, 7);
  sfCtx.fill();
  // Glossy wrap sunglasses centered at u = 0.5 (x = 256)
  sfCtx.fillStyle = '#0d0f14';
  // Left & right lens
  sfCtx.beginPath();
  sfCtx.roundRect(178, 92, 68, 48, [10, 10, 22, 22]);
  sfCtx.roundRect(266, 92, 68, 48, [10, 10, 22, 22]);
  sfCtx.fill();
  // Bridge & arms
  sfCtx.fillRect(242, 98, 28, 12);
  sfCtx.fillRect(148, 96, 36, 10);
  sfCtx.fillRect(328, 96, 36, 10);
  // Crisp white diagonal gloss slashes on lenses
  sfCtx.strokeStyle = 'rgba(255,255,255,0.88)';
  sfCtx.lineWidth = 6;
  sfCtx.lineCap = 'round';
  sfCtx.beginPath();
  sfCtx.moveTo(194, 128);
  sfCtx.lineTo(214, 102);
  sfCtx.moveTo(212, 130);
  sfCtx.lineTo(226, 112);
  sfCtx.moveTo(282, 128);
  sfCtx.lineTo(302, 102);
  sfCtx.moveTo(300, 130);
  sfCtx.lineTo(314, 112);
  sfCtx.stroke();
  const santaFace = finalizeColorTex(santaFaceCanvas, maxAniso);

  // 3. Fox Face Texture (orange upper, white cheek/muzzle mask, cheeky eyes & grin)
  const [foxFaceCanvas, ffCtx] = makeCanvas(512, 256);
  ffCtx.fillStyle = '#f26a12';
  ffCtx.fillRect(0, 0, 512, 256);
  // White lower muzzle & cheeks
  ffCtx.fillStyle = '#fff9f0';
  ffCtx.beginPath();
  ffCtx.moveTo(120, 158);
  ffCtx.quadraticCurveTo(188, 122, 256, 144);
  ffCtx.quadraticCurveTo(324, 122, 392, 158);
  ffCtx.lineTo(392, 256);
  ffCtx.lineTo(120, 256);
  ffCtx.closePath();
  ffCtx.fill();
  // Expressive eyes
  for (const ex of [212, 300]) {
    ffCtx.fillStyle = '#ffffff';
    ffCtx.beginPath();
    ffCtx.ellipse(ex, 112, 18, 22, 0, 0, Math.PI * 2);
    ffCtx.fill();
    ffCtx.fillStyle = '#11131a';
    ffCtx.beginPath();
    ffCtx.ellipse(ex + (ex < 256 ? 3 : -3), 114, 11, 14, 0, 0, Math.PI * 2);
    ffCtx.fill();
    ffCtx.fillStyle = '#ffffff';
    ffCtx.beginPath();
    ffCtx.arc(ex - 4, 106, 4.5, 0, Math.PI * 2);
    ffCtx.fill();
  }
  // Mischievous angled eyebrows
  ffCtx.strokeStyle = '#181414';
  ffCtx.lineWidth = 8;
  ffCtx.lineCap = 'round';
  ffCtx.beginPath();
  ffCtx.moveTo(190, 82);
  ffCtx.lineTo(232, 92);
  ffCtx.moveTo(322, 82);
  ffCtx.lineTo(280, 92);
  ffCtx.stroke();
  // Cheeky grin
  ffCtx.strokeStyle = '#1c1818';
  ffCtx.lineWidth = 5;
  ffCtx.beginPath();
  ffCtx.arc(256, 168, 24, 0.15 * Math.PI, 0.85 * Math.PI);
  ffCtx.stroke();
  const foxFace = finalizeColorTex(foxFaceCanvas, maxAniso);

  // 4. Glowing Cyan Snowflake Cane Shaft Texture
  const [caneCanvas, cCtx] = makeCanvas(256, 512);
  const caneGrad = cCtx.createLinearGradient(0, 0, 256, 0);
  caneGrad.addColorStop(0, '#00b4ff');
  caneGrad.addColorStop(0.5, '#3bf2ff');
  caneGrad.addColorStop(1, '#00b4ff');
  cCtx.fillStyle = caneGrad;
  cCtx.fillRect(0, 0, 256, 512);
  // Repeating bright white snowflakes down the shaft
  for (let row = 0; row < 4; row++) {
    const cy = 64 + row * 128;
    drawSnowflake(cCtx, 64, cy, 38, 6, '#ffffff');
    drawSnowflake(cCtx, 192, cy, 38, 6, '#ffffff');
  }
  const caneGlow = finalizeColorTex(caneCanvas, maxAniso);

  // 5. Golden Snowflake Coin (Color + Bump)
  const [coinCanvas, coCtx] = makeCanvas(256, 256);
  const cg = coCtx.createRadialGradient(110, 100, 16, 128, 128, 126);
  cg.addColorStop(0, '#fff394');
  cg.addColorStop(0.45, '#ffcb21');
  cg.addColorStop(0.85, '#e8960c');
  cg.addColorStop(1, '#c97605');
  coCtx.fillStyle = cg;
  coCtx.fillRect(0, 0, 256, 256);
  // Embossed rim
  coCtx.strokeStyle = '#ffe97a';
  coCtx.lineWidth = 14;
  coCtx.beginPath();
  coCtx.arc(128, 128, 108, 0, Math.PI * 2);
  coCtx.stroke();
  coCtx.strokeStyle = '#c47206';
  coCtx.lineWidth = 4;
  coCtx.beginPath();
  coCtx.arc(128, 128, 96, 0, Math.PI * 2);
  coCtx.stroke();
  drawSnowflake(coCtx, 128, 128, 70, 10, '#fff7ba');
  const coinMap = finalizeColorTex(coinCanvas, maxAniso);

  const [coinBumpCanvas, cbCtx] = makeCanvas(256, 256);
  cbCtx.fillStyle = '#707070';
  cbCtx.fillRect(0, 0, 256, 256);
  cbCtx.strokeStyle = '#ffffff';
  cbCtx.lineWidth = 14;
  cbCtx.beginPath();
  cbCtx.arc(128, 128, 108, 0, Math.PI * 2);
  cbCtx.stroke();
  drawSnowflake(cbCtx, 128, 128, 70, 10, '#ffffff');
  const coinBump = finalizeDataTex(coinBumpCanvas, maxAniso);

  // 6. Red/White Diagonal Hazard Stripe Texture (Roadblocks & High Gates)
  const [hazardCanvas, hCtx] = makeCanvas(512, 256);
  hCtx.fillStyle = '#f5f8ff';
  hCtx.fillRect(0, 0, 512, 256);
  hCtx.fillStyle = '#e02121';
  const stripeW = 64;
  for (let x = -256; x < 768; x += stripeW * 2) {
    hCtx.beginPath();
    hCtx.moveTo(x, 256);
    hCtx.lineTo(x + stripeW, 256);
    hCtx.lineTo(x + stripeW + 140, 0);
    hCtx.lineTo(x + 140, 0);
    hCtx.closePath();
    hCtx.fill();
  }
  // Subtle glossy border & bevel shading
  hCtx.strokeStyle = 'rgba(0,0,0,0.16)';
  hCtx.lineWidth = 10;
  hCtx.strokeRect(5, 5, 502, 246);
  const hazardStripe = finalizeColorTex(hazardCanvas, maxAniso);

  // 7. Wood Plank Texture (Fox's stolen planks & log piles)
  const [woodCanvas, wCtx] = makeCanvas(256, 256);
  wCtx.fillStyle = '#c8772b';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(92,46,12,0.22)' : 'rgba(255,204,132,0.18)';
    const y = (i / 42) * 256;
    wCtx.fillRect(0, y, 256, 3 + (i % 4));
  }
  wCtx.strokeStyle = 'rgba(72,34,10,0.35)';
  wCtx.lineWidth = 4;
  wCtx.strokeRect(2, 2, 252, 252);
  const woodPlank = finalizeColorTex(woodCanvas, maxAniso);

  // 8. Snowy Icy Track Surface + Micro-sparkle Bump (Rich night-time arctic periwinkle matching reference!)
  const [snowCanvas, sCtx] = makeCanvas(512, 512);
  const sg = sCtx.createLinearGradient(0, 0, 512, 0);
  sg.addColorStop(0, '#5a73db');
  sg.addColorStop(0.5, '#7691f2');
  sg.addColorStop(1, '#5a73db');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 512, 512);
  // Subtle snow drifts & crystalline ice shimmer
  for (let i = 0; i < 320; i++) {
    const x = (i * 97) % 512;
    const y = (i * 173) % 512;
    const r = 2 + (i % 5);
    sCtx.fillStyle =
      i % 3 === 0 ? 'rgba(220,235,255,0.18)' : 'rgba(54,78,175,0.18)';
    sCtx.beginPath();
    sCtx.arc(x, y, r, 0, Math.PI * 2);
    sCtx.fill();
  }
  // Faint icy track grooves
  sCtx.fillStyle = 'rgba(215,232,255,0.22)';
  sCtx.fillRect(42, 0, 14, 512);
  sCtx.fillRect(456, 0, 14, 512);
  const snowTrackMap = finalizeColorTex(snowCanvas, maxAniso, 3, 24);

  const [snowBumpCanvas, sbCtx] = makeCanvas(256, 256);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 600; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    const shade = 105 + ((i * 29) % 50);
    sbCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    sbCtx.fillRect(x, y, 4, 4);
  }
  const snowBumpMap = finalizeDataTex(snowBumpCanvas, maxAniso, 4, 24);

  // 9. Soft Contact Shadow Disc
  const [shadowCanvas, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(14, 26, 78, 0.72)');
  shGrad.addColorStop(0.55, 'rgba(20, 38, 108, 0.32)');
  shGrad.addColorStop(1, 'rgba(20, 38, 108, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeColorTex(shadowCanvas, 1);

  // 10. Full Moon with Santa Sleigh + Reindeer Silhouette (exact reference match!)
  const [moonCanvas, mCtx] = makeCanvas(512, 512);
  mCtx.clearRect(0, 0, 512, 512);
  // Soft warm outer glow halo
  const halo = mCtx.createRadialGradient(256, 256, 130, 256, 256, 252);
  halo.addColorStop(0, 'rgba(255, 242, 198, 0.85)');
  halo.addColorStop(0.55, 'rgba(255, 232, 168, 0.35)');
  halo.addColorStop(1, 'rgba(255, 224, 150, 0)');
  mCtx.fillStyle = halo;
  mCtx.fillRect(0, 0, 512, 512);
  // Bright cream moon disc
  const disc = mCtx.createRadialGradient(225, 225, 20, 256, 256, 162);
  disc.addColorStop(0, '#fffdf2');
  disc.addColorStop(0.75, '#ffefc0');
  disc.addColorStop(1, '#ffe09e');
  mCtx.fillStyle = disc;
  mCtx.beginPath();
  mCtx.arc(256, 256, 162, 0, Math.PI * 2);
  mCtx.fill();
  // Subtle lunar craters
  mCtx.fillStyle = 'rgba(218, 186, 120, 0.18)';
  mCtx.beginPath();
  mCtx.arc(195, 205, 28, 0, Math.PI * 2);
  mCtx.arc(312, 308, 34, 0, Math.PI * 2);
  mCtx.arc(278, 175, 18, 0, Math.PI * 2);
  mCtx.fill();
  // Crisp dark navy silhouette of Santa's sleigh + 2 leaping reindeer flying up-right!
  mCtx.save();
  mCtx.translate(256, 260);
  mCtx.rotate(-0.22);
  mCtx.fillStyle = '#14337b';
  mCtx.strokeStyle = '#14337b';
  // Sleigh body
  mCtx.beginPath();
  mCtx.moveTo(-105, 10);
  mCtx.quadraticCurveTo(-112, -16, -90, -18);
  mCtx.lineTo(-76, -4);
  mCtx.lineTo(-50, -4);
  mCtx.quadraticCurveTo(-40, -14, -36, 4);
  mCtx.lineTo(-42, 18);
  mCtx.lineTo(-100, 18);
  mCtx.closePath();
  mCtx.fill();
  // Sleigh runner rail
  mCtx.lineWidth = 4;
  mCtx.beginPath();
  mCtx.moveTo(-108, 25);
  mCtx.lineTo(-34, 25);
  mCtx.quadraticCurveTo(-22, 24, -20, 13);
  mCtx.stroke();
  // Santa & gift sack silhouette
  mCtx.beginPath();
  mCtx.arc(-84, -14, 12, 0, Math.PI * 2);
  mCtx.arc(-62, -15, 8, 0, Math.PI * 2);
  mCtx.fill();
  // Reins line
  mCtx.lineWidth = 2.5;
  mCtx.beginPath();
  mCtx.moveTo(-36, 6);
  mCtx.lineTo(86, -6);
  mCtx.stroke();
  // Two leaping reindeer silhouettes
  for (const rx of [16, 76]) {
    mCtx.save();
    mCtx.translate(rx, -4);
    // Body
    mCtx.beginPath();
    mCtx.ellipse(0, 0, 18, 8, -0.15, 0, Math.PI * 2);
    mCtx.fill();
    // Neck + head
    mCtx.beginPath();
    mCtx.moveTo(10, -4);
    mCtx.lineTo(20, -16);
    mCtx.lineTo(28, -14);
    mCtx.lineTo(26, -8);
    mCtx.lineTo(14, 2);
    mCtx.closePath();
    mCtx.fill();
    // Legs leaping
    mCtx.lineWidth = 4;
    mCtx.beginPath();
    mCtx.moveTo(-12, 4);
    mCtx.lineTo(-22, 16);
    mCtx.moveTo(12, 4);
    mCtx.lineTo(24, 14);
    mCtx.stroke();
    // Antlers
    mCtx.lineWidth = 2.2;
    mCtx.beginPath();
    mCtx.moveTo(18, -15);
    mCtx.lineTo(14, -27);
    mCtx.moveTo(16, -21);
    mCtx.lineTo(23, -25);
    mCtx.stroke();
    mCtx.restore();
  }
  mCtx.restore();
  const moonSleigh = finalizeColorTex(moonCanvas, 2);

  // 11. Starry Deep Cobalt Night Sky + Aurora Borealis Backdrop Dome
  const [skyCanvas, skCtx] = makeCanvas(1024, 512);
  const skyGrad = skCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, '#071b5c');
  skyGrad.addColorStop(0.32, '#133aa0');
  skyGrad.addColorStop(0.56, '#2b61d8');
  skyGrad.addColorStop(0.72, '#6992f5');
  skyGrad.addColorStop(1, '#92b0ff');
  skCtx.fillStyle = skyGrad;
  skCtx.fillRect(0, 0, 1024, 512);

  // Soft twinkling stars in upper sky
  for (let i = 0; i < 220; i++) {
    const sx = (i * 197 + 31) % 1024;
    const sy = ((i * 89) % 260) + 10;
    const r = i % 9 === 0 ? 2.2 : 1.1 + (i % 3) * 0.4;
    skCtx.fillStyle = `rgba(230, 245, 255, ${0.45 + (i % 5) * 0.11})`;
    skCtx.beginPath();
    skCtx.arc(sx, sy, r, 0, Math.PI * 2);
    skCtx.fill();
  }
  const skyDome = finalizeColorTex(skyCanvas, 2);

  // 12. Fluffy Soft Snow Puff Texture
  const [puffCanvas, pfCtx] = makeCanvas(64, 64);
  const pfGrad = pfCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  pfGrad.addColorStop(0, 'rgba(255,255,255,1)');
  pfGrad.addColorStop(0.65, 'rgba(235,244,255,0.8)');
  pfGrad.addColorStop(1, 'rgba(220,235,255,0)');
  pfCtx.fillStyle = pfGrad;
  pfCtx.fillRect(0, 0, 64, 64);
  const snowParticle = finalizeColorTex(puffCanvas, 1);

  // 13. Multi-Story Brick Apartment Facade (warm terracotta bricks + mortar + cozy glowing windows!)
  const [brickCanvas, brCtx] = makeCanvas(512, 512);
  brCtx.fillStyle = '#4e3932'; // Mortar base
  brCtx.fillRect(0, 0, 512, 512);
  const brickRows = 32;
  const brickCols = 12;
  const bH = 512 / brickRows;
  const bW = 512 / brickCols;
  for (let r = 0; r < brickRows; r++) {
    const offset = (r % 2) * (bW * 0.5);
    for (let c = -1; c <= brickCols; c++) {
      const shade = ((r * 17 + c * 31) & 15) - 8;
      const red = Math.min(255, Math.max(0, 148 + shade * 2));
      const grn = Math.min(255, Math.max(0, 58 + shade));
      const blu = Math.min(255, Math.max(0, 44 + shade));
      brCtx.fillStyle = `rgb(${red},${grn},${blu})`;
      brCtx.fillRect(c * bW + offset + 2, r * bH + 2, bW - 3, bH - 3);
    }
  }
  // Warm illuminated apartment windows with dark mullions & snow-dusted stone sills (4 stories x 4 cols)
  for (let floor = 0; floor < 4; floor++) {
    const wy = 32 + floor * 116;
    for (let col = 0; col < 4; col++) {
      const wx = 26 + col * 120;
      const lit = (floor + col * 2) % 3 !== 0;
      // Dark window frame
      brCtx.fillStyle = '#1b1d28';
      brCtx.fillRect(wx - 4, wy - 4, 72, 76);
      // Warm golden lit window or deep twilight glass
      if (lit) {
        const wg = brCtx.createLinearGradient(wx, wy, wx, wy + 68);
        wg.addColorStop(0, '#fff2b0');
        wg.addColorStop(0.55, '#ffbe47');
        wg.addColorStop(1, '#d97b1e');
        brCtx.fillStyle = wg;
      } else {
        brCtx.fillStyle = '#20325c';
      }
      brCtx.fillRect(wx, wy, 64, 68);
      // Crossbar mullions
      brCtx.fillStyle = '#221c1e';
      brCtx.fillRect(wx + 29, wy, 5, 68);
      brCtx.fillRect(wx, wy + 31, 64, 5);
      // Snowy windowsill
      brCtx.fillStyle = '#e8f2ff';
      brCtx.fillRect(wx - 7, wy + 68, 78, 10);
    }
  }
  const brickFacade = finalizeColorTex(brickCanvas, maxAniso, 1, 1);

  // 14. Glowing Winter Parkour Billboard Poster (bold festive graphic + cyan directional arrows!)
  const [bbCanvas, bbCtx] = makeCanvas(1024, 384);
  const bbGrad = bbCtx.createLinearGradient(0, 0, 1024, 384);
  bbGrad.addColorStop(0, '#0a2678');
  bbGrad.addColorStop(0.5, '#1954cc');
  bbGrad.addColorStop(1, '#0b2f8c');
  bbCtx.fillStyle = bbGrad;
  bbCtx.fillRect(0, 0, 1024, 384);
  // Subtle diagonal festive speed stripes
  bbCtx.fillStyle = 'rgba(72, 232, 255, 0.14)';
  for (let x = -200; x < 1200; x += 110) {
    bbCtx.beginPath();
    bbCtx.moveTo(x, 384);
    bbCtx.lineTo(x + 48, 384);
    bbCtx.lineTo(x + 170, 0);
    bbCtx.lineTo(x + 122, 0);
    bbCtx.closePath();
    bbCtx.fill();
  }
  // Glowing neon cyan outer border frame
  bbCtx.strokeStyle = '#47f5ff';
  bbCtx.lineWidth = 14;
  bbCtx.strokeRect(14, 14, 996, 356);
  // Giant glowing directional chevrons + snowflake emblems!
  drawSnowflake(bbCtx, 130, 192, 86, 10, '#72f6ff');
  drawSnowflake(bbCtx, 894, 192, 86, 10, '#ffd84d');
  // Bright bold billboard banner copy
  bbCtx.fillStyle = '#ffe152';
  bbCtx.font = '900 72px Rubik, Arial, sans-serif';
  bbCtx.textAlign = 'center';
  bbCtx.textBaseline = 'middle';
  bbCtx.fillText('ЗИМНИЙ ПАРКУР!', 512, 146);
  bbCtx.fillStyle = '#ffffff';
  bbCtx.font = '900 44px Rubik, Arial, sans-serif';
  bbCtx.fillText('>>> БЕГИ ПО СТЕНЕ >>>', 512, 246);
  const billboardPoster = finalizeColorTex(bbCanvas, maxAniso);

  // 15. Wooden X-Braced Shipping Crate Texture (matches foreground left crates in reference!)
  const [crateCanvas, crCtx] = makeCanvas(256, 256);
  crCtx.fillStyle = '#a86022';
  crCtx.fillRect(0, 0, 256, 256);
  // Horizontal planks
  for (let i = 0; i < 5; i++) {
    const py = i * 51;
    crCtx.fillStyle = i % 2 === 0 ? '#bd712b' : '#a85e20';
    crCtx.fillRect(0, py + 2, 256, 47);
    crCtx.fillStyle = '#5c2d0c';
    crCtx.fillRect(0, py, 256, 3);
  }
  // Diagonal X-brace timbers
  crCtx.strokeStyle = '#cf8236';
  crCtx.lineWidth = 28;
  crCtx.beginPath();
  crCtx.moveTo(22, 22);
  crCtx.lineTo(234, 234);
  crCtx.moveTo(234, 22);
  crCtx.lineTo(22, 234);
  crCtx.stroke();
  crCtx.strokeStyle = '#69340e';
  crCtx.lineWidth = 4;
  crCtx.beginPath();
  crCtx.moveTo(22, 22);
  crCtx.lineTo(234, 234);
  crCtx.moveTo(234, 22);
  crCtx.lineTo(22, 234);
  crCtx.stroke();
  // Outer thick wood frame + nails
  crCtx.strokeStyle = '#d6893b';
  crCtx.lineWidth = 34;
  crCtx.strokeRect(17, 17, 222, 222);
  crCtx.strokeStyle = '#5e2e0b';
  crCtx.lineWidth = 5;
  crCtx.strokeRect(2, 2, 252, 252);
  crCtx.strokeRect(34, 34, 188, 188);
  const crateWood = finalizeColorTex(crateCanvas, maxAniso);

  // 16. Cobblestone Arch Masonry Texture (for festive stone railway tunnel!)
  const [stoneCanvas, stCtx] = makeCanvas(512, 512);
  stCtx.fillStyle = '#384152';
  stCtx.fillRect(0, 0, 512, 512);
  const stRows = 12;
  const stCols = 8;
  const sH = 512 / stRows;
  const sW = 512 / stCols;
  for (let r = 0; r < stRows; r++) {
    const off = (r % 2) * (sW * 0.5);
    for (let c = -1; c <= stCols; c++) {
      const v = 98 + ((r * 23 + c * 41) % 36);
      stCtx.fillStyle = `rgb(${v},${v + 6},${v + 16})`;
      stCtx.beginPath();
      stCtx.roundRect(c * sW + off + 3, r * sH + 3, sW - 6, sH - 6, 7);
      stCtx.fill();
    }
  }
  const stoneTunnel = finalizeColorTex(stoneCanvas, maxAniso, 2, 2);

  // 17. Giant Candy Cane Diagonal Red-and-White Stripes
  const [candyCanvas, caCtx] = makeCanvas(256, 256);
  caCtx.fillStyle = '#ffffff';
  caCtx.fillRect(0, 0, 256, 256);
  caCtx.fillStyle = '#e01920';
  for (let y = -256; y < 512; y += 64) {
    caCtx.beginPath();
    caCtx.moveTo(0, y);
    caCtx.lineTo(256, y + 128);
    caCtx.lineTo(256, y + 160);
    caCtx.lineTo(0, y + 32);
    caCtx.closePath();
    caCtx.fill();
  }
  const candyCane = finalizeColorTex(candyCanvas, maxAniso, 1, 3);

  // 18. White Gift Delivery Van Side Panel with Red Gift Box Decal (matches reference!)
  const [vanCanvas, vnCtx] = makeCanvas(512, 256);
  vnCtx.fillStyle = '#edf3ff';
  vnCtx.fillRect(0, 0, 512, 256);
  // Blue lower trim band
  vnCtx.fillStyle = '#1854c4';
  vnCtx.fillRect(0, 206, 512, 50);
  // Crisp red wrapped gift box icon centered on van panel
  vnCtx.fillStyle = '#dc1e26';
  vnCtx.fillRect(190, 62, 132, 120);
  vnCtx.fillStyle = '#ffd538';
  vnCtx.fillRect(246, 62, 20, 120);
  vnCtx.fillRect(190, 108, 132, 20);
  // Golden bow loops on top
  vnCtx.strokeStyle = '#ffd538';
  vnCtx.lineWidth = 12;
  vnCtx.beginPath();
  vnCtx.ellipse(234, 48, 22, 14, -0.35, 0, Math.PI * 2);
  vnCtx.ellipse(278, 48, 22, 14, 0.35, 0, Math.PI * 2);
  vnCtx.stroke();
  const giftVanSide = finalizeColorTex(vanCanvas, maxAniso);

  // 19. Pine Bark + Concentric Timber Cut Rings (matches foreground right snowy pine log!)
  const [barkCanvas, bkCtx] = makeCanvas(256, 256);
  bkCtx.fillStyle = '#6e3d1c';
  bkCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 64; i++) {
    bkCtx.fillStyle = i % 2 === 0 ? 'rgba(42,20,8,0.42)' : 'rgba(156,98,48,0.28)';
    bkCtx.fillRect((i * 19) % 256, 0, 5 + (i % 6), 256);
  }
  const pineBark = finalizeColorTex(barkCanvas, maxAniso, 2, 1);

  const [ringCanvas, rgCtx] = makeCanvas(256, 256);
  rgCtx.fillStyle = '#5c3114';
  rgCtx.fillRect(0, 0, 256, 256);
  const rg = rgCtx.createRadialGradient(128, 128, 8, 128, 128, 118);
  rg.addColorStop(0, '#e3b26f');
  rg.addColorStop(0.84, '#c78c46');
  rg.addColorStop(0.92, '#693918');
  rg.addColorStop(1, '#4f280e');
  rgCtx.fillStyle = rg;
  rgCtx.beginPath();
  rgCtx.arc(128, 128, 122, 0, Math.PI * 2);
  rgCtx.fill();
  rgCtx.strokeStyle = 'rgba(110, 62, 24, 0.52)';
  rgCtx.lineWidth = 4;
  for (let rad = 20; rad <= 104; rad += 18) {
    rgCtx.beginPath();
    rgCtx.arc(128, 128, rad, 0, Math.PI * 2);
    rgCtx.stroke();
  }
  const logCutEnd = finalizeColorTex(ringCanvas, maxAniso);

  const allTextures = [
    ohranaPatch,
    santaFace,
    foxFace,
    caneGlow,
    coinMap,
    coinBump,
    hazardStripe,
    woodPlank,
    snowTrackMap,
    snowBumpMap,
    contactShadow,
    moonSleigh,
    skyDome,
    snowParticle,
    brickFacade,
    billboardPoster,
    crateWood,
    stoneTunnel,
    candyCane,
    giftVanSide,
    pineBark,
    logCutEnd,
  ];

  return {
    ohranaPatch,
    santaFace,
    foxFace,
    caneGlow,
    coinMap,
    coinBump,
    hazardStripe,
    woodPlank,
    snowTrackMap,
    snowBumpMap,
    contactShadow,
    moonSleigh,
    skyDome,
    snowParticle,
    brickFacade,
    billboardPoster,
    crateWood,
    stoneTunnel,
    candyCane,
    giftVanSide,
    pineBark,
    logCutEnd,
    dispose: () => {
      allTextures.forEach((t) => t.dispose());
    },
  };
}
