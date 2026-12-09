import * as THREE from 'three';

export interface HouseTextures {
  // Architectural Tile Maps (x512 PBR Packs)
  woodFloorMap: THREE.CanvasTexture;
  woodFloorBump: THREE.CanvasTexture;
  woodFloorHeight: THREE.CanvasTexture;
  woodFloorNormal: THREE.CanvasTexture;
  woodFloorRough: THREE.CanvasTexture;
  parquetFloorMap: THREE.CanvasTexture;
  parquetFloorBump: THREE.CanvasTexture;
  parquetFloorHeight: THREE.CanvasTexture;
  parquetFloorNormal: THREE.CanvasTexture;
  parquetFloorRough: THREE.CanvasTexture;
  atticPlankMap: THREE.CanvasTexture;
  atticPlankBump: THREE.CanvasTexture;
  atticPlankHeight: THREE.CanvasTexture;
  atticPlankNormal: THREE.CanvasTexture;
  atticPlankRough: THREE.CanvasTexture;
  wallpaperMap: THREE.CanvasTexture;
  wallpaperBump: THREE.CanvasTexture;
  wallpaperHeight: THREE.CanvasTexture;
  wallpaperNormal: THREE.CanvasTexture;
  wallpaperRough: THREE.CanvasTexture;
  wainscotMap: THREE.CanvasTexture;
  wainscotHeight: THREE.CanvasTexture;
  wainscotNormal: THREE.CanvasTexture;
  wainscotRough: THREE.CanvasTexture;
  plasterMap: THREE.CanvasTexture;
  plasterHeight: THREE.CanvasTexture;
  plasterNormal: THREE.CanvasTexture;
  plasterRough: THREE.CanvasTexture;
  basePlasterMap: THREE.CanvasTexture;
  basePlasterHeight: THREE.CanvasTexture;
  basePlasterNormal: THREE.CanvasTexture;
  basePlasterRough: THREE.CanvasTexture;
  crackedPlasterMap: THREE.CanvasTexture;
  crackedPlasterHeight: THREE.CanvasTexture;
  crackedPlasterNormal: THREE.CanvasTexture;
  crackedPlasterRough: THREE.CanvasTexture;
  decayedPlasterMap: THREE.CanvasTexture;
  decayedPlasterHeight: THREE.CanvasTexture;
  decayedPlasterNormal: THREE.CanvasTexture;
  decayedPlasterRough: THREE.CanvasTexture;
  ceilingMap: THREE.CanvasTexture;
  ceilingHeight: THREE.CanvasTexture;
  ceilingNormal: THREE.CanvasTexture;
  ceilingRough: THREE.CanvasTexture;
  tileFloorMap: THREE.CanvasTexture;
  tileFloorBump: THREE.CanvasTexture;
  tileFloorHeight: THREE.CanvasTexture;
  tileFloorNormal: THREE.CanvasTexture;
  tileFloorRough: THREE.CanvasTexture;
  brickHearthMap: THREE.CanvasTexture;
  brickHearthBump: THREE.CanvasTexture;
  brickHearthHeight: THREE.CanvasTexture;
  brickHearthNormal: THREE.CanvasTexture;
  brickHearthRough: THREE.CanvasTexture;
  cobblePathMap: THREE.CanvasTexture;
  cobblePathBump: THREE.CanvasTexture;
  persianRugMap: THREE.CanvasTexture;
  persianRugHeight: THREE.CanvasTexture;
  persianRugNormal: THREE.CanvasTexture;
  persianRugRough: THREE.CanvasTexture;
  stairRunnerMap: THREE.CanvasTexture;

  // Atmospheric Glass, Sky & Light Maps
  windowGlassMap: THREE.CanvasTexture;
  skylightMap: THREE.CanvasTexture;
  lightShaftMap: THREE.CanvasTexture;
  lightPoolMap: THREE.CanvasTexture;
  skyDomeMap: THREE.CanvasTexture;

  // Item & Prop Detail Maps (x512)
  darkWoodMap: THREE.CanvasTexture;
  darkWoodNormal: THREE.CanvasTexture;
  darkWoodRough: THREE.CanvasTexture;
  clockFaceMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  bottleLabelMap: THREE.CanvasTexture;
  crateStencilMap: THREE.CanvasTexture;
  crateStencilNormal: THREE.CanvasTexture;
  crateStencilRough: THREE.CanvasTexture;
  safeDialMap: THREE.CanvasTexture;
  toolGripBump: THREE.CanvasTexture;
  metalBrushBump: THREE.CanvasTexture;
  bookSpinesMap: THREE.CanvasTexture;
  bookSpinesNormal: THREE.CanvasTexture;
  bookSpinesRough: THREE.CanvasTexture;
  portraitMaps: THREE.CanvasTexture[];
  blueprintMap: THREE.CanvasTexture;
  blueprintHeight: THREE.CanvasTexture;
  blueprintNormal: THREE.CanvasTexture;
  blueprintRough: THREE.CanvasTexture;

  // Generated & Uploaded Photorealistic PBR Image Textures
  beeswaxCandleMap: THREE.Texture;
  beeswaxCandleNormal: THREE.CanvasTexture;
  beeswaxCandleRough: THREE.CanvasTexture;
  candleFlameMap: THREE.CanvasTexture;
  wroughtIronMap: THREE.Texture;
  wroughtIronNormal: THREE.CanvasTexture;
  wroughtIronRough: THREE.CanvasTexture;
  tarnishedBrassMap: THREE.Texture;
  tarnishedBrassNormal: THREE.CanvasTexture;
  tarnishedBrassRough: THREE.CanvasTexture;
  velvetDamaskMap: THREE.Texture;
  velvetDamaskHeight: THREE.CanvasTexture;
  velvetDamaskNormal: THREE.CanvasTexture;
  velvetDamaskRough: THREE.CanvasTexture;
  walnutGrainMap: THREE.Texture;
  walnutGrainNormal: THREE.CanvasTexture;
  walnutGrainRough: THREE.CanvasTexture;
  grannyNightgownMap: THREE.Texture;
  grannySkinMap: THREE.Texture;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormalTextureUnused() {}

/**
 * Converts a grayscale heightfield canvas into a multi-scale tangent-space RGB normal map,
 * blending 1px micro-relief with 2px macro-bevel gradients so grazing light catches ledges.
 */
function heightToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  anisotropy: number,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const [nCanvas] = makeCanvas(heightCanvas.width, heightCanvas.height);
  writeMultiScaleNormalFromHeightCanvas(heightCanvas, nCanvas, strength);
  return finalizeTexture(nCanvas, false, anisotropy, repeatX, repeatY);
}

function writeMultiScaleNormalFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  normalCanvas: HTMLCanvasElement,
  strength: number,
): void {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const nCtx = normalCanvas.getContext('2d')!;
  const dst = nCtx.createImageData(w, h);
  const out = dst.data;

  const sample = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Fine 1px Sobel
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx1 = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy1 = bl + 2 * b + br - (tl + 2 * t + tr);

      // Wide 2px macro bevel Sobel so board grooves, plaster lips, & panels catch grazing light
      const wL = sample(x - 2, y);
      const wR = sample(x + 2, y);
      const wT = sample(x, y - 2);
      const wB = sample(x, y + 2);
      const dx2 = (wR - wL) * 2.2;
      const dy2 = (wB - wT) * 2.2;

      const dx = (dx1 * 0.68 + dx2 * 0.32) * strength;
      const dy = (dy1 * 0.68 + dy2 * 0.32) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dst, 0, 0);
}

interface PBRDeriveOptions {
  normalStrength: number;
  roughMin: number;
  roughMax: number;
  heightMode?: 'luma' | 'tile_grout';
  invertHeight?: boolean;
  clampWrap?: boolean;
}

/**
 * Derives full height, calibrated roughness, and multi-scale tangent-space normal maps
 * directly from an RGB albedo canvas (supports flat luminance or checkered tile-grout separation).
 */
function writePBRMapsFromAlbedoCanvas(
  albedoCanvas: HTMLCanvasElement,
  heightCanvas: HTMLCanvasElement | null,
  normalCanvas: HTMLCanvasElement | null,
  roughCanvas: HTMLCanvasElement | null,
  opts: PBRDeriveOptions,
): void {
  const w = albedoCanvas.width;
  const h = albedoCanvas.height;
  const srcCtx = albedoCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const total = w * h;

  const luma = new Float32Array(total);
  let minL = 1;
  let maxL = 0;
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const v = (src[p] * 0.299 + src[p + 1] * 0.587 + src[p + 2] * 0.114) / 255;
    luma[i] = v;
    if (v < minL) minL = v;
    if (v > maxL) maxL = v;
  }
  const spanL = Math.max(0.08, maxL - minL);

  const heightBuf = new Float32Array(total);
  if (opts.heightMode === 'tile_grout') {
    // Checkered stone tiles: keep BOTH light marble & dark slate raised at plateau height,
    // while sinking mortar lines, cracks, & chipped joints into recessed grout valleys.
    const gridCell = w / 8;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const p = idx * 4;
        const r = src[p] / 255;
        const g = src[p + 1] / 255;
        const b = src[p + 2] / 255;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const cx = ((x % gridCell) + gridCell) % gridCell;
        const cy = ((y % gridCell) + gridCell) % gridCell;
        const edgeDist = Math.min(cx, gridCell - cx, cy, gridCell - cy);
        const gridGrout = edgeDist < 3.4 ? 1.0 - edgeDist / 3.4 : 0.0;

        // Sharp local contrast dips reveal surface cracks inside tiles
        const xm = (x - 2 + w) % w;
        const xp = (x + 2) % w;
        const ym = (y - 2 + h) % h;
        const yp = (y + 2) % h;
        const avgNbr =
          (luma[y * w + xm] + luma[y * w + xp] + luma[ym * w + x] + luma[yp * w + x]) * 0.25;
        const crackDip = Math.max(0, (avgNbr - luma[idx]) * 4.5);
        // Warm brownish grout inside chipped areas has elevated saturation relative to cool slate/cream
        const warmDust = sat > 0.08 && luma[idx] < 0.52 && luma[idx] > 0.22 ? 0.35 : 0.0;

        const baseH = 0.88 - gridGrout * 0.76 - crackDip * 0.65 - warmDust;
        heightBuf[idx] = Math.max(0.06, Math.min(0.96, baseH));
      }
    }
  } else {
    for (let i = 0; i < total; i++) {
      let norm = (luma[i] - minL) / spanL;
      if (opts.invertHeight) norm = 1.0 - norm;
      // Gentle S-curve gives flat plateaus + crisp bevel transitions in grooves/cracks
      const s = norm * norm * (3 - 2 * norm);
      heightBuf[i] = 0.08 + s * 0.88;
    }
  }

  // Smooth height lightly (box pass) so generated normals have tactile rounded 3D bevels rather than noisy pixels
  const smoothH = new Float32Array(total);
  for (let y = 0; y < h; y++) {
    const ym = (y - 1 + h) % h;
    const yp = (y + 1) % h;
    for (let x = 0; x < w; x++) {
      const xm = (x - 1 + w) % w;
      const xp = (x + 1) % w;
      const c = heightBuf[y * w + x];
      const avg =
        (heightBuf[y * w + xm] +
          heightBuf[y * w + xp] +
          heightBuf[ym * w + x] +
          heightBuf[yp * w + x] +
          c * 2.0) /
        6.0;
      smoothH[y * w + x] = avg;
    }
  }

  const targetHCanvas = heightCanvas ?? makeCanvas(w, h)[0];
  const hCtx = targetHCanvas.getContext('2d')!;
  const hImg = hCtx.createImageData(w, h);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    const hv = Math.round(Math.max(0, Math.min(255, smoothH[i] * 255)));
    hImg.data[p] = hv;
    hImg.data[p + 1] = hv;
    hImg.data[p + 2] = hv;
    hImg.data[p + 3] = 255;
  }
  hCtx.putImageData(hImg, 0, 0);

  if (roughCanvas) {
    const rCtx = roughCanvas.getContext('2d')!;
    const rImg = rCtx.createImageData(w, h);
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      // Recessed grooves/cracks/pitting are rougher; raised polished faces are smoother
      const rf = opts.roughMax - smoothH[i] * (opts.roughMax - opts.roughMin);
      const rv = Math.round(Math.max(0, Math.min(255, rf * 255)));
      rImg.data[p] = rv;
      rImg.data[p + 1] = rv;
      rImg.data[p + 2] = rv;
      rImg.data[p + 3] = 255;
    }
    rCtx.putImageData(rImg, 0, 0);
  }

  if (normalCanvas) {
    writeMultiScaleNormalFromHeightCanvas(targetHCanvas, normalCanvas, opts.normalStrength);
  }
}

/**
 * Loads an uploaded image onto a 512x512 CanvasTexture (initialized with a procedural fallback canvas)
 * and generates matching height, multi-scale normal, and calibrated roughness maps once loaded.
 */
function loadImageBackedCanvasTexture(
  url: string,
  fallbackCanvas: HTMLCanvasElement,
  anisotropy: number,
  options: {
    repeatX?: number;
    repeatY?: number;
    clamp?: boolean;
    normalStrength?: number;
    normalFallback?: THREE.CanvasTexture;
    roughMin?: number;
    roughMax?: number;
    heightMode?: 'luma' | 'tile_grout';
    invertHeight?: boolean;
    generateHeight?: boolean;
    generateRough?: boolean;
    cropRect?: { syRatio: number; shRatio: number };
  } = {},
): {
  map: THREE.CanvasTexture;
  normal?: THREE.CanvasTexture;
  height?: THREE.CanvasTexture;
  rough?: THREE.CanvasTexture;
} {
  const repX = options.repeatX ?? 1;
  const repY = options.repeatY ?? 1;
  const clamp = options.clamp ?? false;

  const [texCanvas, texCtx] = makeCanvas(512, 512);
  texCtx.drawImage(fallbackCanvas, 0, 0, 512, 512);

  const applyWrap = (tex: THREE.CanvasTexture) => {
    tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = anisotropy;
    tex.needsUpdate = true;
    return tex;
  };

  const map = new THREE.CanvasTexture(texCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  applyWrap(map);

  let normal = options.normalFallback;
  let nCanvas: HTMLCanvasElement | null = null;
  if (options.normalStrength && !normal) {
    const [nc, nCtx] = makeCanvas(512, 512);
    nCtx.fillStyle = '#8080ff';
    nCtx.fillRect(0, 0, 512, 512);
    nCanvas = nc;
    normal = applyWrap(new THREE.CanvasTexture(nc));
  } else if (normal) {
    nCanvas = normal.image as HTMLCanvasElement;
  }

  let height: THREE.CanvasTexture | undefined;
  let hCanvas: HTMLCanvasElement | null = null;
  if (options.generateHeight) {
    const [hc, hCtx] = makeCanvas(512, 512);
    hCtx.fillStyle = '#909090';
    hCtx.fillRect(0, 0, 512, 512);
    hCanvas = hc;
    height = applyWrap(new THREE.CanvasTexture(hc));
  }

  let rough: THREE.CanvasTexture | undefined;
  let rCanvas: HTMLCanvasElement | null = null;
  if (options.generateRough) {
    const [rc, rCtx] = makeCanvas(512, 512);
    rCtx.fillStyle = '#b4b4b4';
    rCtx.fillRect(0, 0, 512, 512);
    rCanvas = rc;
    rough = applyWrap(new THREE.CanvasTexture(rc));
  }

  const deriveOpts: PBRDeriveOptions = {
    normalStrength: options.normalStrength ?? 1.8,
    roughMin: options.roughMin ?? 0.45,
    roughMax: options.roughMax ?? 0.88,
    heightMode: options.heightMode ?? 'luma',
    invertHeight: options.invertHeight,
  };

  // Seed height/rough immediately from fallback canvas so frame 0 POM works cleanly
  if (hCanvas || rCanvas) {
    writePBRMapsFromAlbedoCanvas(texCanvas, hCanvas, null, rCanvas, deriveOpts);
    if (height) height.needsUpdate = true;
    if (rough) rough.needsUpdate = true;
  }

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (options.cropRect) {
      const sy = Math.floor(img.naturalHeight * options.cropRect.syRatio);
      const sh = Math.max(1, Math.floor(img.naturalHeight * options.cropRect.shRatio));
      texCtx.drawImage(img, 0, sy, img.naturalWidth, sh, 0, 0, 512, 512);
    } else {
      texCtx.drawImage(img, 0, 0, 512, 512);
    }
    map.needsUpdate = true;

    if (options.normalStrength || hCanvas || rCanvas) {
      writePBRMapsFromAlbedoCanvas(texCanvas, hCanvas, nCanvas, rCanvas, deriveOpts);
      if (normal) normal.needsUpdate = true;
      if (height) height.needsUpdate = true;
      if (rough) rough.needsUpdate = true;
    }
  };
  img.src = url;

  return { map, normal, height, rough };
}

/**
 * Loads the candle flame + burnt wick PNG and strips the surrounding pure-white studio backdrop
 * via border flood-fill with soft anti-aliased edge feathering, preserving the bright inner flame core.
 */
function loadCandleFlameTexture(url: string, anisotropy: number): THREE.CanvasTexture {
  const outSize = 512;
  const [texCanvas, fCtx] = makeCanvas(outSize, outSize);
  const grad = fCtx.createRadialGradient(
    outSize * 0.5,
    outSize * 0.62,
    8,
    outSize * 0.5,
    outSize * 0.56,
    128,
  );
  grad.addColorStop(0, 'rgba(255, 252, 224, 1)');
  grad.addColorStop(0.35, 'rgba(255, 194, 86, 0.92)');
  grad.addColorStop(0.75, 'rgba(255, 118, 28, 0.35)');
  grad.addColorStop(1, 'rgba(255, 90, 10, 0)');
  fCtx.fillStyle = grad;
  fCtx.fillRect(0, 0, outSize, outSize);

  const tex = new THREE.CanvasTexture(texCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    fCtx.clearRect(0, 0, outSize, outSize);
    fCtx.drawImage(img, 0, 0, outSize, outSize);
    const imgData = fCtx.getImageData(0, 0, outSize, outSize);
    const d = imgData.data;
    const total = outSize * outSize;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const isBackdrop = (idx: number): boolean => {
      const p = idx * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const sat = maxC - minC;
      // Neutral pure-to-off white background or faint edge haze outside warm flame halo
      return minC > 224 && sat < 26;
    };

    // Seed flood-fill from all 4 outer edges
    for (let x = 0; x < outSize; x++) {
      const top = x;
      const bot = (outSize - 1) * outSize + x;
      if (isBackdrop(top)) {
        visited[top] = 1;
        queue[tail++] = top;
      }
      if (isBackdrop(bot)) {
        visited[bot] = 1;
        queue[tail++] = bot;
      }
    }
    for (let y = 1; y < outSize - 1; y++) {
      const left = y * outSize;
      const right = y * outSize + outSize - 1;
      if (isBackdrop(left)) {
        visited[left] = 1;
        queue[tail++] = left;
      }
      if (isBackdrop(right)) {
        visited[right] = 1;
        queue[tail++] = right;
      }
    }

    while (head < tail) {
      const curr = queue[head++];
      const cx = curr % outSize;
      const cy = (curr - cx) / outSize;
      const neighbors = [
        cx > 0 ? curr - 1 : -1,
        cx < outSize - 1 ? curr + 1 : -1,
        cy > 0 ? curr - outSize : -1,
        cy < outSize - 1 ? curr + outSize : -1,
      ];
      for (let i = 0; i < 4; i++) {
        const n = neighbors[i];
        if (n >= 0 && !visited[n] && isBackdrop(n)) {
          visited[n] = 1;
          queue[tail++] = n;
        }
      }
    }

    // Apply alpha: clear visited backdrop, and softly feather translucent halo fringe
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      if (visited[i]) {
        d[p + 3] = 0;
        continue;
      }
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const sat = maxC - minC;
      const py = Math.floor(i / outSize) / outSize;
      const px = (i % outSize) / outSize;
      // Softly fade the misty bottom of the burnt wick & outer warm orange aura against white
      if (py > 0.855) {
        const fade = Math.max(0, 1 - (py - 0.855) / 0.085);
        d[p + 3] = Math.round(d[p + 3] * fade);
      }
      const distFromCore = Math.hypot((px - 0.5) / 0.12, (py - 0.56) / 0.34);
      if (distFromCore > 0.92 && minC > 195 && sat < 82) {
        const edgeAlpha = Math.max(0, Math.min(1, (250 - minC) / 55 + sat / 90));
        d[p + 3] = Math.round(d[p + 3] * edgeAlpha);
      }
    }

    fCtx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = url;

  return tex;
}

/**
 * Generates the 3-tier PBR Wall Plaster set matching the user reference sheet:
 * 1. Base Wall (clean off-white aged plaster with micro-pitting & subtle damp smudges)
 * 2. Developing Cracks (fine branching hairline crack network over plaster)
 * 3. Heavily Decayed (peeled moss-stained plaster with exposed weathered brick cavities)
 */
function createWallPlasterTiers(
  plasterUrl: string,
  brickUrl: string,
  anisotropy: number,
) {
  const S = 512;

  // Deterministic pseudo-random helper
  const hash2 = (x: number, y: number): number => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  // --- Tier 1: BASE WALL (Color + Height + Roughness) ---
  const [bwC, bwCtx] = makeCanvas(S, S);
  const [bwH, bwHCtx] = makeCanvas(S, S);
  const [bwR, bwRCtx] = makeCanvas(S, S);

  bwCtx.fillStyle = '#d3cec2';
  bwCtx.fillRect(0, 0, S, S);
  bwHCtx.fillStyle = '#c8c8c8';
  bwHCtx.fillRect(0, 0, S, S);
  bwRCtx.fillStyle = '#bdbdbd';
  bwRCtx.fillRect(0, 0, S, S);

  // Mottled dampness & cloudy roughness patches (seamless wrap via 3x3 offsets)
  for (let i = 0; i < 42; i++) {
    const cx = Math.floor(hash2(i, 1.3) * S);
    const cy = Math.floor(hash2(i, 7.9) * S);
    const rad = 44 + hash2(i, 3.7) * 76;
    const dark = i % 3 === 0;
    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const x = cx + ox;
        const y = cy + oy;
        if (x + rad < 0 || x - rad > S || y + rad < 0 || y - rad > S) continue;
        const cg = bwCtx.createRadialGradient(x, y, 4, x, y, rad);
        cg.addColorStop(0, dark ? 'rgba(130, 128, 114, 0.14)' : 'rgba(232, 229, 220, 0.15)');
        cg.addColorStop(1, 'rgba(200, 196, 184, 0)');
        bwCtx.fillStyle = cg;
        bwCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);

        const rg = bwRCtx.createRadialGradient(x, y, 4, x, y, rad);
        rg.addColorStop(0, dark ? 'rgba(225, 225, 225, 0.28)' : 'rgba(135, 135, 135, 0.25)');
        rg.addColorStop(1, 'rgba(190, 190, 190, 0)');
        bwRCtx.fillStyle = rg;
        bwRCtx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
    }
  }

  // Fine plaster pinhole pits & paint flecks
  for (let p = 0; p < 520; p++) {
    const px = Math.floor(hash2(p, 11.1) * S);
    const py = Math.floor(hash2(p, 23.4) * S);
    const pr = 0.8 + hash2(p, 5.2) * 1.9;
    const isDark = hash2(p, 9.4) > 0.22;
    bwCtx.fillStyle = isDark ? 'rgba(72, 68, 58, 0.28)' : 'rgba(242, 238, 230, 0.35)';
    bwCtx.fillRect(px, py, pr, pr);
    bwHCtx.fillStyle = isDark ? 'rgba(95, 95, 95, 0.4)' : 'rgba(230, 230, 230, 0.25)';
    bwHCtx.fillRect(px, py, pr, pr);
  }

  // --- Tier 2: DEVELOPING CRACKS (dense interconnected hairline fracture web) ---
  const [crC, crCtx] = makeCanvas(S, S);
  const [crH, crHCtx] = makeCanvas(S, S);
  const [crR, crRCtx] = makeCanvas(S, S);
  crCtx.drawImage(bwC, 0, 0);
  crHCtx.drawImage(bwH, 0, 0);
  crRCtx.drawImage(bwR, 0, 0);

  const drawWrappedCrackLine = (
    x0: number,
    y0: number,
    angle: number,
    steps: number,
    stepLen: number,
    width: number,
    seed: number,
    depth = 0,
  ) => {
    let x = x0;
    let y = y0;
    let a = angle;
    for (let s = 0; s < steps; s++) {
      a += (hash2(seed + s * 1.7, s * 0.9) - 0.5) * 0.52;
      const nx = x + Math.cos(a) * stepLen;
      const ny = y + Math.sin(a) * stepLen;

      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          if (
            Math.max(x + ox, nx + ox) < -8 ||
            Math.min(x + ox, nx + ox) > S + 8 ||
            Math.max(y + oy, ny + oy) < -8 ||
            Math.min(y + oy, ny + oy) > S + 8
          ) {
            continue;
          }
          // Subtle raised plaster lip beside primary cracks
          if (width >= 1.1) {
            crCtx.strokeStyle = 'rgba(244, 240, 232, 0.28)';
            crCtx.lineWidth = width + 1.0;
            crCtx.beginPath();
            crCtx.moveTo(x + ox + 1.0, y + oy + 1.0);
            crCtx.lineTo(nx + ox + 1.0, ny + oy + 1.0);
            crCtx.stroke();
          }

          crCtx.strokeStyle = width > 1.25 ? 'rgba(64, 57, 48, 0.64)' : 'rgba(78, 70, 60, 0.36)';
          crCtx.lineWidth = width;
          crCtx.beginPath();
          crCtx.moveTo(x + ox, y + oy);
          crCtx.lineTo(nx + ox, ny + oy);
          crCtx.stroke();

          crHCtx.strokeStyle = 'rgba(42, 42, 42, 0.80)';
          crHCtx.lineWidth = width + 0.6;
          crHCtx.beginPath();
          crHCtx.moveTo(x + ox, y + oy);
          crHCtx.lineTo(nx + ox, ny + oy);
          crHCtx.stroke();

          crRCtx.strokeStyle = 'rgba(242, 242, 242, 0.72)';
          crRCtx.lineWidth = width + 0.8;
          crRCtx.beginPath();
          crRCtx.moveTo(x + ox, y + oy);
          crRCtx.lineTo(nx + ox, ny + oy);
          crRCtx.stroke();
        }
      }

      if (depth < 2 && width > 0.75 && s > 1 && s % 4 === 0 && hash2(seed, s + 13) > 0.35) {
        const side = hash2(s + 5, seed) > 0.5 ? 1 : -1;
        drawWrappedCrackLine(
          ((nx % S) + S) % S,
          ((ny % S) + S) % S,
          a + side * (0.48 + hash2(seed, s + 3) * 0.65),
          Math.max(6, Math.floor(steps * 0.62)),
          stepLen * 0.85,
          Math.max(0.55, width * 0.65),
          seed + s * 23 + depth * 97,
          depth + 1,
        );
      }
      x = nx;
      y = ny;
    }
  };

  // Seed across a jittered 4x4 grid so hairline fractures distribute seamlessly with no gaps
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const idx = gy * 4 + gx;
      const sx = (gx + 0.15 + hash2(idx, 4.1) * 0.7) * (S / 4);
      const sy = (gy + 0.15 + hash2(idx, 8.8) * 0.7) * (S / 4);
      const ang = hash2(idx, 2.5) * Math.PI * 2;
      drawWrappedCrackLine(sx, sy, ang, 22, 14, idx % 3 === 0 ? 1.55 : 1.1, idx * 41 + 7, 0);
    }
  }

  // --- Tier 3: HEAVILY DECAYED (Jagged Peeling Mossy Plaster + Crisp Exposed Brick Cavities) ---
  const [dcC, dcCtx] = makeCanvas(S, S);
  const [dcH, dcHCtx] = makeCanvas(S, S);
  const [dcR, dcRCtx] = makeCanvas(S, S);
  const [dcN, dcNCtx] = makeCanvas(S, S);

  // Build organic torn-plaster exposure mask (white = plaster remains, black = brick exposed)
  // Using jagged diagonal/stepped fracture shapes rather than uniform circles
  const [maskC, maskCtx] = makeCanvas(S, S);
  maskCtx.fillStyle = '#ffffff';
  maskCtx.fillRect(0, 0, S, S);

  const buildJaggedPolygons = (): [number, number][][] => {
    const polys: [number, number][][] = [];
    // Primary diagonal tear & two jagged flanking spall patches (breaks horizontal repetition)
    const anchors = [
      { cx: 155, cy: 365, rx: 108, ry: 72, rot: -0.42, seed: 19 },
      { cx: 365, cy: 195, rx: 122, ry: 66, rot: 0.48, seed: 53 },
      { cx: 295, cy: 315, rx: 46, ry: 88, rot: 0.25, seed: 89 },
    ];
    for (const anc of anchors) {
      const pts: [number, number][] = [];
      const steps = 28;
      for (let i = 0; i < steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        // Multi-frequency jagged fracture contour
        const jag =
          0.55 +
          hash2(anc.seed + i, t) * 0.45 +
          Math.sin(t * 3 + anc.seed) * 0.24 +
          Math.cos(t * 7 + anc.seed * 2) * 0.14;
        const lx = Math.cos(t) * anc.rx * Math.max(0.28, jag);
        const ly = Math.sin(t) * anc.ry * Math.max(0.28, jag);
        const rx = lx * Math.cos(anc.rot) - ly * Math.sin(anc.rot);
        const ry = lx * Math.sin(anc.rot) + ly * Math.cos(anc.rot);
        pts.push([anc.cx + rx, anc.cy + ry]);
      }
      polys.push(pts);
    }
    return polys;
  };
  const cavityPolys = buildJaggedPolygons();

  const drawCavityPolys = (ctx: CanvasRenderingContext2D, color: string, scaleExpand = 1.0) => {
    ctx.fillStyle = color;
    for (const poly of cavityPolys) {
      let mx = 0;
      let my = 0;
      for (const [x, y] of poly) {
        mx += x;
        my += y;
      }
      mx /= poly.length;
      my /= poly.length;
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          ctx.beginPath();
          for (let i = 0; i < poly.length; i++) {
            const px = mx + (poly[i][0] - mx) * scaleExpand + ox;
            const py = my + (poly[i][1] - my) * scaleExpand + oy;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  };
  drawCavityPolys(maskCtx, '#000000', 1.0);

  // Build crisp fallback brick canvas (visible bricks & pale mortar if needed before async load)
  const drawFallbackBrick = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = '#4f463d';
    ctx.fillRect(0, 0, S, S);
    const bRows = 16;
    const bCols = 6;
    const rH = S / bRows;
    const cW = S / bCols;
    for (let r = 0; r < bRows; r++) {
      const off = (r % 2) * (cW * 0.5);
      for (let c = -1; c <= bCols; c++) {
        const tone = 72 + Math.floor(hash2(r * 7 + c, 3.1) * 38);
        ctx.fillStyle = `rgb(${tone + 26}, ${Math.floor(tone * 0.65)}, ${Math.floor(tone * 0.48)})`;
        ctx.fillRect(c * cW + off + 3, r * rH + 3, cW - 6, rH - 6);
      }
    }
  };

  // Procedural fallback for Decayed tier
  const [fbBrickC, fbBrickCtx] = makeCanvas(S, S);
  drawFallbackBrick(fbBrickCtx);
  dcCtx.drawImage(crC, 0, 0);
  dcHCtx.fillStyle = '#dedede';
  dcHCtx.fillRect(0, 0, S, S);
  drawCavityPolys(dcHCtx, '#484848', 1.0);
  dcRCtx.fillStyle = '#c8c8c8';
  dcRCtx.fillRect(0, 0, S, S);
  drawCavityPolys(dcRCtx, '#e8e8e8', 1.0);
  {
    const mDataFb = maskCtx.getImageData(0, 0, S, S).data;
    const bDataFb = fbBrickCtx.getImageData(0, 0, S, S).data;
    const cDataFb = dcCtx.getImageData(0, 0, S, S);
    for (let i = 0; i < S * S; i++) {
      const p = i * 4;
      if (mDataFb[p] < 128) {
        cDataFb.data[p] = bDataFb[p];
        cDataFb.data[p + 1] = bDataFb[p + 1];
        cDataFb.data[p + 2] = bDataFb[p + 2];
      }
    }
    dcCtx.putImageData(cDataFb, 0, 0);
  }
  writeMultiScaleNormalFromHeightCanvas(dcH, dcN, 3.0);

  const decayedMap = finalizeTexture(dcC, true, anisotropy, 1, 1);
  const decayedHeight = finalizeTexture(dcH, false, anisotropy, 1, 1);
  const decayedNormal = finalizeTexture(dcN, false, anisotropy, 1, 1);
  const decayedRough = finalizeTexture(dcR, false, anisotropy, 1, 1);

  // Composite real uploaded plaster + real uploaded brick once both finish loading
  let plasterImg: HTMLImageElement | null = null;
  let brickImg: HTMLImageElement | null = null;

  const rebuildDecayed = () => {
    if (!plasterImg || !brickImg) return;
    // Draw uploaded brick masonry tiled 2x2 inside 512px so individual brick courses read crisply
    const [brickCanvas, brickCtx] = makeCanvas(S, S);
    const half = S / 2;
    brickCtx.drawImage(brickImg, 0, 0, half, half);
    brickCtx.drawImage(brickImg, half, 0, half, half);
    brickCtx.drawImage(brickImg, 0, half, half, half);
    brickCtx.drawImage(brickImg, half, half, half, half);

    const [plasterCanvas, plasterCtx] = makeCanvas(S, S);
    plasterCtx.drawImage(plasterImg, 0, 0, S, S);
    // Lightly lift toward off-white plaster so it matches Base & Cracked wall brightness
    plasterCtx.fillStyle = 'rgba(232, 230, 220, 0.36)';
    plasterCtx.fillRect(0, 0, S, S);
    // Multiply branching fracture lines onto the real plaster surface without wiping it out
    plasterCtx.save();
    plasterCtx.globalCompositeOperation = 'multiply';
    plasterCtx.globalAlpha = 0.72;
    plasterCtx.drawImage(crC, 0, 0);
    plasterCtx.restore();
    // Vertical damp drip & olive-moss grime blotches matching the Decayed reference panel
    for (let m = 0; m < 22; m++) {
      const mx = Math.floor(hash2(m, 55.1) * S);
      const my = Math.floor(hash2(m, 91.7) * S);
      const mr = 32 + hash2(m, 14.3) * 56;
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          if (mx + ox + mr < 0 || mx + ox - mr > S || my + oy + mr < 0 || my + oy - mr > S) continue;
          const mg = plasterCtx.createRadialGradient(mx + ox, my + oy, 4, mx + ox, my + oy, mr);
          mg.addColorStop(0, m % 2 === 0 ? 'rgba(66, 76, 42, 0.42)' : 'rgba(84, 78, 56, 0.30)');
          mg.addColorStop(1, 'rgba(66, 76, 42, 0)');
          plasterCtx.fillStyle = mg;
          plasterCtx.fillRect(mx + ox - mr, my + oy - mr, mr * 2, mr * 2);
        }
      }
    }

    const bData = brickCtx.getImageData(0, 0, S, S).data;
    const pData = plasterCtx.getImageData(0, 0, S, S).data;
    const mData = maskCtx.getImageData(0, 0, S, S).data;

    // Soft AO shadow right at the torn plaster lip (scaleExpand = 1.07)
    const [aoC, aoCtx] = makeCanvas(S, S);
    aoCtx.fillStyle = '#ffffff';
    aoCtx.fillRect(0, 0, S, S);
    drawCavityPolys(aoCtx, '#383028', 1.07);
    const aoData = aoCtx.getImageData(0, 0, S, S).data;

    // Inner recessed lip shadow inside brick edge (scaleExpand = 0.90 stays bright brick)
    const [inC, inCtx] = makeCanvas(S, S);
    inCtx.fillStyle = '#504238';
    inCtx.fillRect(0, 0, S, S);
    drawCavityPolys(inCtx, '#ffffff', 0.9);
    const inData = inCtx.getImageData(0, 0, S, S).data;

    const outCol = dcCtx.createImageData(S, S);
    const outH = dcHCtx.createImageData(S, S);
    const outR = dcRCtx.createImageData(S, S);

    for (let i = 0; i < S * S; i++) {
      const p = i * 4;
      const isPlaster = mData[p] > 128;
      if (isPlaster) {
        const nearTear = aoData[p] < 200;
        const aoFactor = nearTear ? 0.62 : 1.0;
        outCol.data[p] = Math.round(pData[p] * aoFactor);
        outCol.data[p + 1] = Math.round(pData[p + 1] * aoFactor);
        outCol.data[p + 2] = Math.round(pData[p + 2] * aoFactor);
        outCol.data[p + 3] = 255;

        const plLuma = (pData[p] * 0.3 + pData[p + 1] * 0.59 + pData[p + 2] * 0.11) / 255;
        // Raise a crisp curled plaster lip right next to the fracture tear so light catches the edge
        const lipBoost = nearTear ? 26 : 0;
        const hVal = Math.min(255, Math.round(182 + plLuma * 62 + lipBoost));
        outH.data[p] = hVal;
        outH.data[p + 1] = hVal;
        outH.data[p + 2] = hVal;
        outH.data[p + 3] = 255;

        const rVal = nearTear ? 236 : Math.round(160 + (1 - plLuma) * 72);
        outR.data[p] = rVal;
        outR.data[p + 1] = rVal;
        outR.data[p + 2] = rVal;
        outR.data[p + 3] = 255;
      } else {
        // Keep interior brick bright and readable; shade only the recessed shadow lip right under overhanging plaster
        const rimShade = inData[p] < 200 ? 0.58 : 0.96;
        const br = Math.min(255, Math.round(bData[p] * rimShade));
        const bg = Math.min(255, Math.round(bData[p + 1] * rimShade));
        const bb = Math.min(255, Math.round(bData[p + 2] * rimShade));
        outCol.data[p] = br;
        outCol.data[p + 1] = bg;
        outCol.data[p + 2] = bb;
        outCol.data[p + 3] = 255;

        const bLuma = (br * 0.3 + bg * 0.59 + bb * 0.11) / 255;
        const hVal = Math.round(18 + bLuma * 78);
        outH.data[p] = hVal;
        outH.data[p + 1] = hVal;
        outH.data[p + 2] = hVal;
        outH.data[p + 3] = 255;

        outR.data[p] = 224;
        outR.data[p + 1] = 224;
        outR.data[p + 2] = 224;
        outR.data[p + 3] = 255;
      }
    }

    dcCtx.putImageData(outCol, 0, 0);
    dcHCtx.putImageData(outH, 0, 0);
    dcRCtx.putImageData(outR, 0, 0);
    writeMultiScaleNormalFromHeightCanvas(dcH, dcN, 3.6);

    decayedMap.needsUpdate = true;
    decayedHeight.needsUpdate = true;
    decayedNormal.needsUpdate = true;
    decayedRough.needsUpdate = true;
  };

  const pLoader = new Image();
  pLoader.decoding = 'async';
  pLoader.onload = () => {
    plasterImg = pLoader;
    rebuildDecayed();
  };
  pLoader.src = plasterUrl;

  const bLoader = new Image();
  bLoader.decoding = 'async';
  bLoader.onload = () => {
    brickImg = bLoader;
    rebuildDecayed();
  };
  bLoader.src = brickUrl;

  return {
    basePlasterMap: finalizeTexture(bwC, true, anisotropy, 1, 1),
    basePlasterHeight: finalizeTexture(bwH, false, anisotropy, 1, 1),
    basePlasterNormal: heightToNormalTexture(bwH, 1.5, anisotropy, 1, 1),
    basePlasterRough: finalizeTexture(bwR, false, anisotropy, 1, 1),
    crackedPlasterMap: finalizeTexture(crC, true, anisotropy, 1, 1),
    crackedPlasterHeight: finalizeTexture(crH, false, anisotropy, 1, 1),
    crackedPlasterNormal: heightToNormalTexture(crH, 2.5, anisotropy, 1, 1),
    crackedPlasterRough: finalizeTexture(crR, false, anisotropy, 1, 1),
    decayedPlasterMap: decayedMap,
    decayedPlasterHeight: decayedHeight,
    decayedPlasterNormal: decayedNormal,
    decayedPlasterRough: decayedRough,
  };
}

export function createHouseTextures(maxAnisotropy: number): HouseTextures {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. x512 Rich Glossy Golden-Oak Staggered Hardwood Floor (Albedo + Height + Normal + Roughness)
  const [wfCanvas, wfCtx] = makeCanvas(512, 512);
  const [wbCanvas, wbCtx] = makeCanvas(512, 512);
  const [wrCanvas, wrCtx] = makeCanvas(512, 512);
  wfCtx.fillStyle = '#201108';
  wfCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#141414';
  wbCtx.fillRect(0, 0, 512, 512);
  wrCtx.fillStyle = '#e0e0e0';
  wrCtx.fillRect(0, 0, 512, 512);

  const strips = 12;
  const stripH = 512 / strips;
  for (let i = 0; i < strips; i++) {
    const y = i * stripH;
    const jointOff = ((i * 157 + 43) % 240) + 40;
    const segStarts = [0, jointOff, (jointOff + 256) % 512].sort((a, b) => a - b);

    for (let s = 0; s < segStarts.length; s++) {
      const sx = segStarts[s];
      const ex = s < segStarts.length - 1 ? segStarts[s + 1] : 512;
      const sw = ex - sx;
      if (sw <= 4) continue;

      const hash = (i * 31 + s * 17) % 28;
      const r = 90 + hash;
      const g = 52 + Math.floor(hash * 0.62);
      const b = 22 + Math.floor(hash * 0.3);

      wfCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
      wfCtx.fillRect(sx + 1.5, y + 1.5, sw - 3, stripH - 3);

      // Subtle top bevel catchlight
      wfCtx.fillStyle = 'rgba(220, 165, 96, 0.08)';
      wfCtx.fillRect(sx + 2, y + 1.5, sw - 4, 1.5);

      // Height & satin-varnished roughness per plank (smooth planed faces, deep V-groove seams)
      const hVal = 206 + ((i * 19 + s * 29) % 24);
      wbCtx.fillStyle = `rgb(${Math.round(hVal * 0.74)}, ${Math.round(hVal * 0.74)}, ${Math.round(hVal * 0.74)})`;
      wbCtx.fillRect(sx + 1.5, y + 1.5, sw - 3, stripH - 3);
      wbCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
      wbCtx.fillRect(sx + 3, y + 3, Math.max(2, sw - 6), Math.max(2, stripH - 6));

      const rVal = 128 + ((i * 23 + s * 13) % 34);
      wrCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      wrCtx.fillRect(sx + 1.5, y + 1.5, sw - 3, stripH - 3);

      // Fine wood grain fibers in albedo & roughness (subtle micro-variation only in height so boards look planed, not corrugated)
      for (let k = 0; k < 18; k++) {
        const gy = y + 3 + ((k * 7 + s * 5) % (stripH - 6));
        wfCtx.fillStyle = k % 2 === 0 ? 'rgba(30, 14, 5, 0.24)' : 'rgba(172, 114, 56, 0.13)';
        wfCtx.fillRect(sx + 2, gy, sw - 4, 1.15);
        wbCtx.fillStyle = k % 2 === 0 ? 'rgba(182, 182, 182, 0.08)' : 'rgba(240, 240, 240, 0.06)';
        wbCtx.fillRect(sx + 3, gy, Math.max(1, sw - 6), 1.0);
        wrCtx.fillStyle = k % 2 === 0 ? 'rgba(172, 172, 172, 0.14)' : 'rgba(110, 110, 110, 0.12)';
        wrCtx.fillRect(sx + 2, gy, sw - 4, 1.0);
      }

      // Subtle brass/iron nail dowels near plank joints
      if (sw > 36) {
        wfCtx.fillStyle = 'rgba(18, 10, 5, 0.52)';
        wfCtx.fillRect(sx + 5, y + 8, 2.2, 2.2);
        wfCtx.fillRect(sx + 5, y + stripH - 11, 2.2, 2.2);
      }
    }
  }

  // 2. x512 Glossy Staggered Herringbone Oak Parquet for Foyer
  const [pqCanvas, pqCtx] = makeCanvas(512, 512);
  const [pqbCanvas, pqbCtx] = makeCanvas(512, 512);
  const [pqrCanvas, pqrCtx] = makeCanvas(512, 512);
  pqCtx.fillStyle = '#1c0f07';
  pqCtx.fillRect(0, 0, 512, 512);
  pqbCtx.fillStyle = '#181818';
  pqbCtx.fillRect(0, 0, 512, 512);
  pqrCtx.fillStyle = '#e4e4e4';
  pqrCtx.fillRect(0, 0, 512, 512);

  const cell = 128;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 4; gx++) {
      const horiz = (gx + gy) % 2 === 0;
      for (let s = 0; s < 4; s++) {
        const v = (gx * 11 + gy * 17 + s * 23) % 30;
        const r = 94 + v;
        const g = 56 + Math.floor(v * 0.65);
        const b = 24 + Math.floor(v * 0.35);
        const hVal = 208 + ((gx * 13 + s * 19) % 24);
        const rVal = 118 + ((gx * 7 + gy * 13 + s * 17) % 34);
        pqCtx.fillStyle = `rgb(${r}, ${g}, ${b})`;
        pqrCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
        if (horiz) {
          pqCtx.fillRect(gx * cell + 2.5, gy * cell + s * 32 + 2, cell - 5, 28);
          pqbCtx.fillStyle = `rgb(${Math.round(hVal * 0.72)}, ${Math.round(hVal * 0.72)}, ${Math.round(hVal * 0.72)})`;
          pqbCtx.fillRect(gx * cell + 2, gy * cell + s * 32 + 1.5, cell - 4, 29);
          pqbCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
          pqbCtx.fillRect(gx * cell + 4, gy * cell + s * 32 + 3.5, cell - 8, 25);
          pqrCtx.fillRect(gx * cell + 2.5, gy * cell + s * 32 + 2, cell - 5, 28);
          pqCtx.fillStyle = 'rgba(28, 14, 6, 0.25)';
          pqCtx.fillRect(gx * cell + 4, gy * cell + s * 32 + 8, cell - 8, 1.3);
          pqCtx.fillRect(gx * cell + 4, gy * cell + s * 32 + 16, cell - 8, 1.2);
          pqCtx.fillRect(gx * cell + 4, gy * cell + s * 32 + 23, cell - 8, 1.3);
          pqCtx.fillStyle = 'rgba(225, 175, 110, 0.08)';
          pqCtx.fillRect(gx * cell + 3, gy * cell + s * 32 + 2, cell - 6, 1.5);
        } else {
          pqCtx.fillRect(gx * cell + s * 32 + 2, gy * cell + 2.5, 28, cell - 5);
          pqbCtx.fillStyle = `rgb(${Math.round(hVal * 0.72)}, ${Math.round(hVal * 0.72)}, ${Math.round(hVal * 0.72)})`;
          pqbCtx.fillRect(gx * cell + s * 32 + 1.5, gy * cell + 2, 29, cell - 4);
          pqbCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
          pqbCtx.fillRect(gx * cell + s * 32 + 3.5, gy * cell + 4, 25, cell - 8);
          pqrCtx.fillRect(gx * cell + s * 32 + 2, gy * cell + 2.5, 28, cell - 5);
          pqCtx.fillStyle = 'rgba(28, 14, 6, 0.25)';
          pqCtx.fillRect(gx * cell + s * 32 + 8, gy * cell + 4, 1.3, cell - 8);
          pqCtx.fillRect(gx * cell + s * 32 + 16, gy * cell + 4, 1.2, cell - 8);
          pqCtx.fillRect(gx * cell + s * 32 + 23, gy * cell + 4, 1.3, cell - 8);
          pqCtx.fillStyle = 'rgba(225, 175, 110, 0.08)';
          pqCtx.fillRect(gx * cell + s * 32 + 2, gy * cell + 3, 1.5, cell - 6);
        }
      }
    }
  }

  // 3. x512 Attic / Upper Rough-Sawn Timber Plank Pack (Albedo + Height + Normal + Roughness)
  const [apCanvas, apCtx] = makeCanvas(512, 512);
  const [apbCanvas, apbCtx] = makeCanvas(512, 512);
  const [aprCanvas, aprCtx] = makeCanvas(512, 512);
  apCtx.fillStyle = '#20150d';
  apCtx.fillRect(0, 0, 512, 512);
  apbCtx.fillStyle = '#242424';
  apbCtx.fillRect(0, 0, 512, 512);
  aprCtx.fillStyle = '#dcdcdc';
  aprCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) {
    const y = i * (512 / 8);
    const h = 512 / 8 - 4;
    const base = 60 + ((i * 19) % 24);
    apCtx.fillStyle = `rgb(${base + 24}, ${base + 3}, ${base - 14})`;
    apCtx.fillRect(0, y + 2, 512, h);
    const hVal = 154 + (i % 3) * 18;
    apbCtx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
    apbCtx.fillRect(0, y + 2, 512, h);
    const rVal = 128 + ((i * 17) % 48);
    aprCtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
    aprCtx.fillRect(0, y + 2, 512, h);

    // Timber knots + cathedral grain arcs
    const kx = 80 + ((i * 137) % 340);
    const ky = y + h * 0.5;
    apCtx.strokeStyle = 'rgba(20,12,8,0.45)';
    apCtx.lineWidth = 2;
    apCtx.beginPath();
    apCtx.ellipse(kx, ky, 18, 9, 0.1, 0, Math.PI * 2);
    apCtx.stroke();
    apCtx.beginPath();
    apCtx.ellipse(kx, ky, 32, 14, 0.08, 0, Math.PI * 2);
    apCtx.stroke();
    apbCtx.strokeStyle = 'rgba(95,95,95,0.45)';
    apbCtx.lineWidth = 2;
    apbCtx.beginPath();
    apbCtx.ellipse(kx, ky, 18, 9, 0.1, 0, Math.PI * 2);
    apbCtx.stroke();

    for (let g = 0; g < 12; g++) {
      apCtx.fillStyle = g % 2 === 0 ? 'rgba(24, 14, 8, 0.24)' : 'rgba(130, 92, 56, 0.12)';
      apCtx.fillRect(0, y + 5 + g * 4.7, 512, 1.2);
      apbCtx.fillStyle = g % 2 === 0 ? 'rgba(110, 110, 110, 0.2)' : 'rgba(195, 195, 195, 0.14)';
      apbCtx.fillRect(0, y + 5 + g * 4.7, 512, 1.1);
    }
  }

  // 4. x512 Warm Aged Plaster + Deep Walnut Paneled Wainscoting
  const [wpCanvas, wpCtx] = makeCanvas(512, 512);
  const [wpbCanvas, wpbCtx] = makeCanvas(512, 512);
  const plasterGrad = wpCtx.createLinearGradient(0, 0, 0, 370);
  plasterGrad.addColorStop(0, '#7d7567');
  plasterGrad.addColorStop(0.28, '#9e9585');
  plasterGrad.addColorStop(1, '#948b7c');
  wpCtx.fillStyle = plasterGrad;
  wpCtx.fillRect(0, 0, 512, 370);
  wpbCtx.fillStyle = '#8a8a8a';
  wpbCtx.fillRect(0, 0, 512, 512);

  for (let p = 0; p < 56; p++) {
    const px = (p * 109) % 512;
    const py = (p * 79) % 350;
    const rad = 36 + (p % 4) * 14;
    const g = wpCtx.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, p % 2 === 0 ? 'rgba(60, 52, 42, 0.055)' : 'rgba(240, 232, 216, 0.05)');
    g.addColorStop(1, 'rgba(150, 140, 125, 0)');
    wpCtx.fillStyle = g;
    wpCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }
  const topGrad = wpCtx.createLinearGradient(0, 0, 0, 95);
  topGrad.addColorStop(0, 'rgba(18, 15, 12, 0.36)');
  topGrad.addColorStop(1, 'rgba(18, 15, 12, 0)');
  wpCtx.fillStyle = topGrad;
  wpCtx.fillRect(0, 0, 512, 95);

  wpCtx.fillStyle = '#332013';
  wpCtx.fillRect(0, 366, 512, 16);
  wpCtx.fillStyle = '#24160d';
  wpCtx.fillRect(0, 382, 512, 130);
  wpbCtx.fillStyle = '#d8d8d8';
  wpbCtx.fillRect(0, 366, 512, 14);
  for (let x = 16; x < 512; x += 64) {
    wpCtx.strokeStyle = '#472d1b';
    wpCtx.lineWidth = 3;
    wpCtx.strokeRect(x, 398, 40, 96);
    wpbCtx.strokeStyle = '#555555';
    wpbCtx.lineWidth = 3;
    wpbCtx.strokeRect(x, 398, 40, 96);
  }

  // 5. x512 Coffered Timber & Plaster Ceiling (+ Height + Normal + Roughness Map)
  const [cCanvas, cCtx] = makeCanvas(512, 512);
  const [ceibCanvas, ceibCtx] = makeCanvas(512, 512);
  const [ceirCanvas, ceirCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#2e1d12';
  cCtx.fillRect(0, 0, 512, 512);
  ceibCtx.fillStyle = '#dedede';
  ceibCtx.fillRect(0, 0, 512, 512);
  ceirCtx.fillStyle = '#929292';
  ceirCtx.fillRect(0, 0, 512, 512);
  cCtx.fillStyle = '#4a3220';
  cCtx.fillRect(28, 28, 456, 456);
  ceibCtx.fillStyle = '#787878';
  ceibCtx.fillRect(28, 28, 456, 456);
  ceirCtx.fillStyle = '#b4b4b4';
  ceirCtx.fillRect(28, 28, 456, 456);
  cCtx.strokeStyle = '#1b1008';
  cCtx.lineWidth = 14;
  cCtx.strokeRect(22, 22, 468, 468);
  ceibCtx.strokeStyle = '#383838';
  ceibCtx.lineWidth = 14;
  ceibCtx.strokeRect(22, 22, 468, 468);
  ceirCtx.strokeStyle = '#e0e0e0';
  ceirCtx.lineWidth = 14;
  ceirCtx.strokeRect(22, 22, 468, 468);
  cCtx.strokeStyle = '#62442c';
  cCtx.lineWidth = 4;
  cCtx.strokeRect(48, 48, 416, 416);
  ceibCtx.strokeStyle = '#b8b8b8';
  ceibCtx.lineWidth = 4;
  ceibCtx.strokeRect(48, 48, 416, 416);
  for (let y = 52; y < 460; y += 22) {
    cCtx.fillStyle = 'rgba(20, 10, 5, 0.24)';
    cCtx.fillRect(52, y, 408, 2);
    ceibCtx.fillStyle = 'rgba(42, 42, 42, 0.42)';
    ceibCtx.fillRect(52, y, 408, 2.5);
    ceirCtx.fillStyle = 'rgba(230, 230, 230, 0.45)';
    ceirCtx.fillRect(52, y, 408, 2.5);
  }

  // 6. x512 Kitchen Polished Slate & Warm Travertine Tile Pack (Albedo + Height + Normal + Roughness)
  const [tCanvas, tCtx] = makeCanvas(512, 512);
  const [tbCanvas, tbCtx] = makeCanvas(512, 512);
  const [trCanvas, trCtx] = makeCanvas(512, 512);
  tCtx.fillStyle = '#121210';
  tCtx.fillRect(0, 0, 512, 512);
  tbCtx.fillStyle = '#222222';
  tbCtx.fillRect(0, 0, 512, 512);
  trCtx.fillStyle = '#dadada';
  trCtx.fillRect(0, 0, 512, 512);
  const tileSize = 128;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const dark = (tx + ty) % 2 === 0;
      const sx = tx * tileSize + 3;
      const sy = ty * tileSize + 3;
      const sw = tileSize - 6;
      tCtx.fillStyle = dark ? '#252829' : '#7f7565';
      tCtx.fillRect(sx, sy, sw, sw);
      tbCtx.fillStyle = '#d4d4d4';
      tbCtx.fillRect(sx, sy, sw, sw);
      trCtx.fillStyle = dark ? '#343434' : '#4a4a4a';
      trCtx.fillRect(sx, sy, sw, sw);
      // Natural mineral veining
      tCtx.strokeStyle = dark ? 'rgba(110,118,116,0.24)' : 'rgba(42,36,28,0.22)';
      tCtx.lineWidth = 2;
      tCtx.beginPath();
      tCtx.moveTo(tx * tileSize + 15, ty * tileSize + 20);
      tCtx.bezierCurveTo(
        tx * tileSize + 52,
        ty * tileSize + 44,
        tx * tileSize + 64,
        ty * tileSize + 86,
        tx * tileSize + 104,
        ty * tileSize + 108,
      );
      tCtx.stroke();
      tCtx.strokeStyle = dark ? 'rgba(20,22,24,0.35)' : 'rgba(220,210,192,0.25)';
      tCtx.lineWidth = 1.5;
      tCtx.strokeRect(sx + 1, sy + 1, sw - 2, sw - 2);
    }
  }

  // 7. x512 Brick Hearth & Chimney Tile Pack
  const [brCanvas, brCtx] = makeCanvas(512, 512);
  const [brbCanvas, brbCtx] = makeCanvas(512, 512);
  brCtx.fillStyle = '#292421';
  brCtx.fillRect(0, 0, 512, 512);
  brbCtx.fillStyle = '#323232';
  brbCtx.fillRect(0, 0, 512, 512);
  const rows = 12;
  const rowH = 512 / rows;
  const cols = 6;
  const colW = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + off + 3;
      const by = r * rowH + 3;
      const red = 82 + ((r * 13 + c * 19) % 30);
      brCtx.fillStyle = `rgb(${red}, ${Math.floor(red * 0.46)}, ${Math.floor(red * 0.34)})`;
      brCtx.fillRect(bx, by, colW - 6, rowH - 6);
      const hv = 165 + ((r * c * 7) % 45);
      brbCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      brbCtx.fillRect(bx, by, colW - 6, rowH - 6);
    }
  }

  // 8. x512 Cobblestone Porch Path Tile Pack
  const [cbCanvas, cbCtx] = makeCanvas(512, 512);
  const [cbbCanvas, cbbCtx] = makeCanvas(512, 512);
  cbCtx.fillStyle = '#1b1f1c';
  cbCtx.fillRect(0, 0, 512, 512);
  cbbCtx.fillStyle = '#303030';
  cbbCtx.fillRect(0, 0, 512, 512);
  for (let ry = 0; ry < 8; ry++) {
    const off = (ry % 2) * 32;
    for (let rx = -1; rx < 8; rx++) {
      const sx = rx * 64 + off + 4;
      const sy = ry * 64 + 4;
      const g = 62 + ((rx * 17 + ry * 29) % 25);
      cbCtx.fillStyle = `rgb(${g}, ${g + 4}, ${g + 2})`;
      cbCtx.beginPath();
      cbCtx.roundRect(sx, sy, 54, 54, 10);
      cbCtx.fill();
      const hv = 160 + ((rx * 11) % 40);
      cbbCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
      cbbCtx.beginPath();
      cbbCtx.roundRect(sx, sy, 54, 54, 10);
      cbbCtx.fill();
    }
  }

  // 9. x512 Woven Persian Rug Tile Map
  const [rgCanvas, rgCtx] = makeCanvas(512, 512);
  rgCtx.fillStyle = '#521a1a';
  rgCtx.fillRect(0, 0, 512, 512);
  rgCtx.strokeStyle = '#a88442';
  rgCtx.lineWidth = 16;
  rgCtx.strokeRect(24, 24, 464, 464);
  rgCtx.strokeStyle = '#252e3a';
  rgCtx.lineWidth = 10;
  rgCtx.strokeRect(48, 48, 416, 416);
  rgCtx.strokeStyle = '#bd974e';
  rgCtx.lineWidth = 4;
  rgCtx.strokeRect(66, 66, 380, 380);
  rgCtx.fillStyle = '#232b36';
  rgCtx.beginPath();
  rgCtx.moveTo(256, 120);
  rgCtx.lineTo(356, 256);
  rgCtx.lineTo(256, 392);
  rgCtx.lineTo(156, 256);
  rgCtx.closePath();
  rgCtx.fill();
  rgCtx.strokeStyle = '#cca554';
  rgCtx.lineWidth = 5;
  rgCtx.stroke();
  for (let wy = 0; wy < 512; wy += 4) {
    rgCtx.fillStyle = wy % 8 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,235,195,0.04)';
    rgCtx.fillRect(0, wy, 512, 1.5);
  }

  // 10. x512 Staircase Carpet Runner Map
  const [srCanvas, srCtx] = makeCanvas(512, 512);
  srCtx.fillStyle = '#561b1b';
  srCtx.fillRect(0, 0, 512, 512);
  srCtx.fillStyle = '#c29a48';
  srCtx.fillRect(28, 0, 20, 512);
  srCtx.fillRect(464, 0, 20, 512);
  srCtx.fillStyle = '#2e1010';
  srCtx.fillRect(64, 0, 12, 512);
  srCtx.fillRect(436, 0, 12, 512);
  for (let wy = 0; wy < 512; wy += 6) {
    srCtx.fillStyle = 'rgba(0,0,0,0.12)';
    srCtx.fillRect(0, wy, 512, 2);
  }

  // 11. x512 Atmospheric Window Glass Map (diagonal rain/specular streaks)
  const [wgCanvas, wgCtx] = makeCanvas(512, 512);
  wgCtx.clearRect(0, 0, 512, 512);
  wgCtx.fillStyle = 'rgba(182, 208, 236, 0.13)';
  wgCtx.fillRect(0, 0, 512, 512);
  wgCtx.strokeStyle = 'rgba(240, 248, 255, 0.36)';
  for (let i = -512; i < 1024; i += 36) {
    wgCtx.lineWidth = i % 72 === 0 ? 3.2 : 1.5;
    wgCtx.beginPath();
    wgCtx.moveTo(i, 0);
    wgCtx.lineTo(i - 256, 512);
    wgCtx.stroke();
  }
  const edgeGrad = wgCtx.createRadialGradient(256, 256, 120, 256, 256, 330);
  edgeGrad.addColorStop(0, 'rgba(200, 220, 240, 0)');
  edgeGrad.addColorStop(1, 'rgba(200, 220, 240, 0.22)');
  wgCtx.fillStyle = edgeGrad;
  wgCtx.fillRect(0, 0, 512, 512);

  // 12. x512 Glowing Leaded Ceiling Skylight Texture
  const [skCanvas, skCtx] = makeCanvas(512, 512);
  const skGrad = skCtx.createRadialGradient(256, 256, 18, 256, 256, 325);
  skGrad.addColorStop(0, '#fff7e4');
  skGrad.addColorStop(0.55, '#e2d7be');
  skGrad.addColorStop(1, '#787266');
  skCtx.fillStyle = skGrad;
  skCtx.fillRect(0, 0, 512, 512);
  skCtx.strokeStyle = '#241c17';
  skCtx.lineWidth = 7;
  for (let g = 0; g <= 512; g += 64) {
    skCtx.beginPath();
    skCtx.moveTo(g, 0);
    skCtx.lineTo(g, 512);
    skCtx.moveTo(0, g);
    skCtx.lineTo(512, g);
    skCtx.stroke();
  }
  skCtx.strokeStyle = 'rgba(255, 248, 228, 0.25)';
  skCtx.lineWidth = 2;
  for (let gy = 0; gy < 512; gy += 64) {
    for (let gx = 0; gx < 512; gx += 64) {
      skCtx.strokeRect(gx + 6, gy + 6, 52, 52);
    }
  }

  // 13. Volumetric Window Light Shaft & Soft Floor Pool Maps
  const [lsCanvas, lsCtx] = makeCanvas(256, 512);
  const lsGrad = lsCtx.createLinearGradient(0, 0, 0, 512);
  lsGrad.addColorStop(0, 'rgba(222, 234, 252, 0.18)');
  lsGrad.addColorStop(0.65, 'rgba(218, 230, 248, 0.06)');
  lsGrad.addColorStop(1, 'rgba(218, 230, 248, 0)');
  lsCtx.fillStyle = lsGrad;
  lsCtx.fillRect(0, 0, 256, 512);

  const [lpCanvas, lpCtx] = makeCanvas(512, 512);
  const lpGrad = lpCtx.createRadialGradient(256, 256, 20, 256, 256, 240);
  lpGrad.addColorStop(0, 'rgba(228, 236, 248, 0.15)');
  lpGrad.addColorStop(0.6, 'rgba(214, 224, 240, 0.05)');
  lpGrad.addColorStop(1, 'rgba(200, 215, 240, 0)');
  lpCtx.fillStyle = lpGrad;
  lpCtx.fillRect(0, 0, 512, 512);

  // 14. x512 Moonlit Twilight Sky Dome Gradient
  const [sdmCanvas, sdmCtx] = makeCanvas(512, 512);
  const skyG = sdmCtx.createLinearGradient(0, 0, 0, 512);
  skyG.addColorStop(0.0, '#101b2c');
  skyG.addColorStop(0.32, '#2d4666');
  skyG.addColorStop(0.48, '#8ea9c7');
  skyG.addColorStop(0.58, '#d4e2ef');
  skyG.addColorStop(0.67, '#647b8c');
  skyG.addColorStop(0.76, '#1a2328');
  skyG.addColorStop(1.0, '#0a0e10');
  sdmCtx.fillStyle = skyG;
  sdmCtx.fillRect(0, 0, 512, 512);
  const moonG = sdmCtx.createRadialGradient(140, 236, 8, 140, 236, 78);
  moonG.addColorStop(0, 'rgba(255, 252, 240, 0.96)');
  moonG.addColorStop(0.35, 'rgba(225, 236, 250, 0.5)');
  moonG.addColorStop(1, 'rgba(180, 200, 230, 0)');
  sdmCtx.fillStyle = moonG;
  sdmCtx.fillRect(58, 152, 168, 168);

  // 15. x512 Dark Walnut Furniture Wood (+ Height + Normal + Roughness)
  const [dwCanvas, dwCtx] = makeCanvas(512, 512);
  const [dwbCanvas, dwbCtx] = makeCanvas(512, 512);
  const [dwrCanvas, dwrCtx] = makeCanvas(512, 512);
  dwCtx.fillStyle = '#3b2416';
  dwCtx.fillRect(0, 0, 512, 512);
  dwbCtx.fillStyle = '#909090';
  dwbCtx.fillRect(0, 0, 512, 512);
  dwrCtx.fillStyle = '#848484';
  dwrCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    dwCtx.fillStyle = y % 6 === 0 ? 'rgba(15, 9, 5, 0.28)' : 'rgba(84, 52, 31, 0.18)';
    dwCtx.fillRect(0, y, 512, 2);
    dwbCtx.fillStyle = y % 6 === 0 ? 'rgba(60, 60, 60, 0.28)' : 'rgba(205, 205, 205, 0.18)';
    dwbCtx.fillRect(0, y, 512, 2);
    dwrCtx.fillStyle = y % 6 === 0 ? 'rgba(150, 150, 150, 0.2)' : 'rgba(92, 92, 92, 0.2)';
    dwrCtx.fillRect(0, y, 512, 2);
  }

  // 16. x512 Grandfather Clock Dial Face
  const [cfCanvas, cfCtx] = makeCanvas(512, 512);
  cfCtx.fillStyle = '#d9ceb5';
  cfCtx.beginPath();
  cfCtx.arc(256, 256, 240, 0, Math.PI * 2);
  cfCtx.fill();
  cfCtx.strokeStyle = '#2a1d12';
  cfCtx.lineWidth = 14;
  cfCtx.stroke();
  cfCtx.strokeStyle = '#8f6b32';
  cfCtx.lineWidth = 4;
  cfCtx.beginPath();
  cfCtx.arc(256, 256, 214, 0, Math.PI * 2);
  cfCtx.stroke();
  cfCtx.fillStyle = '#1b1612';
  cfCtx.font = 'bold 42px Georgia, serif';
  cfCtx.textAlign = 'center';
  cfCtx.textBaseline = 'middle';
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    cfCtx.fillText(numerals[i], 256 + Math.cos(a) * 180, 256 + Math.sin(a) * 180);
  }
  cfCtx.strokeStyle = '#111';
  cfCtx.lineWidth = 10;
  cfCtx.beginPath();
  cfCtx.moveTo(256, 256);
  cfCtx.lineTo(256, 124);
  cfCtx.moveTo(256, 256);
  cfCtx.lineTo(350, 290);
  cfCtx.stroke();

  // 17. Radial Contact Shadow Disc
  const [csCanvas, csCtx] = makeCanvas(256, 256);
  const csGrad = csCtx.createRadialGradient(128, 128, 8, 128, 128, 120);
  csGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  csGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
  csGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 256, 256);

  // 18. x512 Item Map: Vintage Bottle Label ("ELIXIR IV")
  const [blCanvas, blCtx] = makeCanvas(512, 256);
  blCtx.fillStyle = '#d4c39f';
  blCtx.fillRect(0, 0, 512, 256);
  blCtx.strokeStyle = '#3b2516';
  blCtx.lineWidth = 10;
  blCtx.strokeRect(14, 14, 484, 228);
  blCtx.fillStyle = '#2e1612';
  blCtx.font = 'bold 52px Georgia, serif';
  blCtx.textAlign = 'center';
  blCtx.fillText('ELIXIR IV', 256, 112);
  blCtx.font = '28px Georgia, serif';
  blCtx.fillText('NIGHTSHADE TONIC', 256, 176);

  // 19. x512 Item Map: Attic Crate Stencil
  const [crCanvas, crCtx] = makeCanvas(512, 512);
  crCtx.fillStyle = '#47301e';
  crCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 84) {
    crCtx.fillStyle = '#24160c';
    crCtx.fillRect(0, y, 512, 6);
  }
  crCtx.fillStyle = 'rgba(220, 200, 165, 0.48)';
  crCtx.font = 'bold 56px monospace';
  crCtx.textAlign = 'center';
  crCtx.fillText('ATTIC', 256, 230);
  crCtx.font = 'bold 40px monospace';
  crCtx.fillText('KEEP OUT', 256, 300);

  // 20. x512 Item Map: Iron Safe Combination Dial
  const [sdCanvas, sdCtx] = makeCanvas(512, 512);
  sdCtx.fillStyle = '#1c1f24';
  sdCtx.beginPath();
  sdCtx.arc(256, 256, 248, 0, Math.PI * 2);
  sdCtx.fill();
  sdCtx.strokeStyle = '#cba14b';
  sdCtx.lineWidth = 16;
  sdCtx.stroke();
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const r1 = i % 5 === 0 ? 172 : 196;
    sdCtx.strokeStyle = '#e6decb';
    sdCtx.lineWidth = i % 5 === 0 ? 5 : 2.5;
    sdCtx.beginPath();
    sdCtx.moveTo(256 + Math.cos(a) * r1, 256 + Math.sin(a) * r1);
    sdCtx.lineTo(256 + Math.cos(a) * 224, 256 + Math.sin(a) * 224);
    sdCtx.stroke();
  }

  // 21. x512 Item Map: Knurled Rubber Grip Bump
  const [tgCanvas, tgCtx] = makeCanvas(512, 512);
  tgCtx.fillStyle = '#707070';
  tgCtx.fillRect(0, 0, 512, 512);
  tgCtx.strokeStyle = '#d8d8d8';
  tgCtx.lineWidth = 6;
  for (let i = -512; i < 1024; i += 32) {
    tgCtx.beginPath();
    tgCtx.moveTo(i, 0);
    tgCtx.lineTo(i + 512, 512);
    tgCtx.moveTo(i + 512, 0);
    tgCtx.lineTo(i, 512);
    tgCtx.stroke();
  }

  // 22. x512 Item Map: Brushed & Pitted Antique Metal Bump
  const [mbCanvas, mbCtx] = makeCanvas(512, 512);
  mbCtx.fillStyle = '#888888';
  mbCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    mbCtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
    mbCtx.fillRect(0, y, 512, 1.5);
  }
  for (let p = 0; p < 84; p++) {
    mbCtx.fillStyle = 'rgba(25,25,25,0.45)';
    mbCtx.fillRect((p * 73) % 496, (p * 109) % 496, 5, 5);
  }

  // 23. x512 Book Spines Row Map
  const [bsCanvas, bsCtx] = makeCanvas(512, 256);
  bsCtx.fillStyle = '#18110c';
  bsCtx.fillRect(0, 0, 512, 256);
  const spineColors = ['#521d1a', '#1e3528', '#262b40', '#4a351e', '#3d212e', '#2d2d29'];
  let bx = 4;
  let bi = 0;
  while (bx < 504) {
    const bw = 30 + ((bi * 13) % 22);
    const bh = 196 + ((bi * 21) % 52);
    const by = 256 - bh;
    bsCtx.fillStyle = spineColors[bi % spineColors.length];
    bsCtx.fillRect(bx, by, bw - 4, bh);
    bsCtx.fillStyle = '#c49b45';
    bsCtx.fillRect(bx + 2, by + 22, bw - 8, 7);
    bsCtx.fillRect(bx + 2, by + bh - 30, bw - 8, 5);
    bx += bw;
    bi++;
  }

  // 24. Haunted Victorian Oil Portraits (512x640)
  const portraitMaps = [0, 1, 2].map((variant) => {
    const [pCanvas, pCtx] = makeCanvas(512, 640);
    const bg = pCtx.createRadialGradient(256, 240, 40, 256, 320, 420);
    bg.addColorStop(0, variant === 0 ? '#3a2b26' : variant === 1 ? '#222d33' : '#2f222a');
    bg.addColorStop(1, '#0d0c0c');
    pCtx.fillStyle = bg;
    pCtx.fillRect(0, 0, 512, 640);

    if (variant === 1) {
      pCtx.fillStyle = '#b9c6db';
      pCtx.beginPath();
      pCtx.arc(370, 144, 52, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = '#111417';
      pCtx.beginPath();
      pCtx.moveTo(90, 580);
      pCtx.lineTo(90, 330);
      pCtx.lineTo(256, 210);
      pCtx.lineTo(422, 330);
      pCtx.lineTo(422, 580);
      pCtx.closePath();
      pCtx.fill();
      pCtx.fillStyle = '#c97832';
      pCtx.fillRect(184, 380, 48, 68);
      pCtx.fillRect(280, 380, 48, 68);
    } else {
      pCtx.fillStyle = '#171312';
      pCtx.beginPath();
      pCtx.ellipse(256, 570, 144, 190, 0, Math.PI, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = '#9c8f7e';
      pCtx.beginPath();
      pCtx.ellipse(256, 264, 68, 88, 0, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = '#120d0c';
      pCtx.beginPath();
      pCtx.arc(228, 248, 12, 0, Math.PI * 2);
      pCtx.arc(284, 248, 12, 0, Math.PI * 2);
      pCtx.fill();
      pCtx.fillStyle = variant === 0 ? '#d98a36' : '#d6ceb8';
      pCtx.beginPath();
      pCtx.arc(228, 248, 4, 0, Math.PI * 2);
      pCtx.arc(284, 248, 4, 0, Math.PI * 2);
      pCtx.fill();
    }
    return finalizeTexture(pCanvas, true, aniso, 1, 1);
  });

  // 25. Foyer Wall Diegetic Blueprint Map (512x384)
  const [bpCanvas, bpCtx] = makeCanvas(512, 384);
  bpCtx.fillStyle = '#cfc09f';
  bpCtx.fillRect(0, 0, 512, 384);
  bpCtx.strokeStyle = '#3b2c1e';
  bpCtx.lineWidth = 4;
  bpCtx.strokeRect(20, 20, 472, 344);
  bpCtx.strokeStyle = '#4a3828';
  bpCtx.lineWidth = 3;
  bpCtx.strokeRect(45, 70, 200, 240);
  bpCtx.strokeRect(45, 70, 65, 115);
  bpCtx.strokeRect(45, 185, 65, 125);
  bpCtx.strokeRect(180, 70, 65, 115);
  bpCtx.strokeRect(180, 185, 65, 125);
  bpCtx.strokeRect(270, 70, 200, 240);
  bpCtx.strokeRect(270, 70, 65, 240);
  bpCtx.strokeRect(405, 70, 65, 240);
  bpCtx.fillStyle = '#3b2416';
  bpCtx.font = 'bold 20px Georgia, serif';
  bpCtx.fillText('MANOR FLOORPLAN [TAB]', 120, 48);

  const atticNormalFallback = heightToNormalTexture(apbCanvas, 1.9, aniso, 1, 1);
  const wallpaperNormalFallback = heightToNormalTexture(wpbCanvas, 1.5, aniso, 1, 1);
  const tileNormalFallback = heightToNormalTexture(tbCanvas, 2.0, aniso, 4, 5.5);
  const brickNormalFallback = heightToNormalTexture(brbCanvas, 2.0, aniso, 1, 1);

  const atticRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_1hxigw1hxigw1hxi_2_dcfa6aa0.jpeg',
    apCanvas,
    aniso,
    {
      normalStrength: 2.5,
      normalFallback: atticNormalFallback,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.62,
      roughMax: 0.92,
    },
  );
  const wallpaperRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_1hxigw1hxigw1hxi_3de19a91.jpeg',
    wpCanvas,
    aniso,
    {
      normalStrength: 1.75,
      normalFallback: wallpaperNormalFallback,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.66,
      roughMax: 0.90,
    },
  );
  const wainscotRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_2z6iqo2z6iqo2z6i_3_8b892046.jpeg',
    dwCanvas,
    aniso,
    {
      normalStrength: 2.75,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.34,
      roughMax: 0.80,
    },
  );
  const plasterRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_2z6iqo2z6iqo2z6i_a830ee77.jpeg',
    wpCanvas,
    aniso,
    {
      normalStrength: 2.1,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.70,
      roughMax: 0.94,
    },
  );
  const tileRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_1hxigw1hxigw1hxi_3_30745e02.jpeg',
    tCanvas,
    aniso,
    {
      repeatX: 4,
      repeatY: 5.5,
      normalStrength: 2.55,
      normalFallback: tileNormalFallback,
      heightMode: 'tile_grout',
      generateHeight: true,
      generateRough: true,
      roughMin: 0.22,
      roughMax: 0.88,
    },
  );
  const brickRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_2z6iqo2z6iqo2z6i_4_30a0300f.jpeg',
    brCanvas,
    aniso,
    {
      normalStrength: 3.0,
      normalFallback: brickNormalFallback,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.72,
      roughMax: 0.95,
    },
  );
  const persianRugRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_1hxigw1hxigw1hxi_4_014331fe.jpeg',
    rgCanvas,
    aniso,
    {
      clamp: true,
      normalStrength: 1.95,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.78,
      roughMax: 0.96,
    },
  );
  const bookSpinesRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_xjrhycxjrhycxjrh_72d93834.jpeg',
    bsCanvas,
    aniso,
    {
      clamp: true,
      normalStrength: 2.25,
      generateRough: true,
      roughMin: 0.42,
      roughMax: 0.86,
    },
  );
  const crateRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_xjrhycxjrhycxjrh_3_cf4eb5db.jpeg',
    crCanvas,
    aniso,
    {
      clamp: true,
      normalStrength: 2.35,
      generateRough: true,
      roughMin: 0.68,
      roughMax: 0.94,
    },
  );
  const blueprintRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_xjrhycxjrhycxjrh_4_9f397d79.jpeg',
    bpCanvas,
    aniso,
    {
      clamp: true,
      normalStrength: 1.4,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.66,
      roughMax: 0.88,
    },
  );
  const beeswaxRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_gtv4l5gtv4l5gtv4_c697de2f.jpeg',
    dwCanvas,
    aniso,
    {
      normalStrength: 1.7,
      generateRough: true,
      roughMin: 0.34,
      roughMax: 0.62,
    },
  );
  const ironRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_gtv4l5gtv4l5gtv4_2_25b87631.jpeg',
    mbCanvas,
    aniso,
    {
      repeatX: 2,
      repeatY: 2,
      cropRect: { syRatio: 0.01, shRatio: 0.47 },
      normalStrength: 2.75,
      generateRough: true,
      roughMin: 0.28,
      roughMax: 0.72,
    },
  );
  const brassRes = loadImageBackedCanvasTexture(
    '/assets/aistudio/Gemini_Generated_Image_gtv4l5gtv4l5gtv4_2_25b87631.jpeg',
    dwCanvas,
    aniso,
    {
      cropRect: { syRatio: 0.52, shRatio: 0.47 },
      normalStrength: 2.05,
      generateRough: true,
      roughMin: 0.18,
      roughMax: 0.64,
    },
  );
  const velvetDamaskRes = loadImageBackedCanvasTexture(
    '/src/assets/images/tex_velvet_damask_rug_1796827022667.jpg',
    rgCanvas,
    aniso,
    {
      repeatX: 2,
      repeatY: 2,
      normalStrength: 2.1,
      generateHeight: true,
      generateRough: true,
      roughMin: 0.74,
      roughMax: 0.96,
    },
  );
  const walnutGrainRes = loadImageBackedCanvasTexture(
    '/src/assets/images/tex_walnut_furniture_grain_1796827022693.jpg',
    dwCanvas,
    aniso,
    {
      normalStrength: 1.75,
      generateRough: true,
      roughMin: 0.42,
      roughMax: 0.78,
    },
  );
  const candleFlameMap = loadCandleFlameTexture(
    '/assets/aistudio/Gemini_Generated_Image_gtv4l5gtv4l5gtv4_9640672d.png',
    aniso,
  );

  const plasterTiers = createWallPlasterTiers(
    '/assets/aistudio/Gemini_Generated_Image_2z6iqo2z6iqo2z6i_a830ee77.jpeg',
    '/assets/aistudio/Gemini_Generated_Image_2z6iqo2z6iqo2z6i_4_30a0300f.jpeg',
    aniso,
  );

  return {
    woodFloorMap: finalizeTexture(wfCanvas, true, aniso, 5, 5),
    woodFloorBump: finalizeTexture(wbCanvas, false, aniso, 5, 5),
    woodFloorHeight: finalizeTexture(wbCanvas, false, aniso, 5, 5),
    woodFloorNormal: heightToNormalTexture(wbCanvas, 1.55, aniso, 5, 5),
    woodFloorRough: finalizeTexture(wrCanvas, false, aniso, 5, 5),
    parquetFloorMap: finalizeTexture(pqCanvas, true, aniso, 4, 6),
    parquetFloorBump: finalizeTexture(pqbCanvas, false, aniso, 4, 6),
    parquetFloorHeight: finalizeTexture(pqbCanvas, false, aniso, 4, 6),
    parquetFloorNormal: heightToNormalTexture(pqbCanvas, 1.7, aniso, 4, 6),
    parquetFloorRough: finalizeTexture(pqrCanvas, false, aniso, 4, 6),
    atticPlankMap: atticRes.map,
    atticPlankBump: finalizeTexture(apbCanvas, false, aniso, 1, 1),
    atticPlankHeight: atticRes.height!,
    atticPlankNormal: atticRes.normal ?? atticNormalFallback,
    atticPlankRough: atticRes.rough ?? finalizeTexture(aprCanvas, false, aniso, 1, 1),
    wallpaperMap: wallpaperRes.map,
    wallpaperBump: finalizeTexture(wpbCanvas, false, aniso, 1, 1),
    wallpaperHeight: wallpaperRes.height!,
    wallpaperNormal: wallpaperRes.normal ?? wallpaperNormalFallback,
    wallpaperRough: wallpaperRes.rough!,
    wainscotMap: wainscotRes.map,
    wainscotHeight: wainscotRes.height!,
    wainscotNormal: wainscotRes.normal!,
    wainscotRough: wainscotRes.rough!,
    plasterMap: plasterRes.map,
    plasterHeight: plasterRes.height!,
    plasterNormal: plasterRes.normal!,
    plasterRough: plasterRes.rough!,
    ...plasterTiers,
    ceilingMap: finalizeTexture(cCanvas, true, aniso, 4, 4),
    ceilingHeight: finalizeTexture(ceibCanvas, false, aniso, 4, 4),
    ceilingNormal: heightToNormalTexture(ceibCanvas, 2.2, aniso, 4, 4),
    ceilingRough: finalizeTexture(ceirCanvas, false, aniso, 4, 4),
    tileFloorMap: tileRes.map,
    tileFloorBump: finalizeTexture(tbCanvas, false, aniso, 4, 5.5),
    tileFloorHeight: tileRes.height!,
    tileFloorNormal: tileRes.normal ?? tileNormalFallback,
    tileFloorRough: tileRes.rough ?? finalizeTexture(trCanvas, false, aniso, 4, 5.5),
    brickHearthMap: brickRes.map,
    brickHearthBump: finalizeTexture(brbCanvas, false, aniso, 1, 1),
    brickHearthHeight: brickRes.height!,
    brickHearthNormal: brickRes.normal ?? brickNormalFallback,
    brickHearthRough: brickRes.rough!,
    cobblePathMap: finalizeTexture(cbCanvas, true, aniso, 2, 7),
    cobblePathBump: finalizeTexture(cbbCanvas, false, aniso, 2, 7),
    persianRugMap: persianRugRes.map,
    persianRugHeight: persianRugRes.height!,
    persianRugNormal: persianRugRes.normal!,
    persianRugRough: persianRugRes.rough!,
    stairRunnerMap: finalizeTexture(srCanvas, true, aniso, 1, 1),
    windowGlassMap: finalizeTexture(wgCanvas, true, aniso, 1, 1),
    skylightMap: finalizeTexture(skCanvas, true, aniso, 1, 1),
    lightShaftMap: finalizeTexture(lsCanvas, true, 1, 1, 1),
    lightPoolMap: finalizeTexture(lpCanvas, true, 1, 1, 1),
    skyDomeMap: finalizeTexture(sdmCanvas, true, 1, 1, 1),
    darkWoodMap: finalizeTexture(dwCanvas, true, aniso, 1, 1),
    darkWoodNormal: heightToNormalTexture(dwbCanvas, 1.4, aniso, 1, 1),
    darkWoodRough: finalizeTexture(dwrCanvas, false, aniso, 1, 1),
    clockFaceMap: finalizeTexture(cfCanvas, true, aniso, 1, 1),
    contactShadowMap: finalizeTexture(csCanvas, true, 1, 1, 1),
    bottleLabelMap: finalizeTexture(blCanvas, true, aniso, 1, 1),
    crateStencilMap: crateRes.map,
    crateStencilNormal: crateRes.normal!,
    crateStencilRough: crateRes.rough!,
    safeDialMap: finalizeTexture(sdCanvas, true, aniso, 1, 1),
    toolGripBump: finalizeTexture(tgCanvas, false, aniso, 2, 2),
    metalBrushBump: finalizeTexture(mbCanvas, false, aniso, 1, 1),
    bookSpinesMap: bookSpinesRes.map,
    bookSpinesNormal: bookSpinesRes.normal!,
    bookSpinesRough: bookSpinesRes.rough!,
    portraitMaps,
    blueprintMap: blueprintRes.map,
    blueprintHeight: blueprintRes.height!,
    blueprintNormal: blueprintRes.normal!,
    blueprintRough: blueprintRes.rough!,
    beeswaxCandleMap: beeswaxRes.map,
    beeswaxCandleNormal: beeswaxRes.normal!,
    beeswaxCandleRough: beeswaxRes.rough!,
    candleFlameMap,
    wroughtIronMap: ironRes.map,
    wroughtIronNormal: ironRes.normal!,
    wroughtIronRough: ironRes.rough!,
    tarnishedBrassMap: brassRes.map,
    tarnishedBrassNormal: brassRes.normal!,
    tarnishedBrassRough: brassRes.rough!,
    velvetDamaskMap: velvetDamaskRes.map,
    velvetDamaskHeight: velvetDamaskRes.height!,
    velvetDamaskNormal: velvetDamaskRes.normal!,
    velvetDamaskRough: velvetDamaskRes.rough!,
    walnutGrainMap: walnutGrainRes.map,
    walnutGrainNormal: walnutGrainRes.normal!,
    walnutGrainRough: walnutGrainRes.rough!,
    ...(() => {
      const loader = new THREE.TextureLoader();
      const loadRealistic = (url: string, repX = 1, repY = 1) => {
        const tex = loader.load(url);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repX, repY);
        tex.anisotropy = Math.min(8, aniso);
        return tex;
      };
      return {
        grannyNightgownMap: loadRealistic('/src/assets/images/tex_granny_nightgown_1796827317831.jpg', 2, 1),
        grannySkinMap: loadRealistic('/src/assets/images/tex_granny_skin_1796827320040.jpg', 1, 1),
      };
    })(),
  };
}
