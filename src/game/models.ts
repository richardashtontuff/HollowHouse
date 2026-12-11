import * as THREE from 'three';
import { HouseTextures } from './textures';
import { ContainerDef, DoorDef, HidingSpotDef, ItemId } from './types';

export interface GrannyRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
  eyeMat: THREE.MeshStandardMaterial;
  lanternGroup: THREE.Group;
  lanternFlameMat: THREE.MeshStandardMaterial;
}

/**
 * Builds the detailed Grim Granny 3D character model grounded at bottom-center (y = 0),
 * matching the Grim Granny turnaround reference (bloodstained pleated off-white nightgown,
 * hunched forward cervical posture, gaunt wrinkled face, center-parted silver hair & low bun,
 * barefoot legs/feet, exposed forearms/hands, and bloodstained hardwood baseball bat).
 */
export function buildGrannyModel(textures: HouseTextures): GrannyRig {
  const root = new THREE.Group();

  // Soft Ground Contact Shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadowMap,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // Materials driven by generated PBR textures
  const skinMat = new THREE.MeshStandardMaterial({
    map: textures.grannySkinMap,
    color: 0xe3dbd0,
    roughness: 0.72,
    metalness: 0.02,
    bumpMap: textures.toolGripBump,
    bumpScale: 0.008,
  });
  const skinCreaseMat = new THREE.MeshStandardMaterial({
    map: textures.grannySkinMap,
    color: 0x867b6e,
    roughness: 0.88,
    metalness: 0.02,
  });
  const nightgownMat = new THREE.MeshStandardMaterial({
    map: textures.grannyNightgownMap,
    color: 0xf7f1e3,
    roughness: 0.9,
    metalness: 0.02,
    bumpMap: textures.toolGripBump,
    bumpScale: 0.012,
  });
  const nightgownTrimMat = new THREE.MeshStandardMaterial({
    map: textures.grannyNightgownMap,
    color: 0xd6cbb6,
    roughness: 0.92,
    metalness: 0.02,
  });
  const buttonMat = new THREE.MeshStandardMaterial({
    color: 0x261c17,
    roughness: 0.55,
    metalness: 0.2,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xc2c1bc,
    roughness: 0.82,
    metalness: 0.04,
    bumpMap: textures.toolGripBump,
    bumpScale: 0.01,
  });
  const socketMat = new THREE.MeshStandardMaterial({
    color: 0x1a1312,
    roughness: 0.95,
  });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0e4,
    emissive: 0xc2ccd0,
    emissiveIntensity: 1.05,
    roughness: 0.2,
  });
  const batWoodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutGrainMap ?? textures.darkWoodMap,
    color: 0xd4a472,
    roughness: 0.54,
    metalness: 0.06,
  });
  const batBloodMat = new THREE.MeshStandardMaterial({
    color: 0x6b1414,
    roughness: 0.36,
    metalness: 0.05,
  });

  // 1. Barefoot Elderly Legs & Sculpted Bare Feet (grounded cleanly at y = 0)
  const buildBareLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.125, 0.52, 0.01);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.042, 0.45, 12), skinMat);
    shin.position.y = -0.23;
    shin.castShadow = true;

    const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.043, 10, 8), skinMat);
    ankle.position.set(0, -0.46, 0.005);

    const footArch = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.048, 0.2), skinMat);
    footArch.position.set(0, -0.496, 0.055);
    footArch.castShadow = true;

    const forefoot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), skinMat);
    forefoot.scale.set(0.95, 0.45, 1.15);
    forefoot.position.set(0, -0.498, 0.13);

    // Subtle 4 toe ridges per bare foot
    const toeGeo = new THREE.SphereGeometry(0.012, 6, 6);
    for (let t = 0; t < 4; t++) {
      const toe = new THREE.Mesh(toeGeo, skinMat);
      toe.scale.set(0.85, 0.75, 1.35);
      toe.position.set(side * (-0.028 + t * 0.019), -0.506, 0.185 - t * 0.004);
      leg.add(toe);
    }

    leg.add(shin, ankle, footArch, forefoot);
    return leg;
  };

  const legL = buildBareLeg(-1);
  const legR = buildBareLeg(1);
  root.add(legL, legR);

  // 2. Hunched Body Pivot (y = 0.50 -> skirt hem ends mid-calf at ~0.24m)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.5, 0);
  root.add(bodyPivot);

  // Mid-Calf Pleated Bloodstained Nightgown Skirt + Torso (vertex-pleated LatheGeometry)
  const gownPts = [
    new THREE.Vector2(0.285, -0.26), // Frayed stained lower hem (mid-calf)
    new THREE.Vector2(0.272, -0.1),
    new THREE.Vector2(0.252, 0.12),
    new THREE.Vector2(0.232, 0.34), // Waist drape
    new THREE.Vector2(0.244, 0.58), // Ribcage / bust swell
    new THREE.Vector2(0.228, 0.78), // Upper yoke
    new THREE.Vector2(0.19, 0.9), // Shoulder slope
    new THREE.Vector2(0.098, 0.96), // Rounded neckline
  ];
  const gownGeo = new THREE.LatheGeometry(gownPts, 48);
  const posAttr = gownGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const r = Math.hypot(vx, vz);
    if (r > 0.04 && vy < 0.76) {
      const skirtBlend = THREE.MathUtils.clamp((0.76 - vy) / 1.0, 0, 1);
      const angle = Math.atan2(vz, vx);
      const pleatWave = 1 + Math.sin(angle * 16) * 0.045 * skirtBlend;
      posAttr.setX(i, vx * pleatWave);
      posAttr.setZ(i, vz * pleatWave);
    }
  }
  posAttr.needsUpdate = true;
  gownGeo.computeVertexNormals();

  const gownMesh = new THREE.Mesh(gownGeo, nightgownMat);
  gownMesh.scale.set(1.06, 1.0, 0.84);
  gownMesh.castShadow = true;
  gownMesh.receiveShadow = true;
  bodyPivot.add(gownMesh);

  // Front Yoke Seam, Rounded Collar Binding & 3 Small Buttons (matches Front View)
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.015, 8, 20), nightgownTrimMat);
  collarRing.rotation.x = Math.PI / 2 + 0.18;
  collarRing.position.set(0, 0.94, 0.02);
  bodyPivot.add(collarRing);

  const yokeSeam = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.016, 0.03), nightgownTrimMat);
  yokeSeam.position.set(0, 0.8, 0.185);
  bodyPivot.add(yokeSeam);

  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.25, 0.022), nightgownTrimMat);
  placket.position.set(0, 0.82, 0.195);
  placket.rotation.x = -0.14;
  bodyPivot.add(placket);

  const btnGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.01, 10);
  for (let b = 0; b < 3; b++) {
    const btn = new THREE.Mesh(btnGeo, buttonMat);
    btn.rotation.x = Math.PI / 2 - 0.14;
    btn.position.set(0, 0.89 - b * 0.068, 0.198 + b * 0.008);
    bodyPivot.add(btn);
  }

  // Hunched Upper Spine Swell + Forward-Leaning Elderly Neck (matches Side Views)
  const upperBackHunch = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12), nightgownMat);
  upperBackHunch.scale.set(1.15, 0.72, 0.95);
  upperBackHunch.position.set(0, 0.88, -0.02);
  upperBackHunch.castShadow = true;
  bodyPivot.add(upperBackHunch);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.078, 0.21, 12), skinMat);
  neck.position.set(0, 1.0, 0.075);
  neck.rotation.x = 0.44;
  neck.castShadow = true;
  bodyPivot.add(neck);

  // 3. Sculpted Gaunt Head, Deep Facial Loops, Silver Parted Hair & Low Bun
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.09, 0.155);
  bodyPivot.add(headGroup);

  // Elongated Cranium & Gaunt Tapered Jawline
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.145, 22, 18), skinMat);
  cranium.scale.set(0.84, 1.12, 0.96);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), skinMat);
  jaw.scale.set(0.82, 0.98, 0.92);
  jaw.position.set(0, -0.072, 0.032);
  headGroup.add(jaw);

  // Prominent Furrowed Brow Ridge + Glabella Frown Lines
  const browRidge = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.026, 0.045), skinMat);
  browRidge.position.set(0, 0.052, 0.118);
  browRidge.rotation.x = 0.12;
  headGroup.add(browRidge);

  for (const gx of [-0.011, 0.011]) {
    const frown = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.034, 0.018), skinCreaseMat);
    frown.position.set(gx, 0.058, 0.138);
    headGroup.add(frown);
  }

  // Deep Sunken Dark Eye Sockets + Pale Milky Horror Eyes
  const socketGeo = new THREE.SphereGeometry(0.034, 12, 10);
  const eyeGeo = new THREE.SphereGeometry(0.017, 10, 8);
  for (const sx of [-1, 1] as const) {
    const socket = new THREE.Mesh(socketGeo, socketMat);
    socket.scale.set(1.12, 0.85, 0.65);
    socket.position.set(sx * 0.046, 0.026, 0.118);
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(sx * 0.046, 0.026, 0.131);
    headGroup.add(socket, eye);

    // High Zygomatic Cheekbones & Gaunt Cheek Hollows
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
    cheek.scale.set(1.05, 0.72, 0.75);
    cheek.position.set(sx * 0.062, -0.012, 0.104);
    const hollow = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), skinCreaseMat);
    hollow.scale.set(0.85, 1.05, 0.55);
    hollow.position.set(sx * 0.058, -0.048, 0.095);
    headGroup.add(cheek, hollow);

    // Sculpted Ears
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), skinMat);
    ear.scale.set(0.38, 1.15, 0.72);
    ear.position.set(sx * 0.122, -0.004, -0.008);
    ear.rotation.y = sx * 0.22;
    headGroup.add(ear);
  }

  // Aquiline Elderly Nose (Bridge + Slightly Drooping Tip)
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.054, 0.038), skinMat);
  noseBridge.position.set(0, 0.008, 0.138);
  noseBridge.rotation.x = -0.24;
  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), skinMat);
  noseTip.scale.set(0.95, 0.85, 1.2);
  noseTip.position.set(0, -0.018, 0.155);
  headGroup.add(noseBridge, noseTip);

  // Stern Downturned Mouth & Chin Shadow
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.024), socketMat);
  mouth.position.set(0, -0.072, 0.122);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), skinMat);
  chin.scale.set(1.1, 0.78, 0.92);
  chin.position.set(0, -0.11, 0.105);
  headGroup.add(mouth, chin);

  // Center-Parted Silver-Gray Hair Sweeps & Tight Low Twisted Bun (clean hairline above brow & behind ears)
  for (const sx of [-1, 1] as const) {
    const hairTemple = new THREE.Mesh(
      new THREE.SphereGeometry(0.128, 14, 10, 0, Math.PI, 0, Math.PI * 0.48),
      hairMat,
    );
    hairTemple.scale.set(0.76, 1.0, 0.94);
    hairTemple.rotation.z = sx * -0.34;
    hairTemple.rotation.x = -0.35;
    hairTemple.position.set(sx * 0.036, 0.046, -0.022);
    headGroup.add(hairTemple);
  }
  const hairBackCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hairMat,
  );
  hairBackCrown.scale.set(0.84, 1.0, 0.95);
  hairBackCrown.rotation.x = -1.45;
  hairBackCrown.position.set(0, 0.022, -0.032);
  headGroup.add(hairBackCrown);

  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), hairMat);
  hairBun.scale.set(1.06, 0.92, 0.85);
  hairBun.position.set(0, -0.008, -0.165);
  const bunTwist = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.016, 8, 16), hairMat);
  bunTwist.position.set(0, -0.008, -0.172);
  headGroup.add(hairBun, bunTwist);

  // 4. Long-Sleeved Nightgown Arms, Ruffled Cuffs, Bony Forearms & 5-Fingered Hands
  const buildArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.245, 0.87, 0.02);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), nightgownMat);
    shoulderCap.castShadow = true;

    const sleeveUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.054, 0.34, 12), nightgownMat);
    sleeveUpper.position.set(side * 0.02, -0.16, 0.02);
    sleeveUpper.rotation.z = side * 0.1;
    sleeveUpper.castShadow = true;

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.014, 8, 14), nightgownTrimMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.036, -0.325, 0.035);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.19, 10), skinMat);
    forearm.position.set(side * 0.042, -0.41, 0.052);
    forearm.rotation.x = -0.22;
    forearm.castShadow = true;

    // Sculpted Palm + Thumb + 4 Fingers
    const handGroup = new THREE.Group();
    handGroup.position.set(side * 0.044, -0.51, 0.076);
    handGroup.rotation.x = -0.24;

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.072, 0.028), skinMat);
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.009, 0.042, 6), skinMat);
    thumb.position.set(-side * 0.024, -0.018, 0.018);
    thumb.rotation.z = side * 0.45;
    thumb.rotation.x = -0.35;
    handGroup.add(palm, thumb);

    const fingerGeo = new THREE.CylinderGeometry(0.0065, 0.005, 0.046, 6);
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(fingerGeo, skinMat);
      finger.position.set(-0.018 + f * 0.012, -0.052, 0.008);
      finger.rotation.x = side === 1 ? 0.55 : 0.25;
      handGroup.add(finger);
    }

    arm.add(shoulderCap, sleeveUpper, cuff, forearm, handGroup);
    return arm;
  };

  const armL = buildArm(-1);
  const armR = buildArm(1);

  // 5. Blood-Stained Wooden Baseball Bat gripped in Right Hand (matches Front/Side/3-4 Views)
  const batGroup = new THREE.Group();
  batGroup.position.set(0.044, -0.52, 0.095);
  batGroup.rotation.set(Math.PI * 0.34, 0, -0.1);

  const batKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.032, 10), batWoodMat);
  batKnob.position.y = -0.09;
  const batHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.016, 0.26, 10), batWoodMat);
  batHandle.position.y = 0.04;
  const batBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.019, 0.46, 12), batWoodMat);
  batBarrel.position.y = 0.38;
  batBarrel.castShadow = true;
  const batBloodTip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.034, 0.16, 12), batBloodMat);
  batBloodTip.position.y = 0.53;
  const batEndCap = new THREE.Mesh(new THREE.SphereGeometry(0.039, 10, 8), batBloodMat);
  batEndCap.scale.set(1, 0.5, 1);
  batEndCap.position.y = 0.61;

  batGroup.add(batKnob, batHandle, batBarrel, batBloodTip, batEndCap);
  armR.add(batGroup);

  // 6. Eerie Forged-Iron Oil Lantern carried in Left Hand so Granny reads unmistakably in dark halls
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(-0.044, -0.54, 0.11);
  const lanternIronMat = new THREE.MeshStandardMaterial({
    map: textures.wroughtIronMap,
    normalMap: textures.wroughtIronNormal,
    roughnessMap: textures.wroughtIronRough,
    color: 0x3b3f46,
    roughness: 0.85,
    metalness: 0.85,
  });
  const lanternFlameMat = new THREE.MeshStandardMaterial({
    color: 0xffd288,
    emissive: 0xff8a24,
    emissiveIntensity: 2.6,
    roughness: 0.2,
  });
  const handleRing = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.008, 6, 12), lanternIronMat);
  handleRing.position.y = -0.02;
  const lanternCap = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.075, 8), lanternIronMat);
  lanternCap.position.y = -0.085;
  const glassCore = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.15, 10), lanternFlameMat);
  glassCore.position.y = -0.19;
  const lanternBase = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.084, 0.042, 10), lanternIronMat);
  lanternBase.position.y = -0.28;
  for (let s = 0; s < 4; s++) {
    const a = (s / 4) * Math.PI * 2 + Math.PI / 4;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 6), lanternIronMat);
    strut.position.set(Math.cos(a) * 0.068, -0.19, Math.sin(a) * 0.068);
    lanternGroup.add(strut);
  }
  lanternGroup.add(handleRing, lanternCap, glassCore, lanternBase);
  armL.add(lanternGroup);

  bodyPivot.add(armL, armR);
  root.scale.setScalar(1.08);

  return {
    root,
    bodyPivot,
    headGroup,
    armL,
    armR,
    legL,
    legR,
    eyeMat,
    lanternGroup,
    lanternFlameMat,
  };
}

/**
 * Builds composite 3D pickup models for every collectible tool/key/decoy.
 */
export function buildItemMesh(itemId: ItemId, textures?: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const metalBump = textures?.metalBrushBump ?? null;
  const gripBump = textures?.toolGripBump ?? null;
  const brassMap = textures?.tarnishedBrassMap ?? null;
  const brassNormal = textures?.tarnishedBrassNormal ?? null;
  const brassRough = textures?.tarnishedBrassRough ?? null;
  const ironMap = textures?.wroughtIronMap ?? null;
  const ironNormal = textures?.wroughtIronNormal ?? null;
  const ironRough = textures?.wroughtIronRough ?? null;
  const brassMat = new THREE.MeshStandardMaterial({
    map: brassMap,
    normalMap: brassNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: brassRough,
    color: brassMap ? 0xffe4aa : 0xd4a64a,
    roughness: brassRough ? 0.85 : 0.25,
    metalness: 0.88,
    bumpMap: metalBump,
    bumpScale: 0.015,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    map: brassMap,
    normalMap: brassNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: brassRough,
    color: brassMap ? 0xfff0be : 0xf2c94c,
    roughness: brassRough ? 0.68 : 0.18,
    metalness: 0.95,
    bumpMap: metalBump,
    bumpScale: 0.01,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: ironMap,
    normalMap: ironNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: ironRough,
    color: ironMap ? 0xcfd6de : 0x6f7882,
    roughness: ironRough ? 0.92 : 0.48,
    metalness: 0.82,
    bumpMap: metalBump,
    bumpScale: 0.02,
  });
  const redHandleMat = new THREE.MeshStandardMaterial({
    color: 0x9c2c24,
    roughness: 0.72,
    metalness: 0.08,
    bumpMap: gripBump,
    bumpScale: 0.025,
  });
  const darkGripMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    roughness: 0.82,
    metalness: 0.05,
    bumpMap: gripBump,
    bumpScale: 0.02,
  });

  if (
    itemId === 'study_key' ||
    itemId === 'padlock_key' ||
    itemId === 'safe_key' ||
    itemId === 'master_key' ||
    itemId === 'clock_key' ||
    itemId === 'latch_key' ||
    itemId === 'library_key'
  ) {
    const mat =
      itemId === 'master_key'
        ? goldMat
        : itemId === 'padlock_key' || itemId === 'library_key'
          ? ironMat
          : itemId === 'latch_key'
            ? redHandleMat
            : brassMat;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(itemId === 'clock_key' ? 0.068 : 0.06, 0.015, 8, 16),
      itemId === 'latch_key' ? brassMat : mat,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.z = -0.1;
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.22, 8),
      itemId === 'latch_key' ? ironMat : mat,
    );
    shaft.rotation.x = Math.PI / 2;
    shaft.position.z = 0.04;
    const bit1 = new THREE.Mesh(
      new THREE.BoxGeometry(itemId === 'latch_key' ? 0.056 : 0.045, 0.016, 0.026),
      itemId === 'latch_key' ? brassMat : mat,
    );
    bit1.position.set(0.026, 0, 0.12);
    const bit2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.014, 0.02),
      itemId === 'latch_key' ? brassMat : mat,
    );
    bit2.position.set(0.018, 0, 0.08);
    g.add(ring, shaft, bit1, bit2);
    if (itemId === 'master_key') {
      const jewel = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.025, 0),
        new THREE.MeshStandardMaterial({ color: 0xb82222, roughness: 0.15, metalness: 0.2, emissive: 0x440808 }),
      );
      jewel.position.set(0, 0.015, -0.1);
      g.add(jewel);
    } else if (itemId === 'clock_key') {
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.038), goldMat);
      wingL.position.set(-0.075, 0, -0.1);
      const wingR = wingL.clone();
      wingR.position.x = 0.075;
      g.add(wingL, wingR);
    } else if (itemId === 'latch_key') {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.035, 10), redHandleMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0, -0.02);
      const amber = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.024, 0),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.3, emissive: 0x6b3a08 }),
      );
      amber.position.set(0, 0.015, -0.1);
      g.add(collar, amber);
    } else if (itemId === 'library_key') {
      const sapphire = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.024, 0),
        new THREE.MeshStandardMaterial({ color: 0x67b0d6, roughness: 0.18, metalness: 0.25, emissive: 0x16496b }),
      );
      sapphire.position.set(0, 0.015, -0.1);
      g.add(sapphire);
    }
  } else if (itemId === 'valve_wheel') {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.018, 8, 18), brassMat);
    rim.rotation.x = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.042, 10), ironMat);
    g.add(rim, hub);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.22, 6), brassMat);
      spoke.rotation.z = Math.PI / 2;
      spoke.rotation.y = (s * Math.PI) / 4;
      g.add(spoke);
    }
  } else if (itemId === 'wire_cutters') {
    // Twin pivoted jaws + insulated handles
    const handleL = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8), redHandleMat);
    handleL.rotation.set(Math.PI / 2, 0, 0.22);
    handleL.position.set(-0.04, 0, -0.09);
    const handleR = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8), redHandleMat);
    handleR.rotation.set(Math.PI / 2, 0, -0.22);
    handleR.position.set(0.04, 0, -0.09);
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 10), ironMat);
    pivot.position.set(0, 0, 0.02);
    const jawL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.12), ironMat);
    jawL.rotation.y = -0.18;
    jawL.position.set(-0.02, 0, 0.09);
    const jawR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 0.12), ironMat);
    jawR.rotation.y = 0.18;
    jawR.position.set(0.02, 0, 0.09);
    g.add(handleL, handleR, pivot, jawL, jawR);
  } else if (itemId === 'crowbar') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 6), ironMat);
    shaft.rotation.x = Math.PI / 2;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.017, 6, 12, Math.PI * 0.85), redHandleMat);
    hook.rotation.y = Math.PI / 2;
    hook.position.set(0, 0.06, 0.26);
    const chisel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.08), redHandleMat);
    chisel.rotation.x = -0.35;
    chisel.position.set(0, -0.012, -0.28);
    g.add(shaft, hook, chisel);
  } else if (itemId === 'screwdriver') {
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.15, 8), redHandleMat);
    handle.rotation.x = Math.PI / 2;
    handle.position.z = -0.1;
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.03, 8), brassMat);
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.z = -0.01;
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), ironMat);
    shank.rotation.x = Math.PI / 2;
    shank.position.z = 0.1;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.025), ironMat);
    tip.position.z = 0.2;
    g.add(handle, ferrule, shank, tip);
  } else if (itemId === 'glass_bottle') {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x3b7a62,
      roughness: 0.14,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
    });
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.055, 0.0),
      new THREE.Vector2(0.055, 0.16),
      new THREE.Vector2(0.022, 0.22),
      new THREE.Vector2(0.022, 0.29),
      new THREE.Vector2(0.027, 0.30),
    ];
    const bottle = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), glassMat);
    const cork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.016, 0.03, 8),
      new THREE.MeshStandardMaterial({ color: 0x9b744b, roughness: 0.88 }),
    );
    cork.position.y = 0.305;
    const label = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 0.085, 14, 1, true, 0, Math.PI * 1.15),
      new THREE.MeshStandardMaterial({
        map: textures?.bottleLabelMap ?? null,
        color: textures?.bottleLabelMap ? 0xffffff : 0xd6cab1,
        roughness: 0.85,
      }),
    );
    label.position.y = 0.095;
    g.add(bottle, cork, label);
  } else if (itemId === 'breaker_fuse') {
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c2, roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x6ce0f2,
      emissive: 0x2aa8c4,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.25,
    });
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.12, 12), glassMat);
    core.rotation.z = Math.PI / 2;
    const capL = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.055, 12), brassMat);
    capL.rotation.z = Math.PI / 2;
    capL.position.x = -0.08;
    const capR = capL.clone();
    capR.position.x = 0.08;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 12), ceramicMat);
    collar.rotation.z = Math.PI / 2;
    const bladeL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.025, 0.008), brassMat);
    bladeL.position.x = -0.125;
    const bladeR = bladeL.clone();
    bladeR.position.x = 0.125;
    g.add(core, capL, capR, collar, bladeL, bladeR);
  } else {
    // tin_mug
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 12), ironMat);
    cup.position.y = 0.06;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.007, 6, 14), darkGripMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.12;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 10, Math.PI), ironMat);
    handle.rotation.z = -Math.PI / 2;
    handle.position.set(0.055, 0.06, 0);
    g.add(cup, rim, handle);
  }

  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
    }
  });
  return g;
}

/**
 * Spare heavy-duty flashlight battery cell pickup.
 */
export function buildBatteryCellMesh(textures?: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x1e252d,
    roughness: 0.45,
    metalness: 0.5,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    map: textures?.tarnishedBrassMap ?? null,
    color: 0xe69448,
    roughness: 0.35,
    metalness: 0.85,
  });
  const chargeMat = new THREE.MeshStandardMaterial({
    color: 0x55e8a6,
    emissive: 0x28b878,
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.16, 12), bodyMat);
  cell.position.y = 0.08;
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.038, 12), copperMat);
  topCap.position.y = 0.145;
  const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.018, 10), copperMat);
  nub.position.y = 0.172;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.022, 12), chargeMat);
  band.position.y = 0.095;
  g.add(cell, topCap, nub, band);
  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) obj.castShadow = true;
  });
  return g;
}

/**
 * Optional Whispering Relic collectible meshes (Silver Locket, Obsidian Chalice, Iron Idol).
 */
export function buildRelicMesh(relicId: string, textures?: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures?.tarnishedBrassMap ?? null,
    color: 0xf4d27a,
    roughness: 0.28,
    metalness: 0.9,
    emissive: 0x5c3e12,
    emissiveIntensity: 0.7,
  });

  if (relicId === 'relic_study') {
    const silverMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      roughness: 0.22,
      metalness: 0.92,
      emissive: 0x3b4d60,
      emissiveIntensity: 0.75,
    });
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.03, 14),
      new THREE.MeshStandardMaterial({ color: 0x3e1518, roughness: 0.9 }),
    );
    cushion.position.y = 0.015;
    const locket = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.022, 16), silverMat);
    locket.position.y = 0.045;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12), silverMat);
    loop.rotation.x = Math.PI / 2;
    loop.position.set(0, 0.048, -0.075);
    const pearl = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.026, 0),
      new THREE.MeshStandardMaterial({ color: 0xe6f2ff, emissive: 0x7cb8e8, emissiveIntensity: 1.4, roughness: 0.18 }),
    );
    pearl.position.y = 0.062;
    g.add(cushion, locket, loop, pearl);
  } else if (relicId === 'relic_master') {
    const obsidianMat = new THREE.MeshStandardMaterial({
      color: 0x1e1824,
      roughness: 0.16,
      metalness: 0.55,
      emissive: 0x420b12,
      emissiveIntensity: 0.75,
    });
    const runeMat = new THREE.MeshStandardMaterial({
      color: 0xe04848,
      emissive: 0xc82828,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.068, 0.0),
      new THREE.Vector2(0.065, 0.018),
      new THREE.Vector2(0.022, 0.04),
      new THREE.Vector2(0.022, 0.11),
      new THREE.Vector2(0.082, 0.155),
      new THREE.Vector2(0.09, 0.24),
      new THREE.Vector2(0.078, 0.24),
    ];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), obsidianMat);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.084, 0.009, 6, 18), runeMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.2;
    const stemRing = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 12), brassMat);
    stemRing.rotation.x = Math.PI / 2;
    stemRing.position.y = 0.085;
    g.add(cup, band, stemRing);
  } else {
    // relic_cellar: Iron Idol
    const ironMat = new THREE.MeshStandardMaterial({
      map: textures?.wroughtIronMap ?? null,
      color: 0x6f7782,
      roughness: 0.45,
      metalness: 0.85,
      emissive: 0x4a2410,
      emissiveIntensity: 0.65,
    });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.14), ironMat);
    plinth.position.y = 0.0225;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.056, 0.14, 8), ironMat);
    torso.position.y = 0.11;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.046, 0), ironMat);
    head.position.y = 0.21;
    const crown = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 6, 14), brassMat);
    crown.rotation.x = Math.PI / 2;
    crown.position.y = 0.25;
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffaa44,
      emissive: 0xff7b1a,
      emissiveIntensity: 1.8,
    });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.01, 6, 6), eyeMat);
    eyeL.position.set(-0.016, 0.215, 0.04);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.016;
    g.add(plinth, torso, head, crown, eyeL, eyeR);
  }

  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) obj.castShadow = true;
  });
  return g;
}

export interface BuiltBreakerBox {
  root: THREE.Group;
  leverPivot: THREE.Group;
  statusLedMat: THREE.MeshStandardMaterial;
  fuseSlotMesh: THREE.Mesh;
  interactMeshes: THREE.Object3D[];
}

/**
 * Wall-mounted Cellar Electrical Breaker Panel & Throw Lever.
 */
export function buildBreakerBoxRig(textures: HouseTextures): BuiltBreakerBox {
  const root = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.wroughtIronMap,
    normalMap: textures.wroughtIronNormal,
    roughnessMap: textures.wroughtIronRough,
    color: 0x6f7a86,
    roughness: 0.78,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    color: 0xf2d58a,
    roughness: 0.55,
    metalness: 0.88,
  });
  const statusLedMat = new THREE.MeshStandardMaterial({
    color: 0xff3b30,
    emissive: 0xff2a1f,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });
  const fuseMat = new THREE.MeshStandardMaterial({
    color: 0x6ce0f2,
    emissive: 0x38b8d0,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.15, 0.24), ironMat);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.98, 0.04), ironMat);
  bezel.position.z = 0.13;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), statusLedMat);
  led.position.set(-0.22, 0.34, 0.16);

  const fuseSlotMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.24, 12), fuseMat);
  fuseSlotMesh.rotation.z = Math.PI / 2;
  fuseSlotMesh.position.set(0.05, 0.08, 0.16);
  fuseSlotMesh.visible = false;

  const socketRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.14, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x161a1e, roughness: 0.9 }),
  );
  socketRecess.position.set(0.05, 0.08, 0.15);

  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.46, 0.0, 0.04);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8), brassMat);
  arm.position.y = 0.21;
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.16, 10),
    new THREE.MeshStandardMaterial({ color: 0xa62e26, roughness: 0.68 }),
  );
  grip.rotation.z = Math.PI / 2;
  grip.position.set(0.06, 0.42, 0);
  leverPivot.add(arm, grip);
  leverPivot.rotation.x = 0.85; // starts pulled down (OFF)

  root.add(cabinet, bezel, led, socketRecess, fuseSlotMesh, leverPivot);
  return {
    root,
    leverPivot,
    statusLedMat,
    fuseSlotMesh,
    interactMeshes: [cabinet, bezel, socketRecess, arm, grip],
  };
}

export interface BuiltBoilerValve {
  root: THREE.Group;
  wheelPivot: THREE.Group;
  needlePivot: THREE.Group;
  statusLedMat: THREE.MeshStandardMaterial;
  interactMeshes: THREE.Object3D[];
}

/**
 * Heavy Cast-Iron Boiler Manifold, Pressure Gauge & Valve Spindle mounted in the Basement Boiler Vault.
 */
export function buildBoilerValveRig(textures?: HouseTextures): BuiltBoilerValve {
  const root = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures?.wroughtIronMap ?? null,
    normalMap: textures?.wroughtIronNormal ?? null,
    roughnessMap: textures?.wroughtIronRough ?? null,
    color: 0x6c7580,
    roughness: 0.78,
    metalness: 0.84,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures?.tarnishedBrassMap ?? null,
    color: 0xe6b968,
    roughness: 0.42,
    metalness: 0.88,
  });
  const dialMat = new THREE.MeshStandardMaterial({
    color: 0xe8e0cf,
    roughness: 0.55,
  });
  const statusLedMat = new THREE.MeshStandardMaterial({
    color: 0xff453a,
    emissive: 0xd9281e,
    emissiveIntensity: 1.9,
    roughness: 0.25,
  });

  const manifoldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.15, 0.16), ironMat);
  manifoldPlate.castShadow = true;
  manifoldPlate.receiveShadow = true;

  const pipeL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.55, 10), ironMat);
  pipeL.position.set(-0.28, 0.05, 0.08);
  const pipeR = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.55, 10), ironMat);
  pipeR.position.set(0.28, 0.05, 0.08);
  const crossPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.68, 10), brassMat);
  crossPipe.rotation.z = Math.PI / 2;
  crossPipe.position.set(0, -0.08, 0.12);

  const gaugeRim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16), brassMat);
  gaugeRim.rotation.x = Math.PI / 2;
  gaugeRim.position.set(0, 0.34, 0.12);
  const gaugeFace = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 16), dialMat);
  gaugeFace.rotation.x = Math.PI / 2;
  gaugeFace.position.set(0, 0.34, 0.16);

  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0.34, 0.176);
  const needle = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.11, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xb92222, roughness: 0.3 }),
  );
  needle.position.y = 0.04;
  needlePivot.add(needle);
  needlePivot.rotation.z = 0.9; // low pressure initially

  const statusLed = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), statusLedMat);
  statusLed.position.set(-0.26, 0.38, 0.14);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.18, 10), brassMat);
  stem.rotation.x = Math.PI / 2;
  stem.position.set(0, -0.08, 0.22);

  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0, -0.08, 0.3);
  wheelPivot.visible = false;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.026, 8, 20), brassMat);
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 10), ironMat);
  wheelHub.rotation.x = Math.PI / 2;
  wheelPivot.add(wheelRim, wheelHub);
  for (let s = 0; s < 4; s++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.38, 6), brassMat);
    spoke.rotation.z = (s * Math.PI) / 4;
    wheelPivot.add(spoke);
  }

  root.add(manifoldPlate, pipeL, pipeR, crossPipe, gaugeRim, gaugeFace, needlePivot, statusLed, stem, wheelPivot);
  return {
    root,
    wheelPivot,
    needlePivot,
    statusLedMat,
    interactMeshes: [manifoldPlate, crossPipe, gaugeRim, gaugeFace, stem, wheelRim, wheelHub],
  };
}

export interface BuiltBelfryChime {
  root: THREE.Group;
  bellPivots: THREE.Group[];
  crystalMat: THREE.MeshStandardMaterial;
  interactMeshes: THREE.Object3D[];
}

/**
 * Timber Belfry Bell-Frame with 3 Graded Cast-Bronze Chimes & Pull Chain (Upper East Belfry Tower).
 */
export function buildBelfryChimeRig(textures?: HouseTextures): BuiltBelfryChime {
  const root = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures?.walnutGrainMap ?? textures?.darkWoodMap ?? null,
    normalMap: textures?.walnutGrainNormal ?? textures?.darkWoodNormal ?? null,
    roughnessMap: textures?.walnutGrainRough ?? textures?.darkWoodRough ?? null,
    color: 0xb08b6a,
    roughness: 0.78,
    metalness: 0.05,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures?.wroughtIronMap ?? null,
    color: 0x5c646d,
    roughness: 0.76,
    metalness: 0.85,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    map: textures?.tarnishedBrassMap ?? null,
    color: 0xd99e4e,
    roughness: 0.36,
    metalness: 0.88,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xe64a3b,
    emissive: 0xaa2018,
    emissiveIntensity: 1.85,
    roughness: 0.2,
    metalness: 0.3,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 0.68), woodMat);
  base.position.y = 0.11;
  base.castShadow = true;
  base.receiveShadow = true;

  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.05, 0.24), woodMat);
  postL.position.set(-1.08, 1.62, 0);
  postL.castShadow = true;
  const postR = postL.clone();
  postR.position.x = 1.08;

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.24, 0.32), woodMat);
  lintel.position.set(0, 3.08, 0);
  lintel.castShadow = true;

  const resonanceCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), crystalMat);
  resonanceCrest.position.set(0, 3.36, 0);

  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.85, 8), ironMat);
  rope.position.set(0.75, 1.98, 0.18);
  const handleGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.24, 10), bronzeMat);
  handleGrip.position.set(0.75, 1.04, 0.18);

  root.add(base, postL, postR, lintel, resonanceCrest, rope, handleGrip);

  const bellPivots: THREE.Group[] = [];
  const bellSpecs: [number, number][] = [
    [-0.64, 0.23],
    [0.0, 0.29],
    [0.64, 0.21],
  ];
  const interactMeshes: THREE.Object3D[] = [base, postL, postR, lintel, rope, handleGrip, resonanceCrest];

  for (let i = 0; i < bellSpecs.length; i++) {
    const [bx, r] = bellSpecs[i];
    const pivot = new THREE.Group();
    pivot.position.set(bx, 2.95, 0);
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(r * 0.42, -0.02),
      new THREE.Vector2(r * 0.54, -r * 0.65),
      new THREE.Vector2(r * 0.85, -r * 1.45),
      new THREE.Vector2(r * 1.02, -r * 1.75),
      new THREE.Vector2(r * 0.88, -r * 1.78),
    ];
    const bellBody = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), bronzeMat);
    bellBody.castShadow = true;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 8, 8), ironMat);
    clapper.position.y = -r * 1.78;
    pivot.add(bellBody, clapper);
    root.add(pivot);
    bellPivots.push(pivot);
    interactMeshes.push(bellBody);
  }

  return { root, bellPivots, crystalMat, interactMeshes };
}

export interface EscapeLockVisuals {
  planksGroup: THREE.Group;
  wireGroup: THREE.Group;
  padlockGroup: THREE.Group;
  deadboltGroup: THREE.Group;
  latchGroup: THREE.Group;
  wardenSealGroup?: THREE.Group;
}

export interface BuiltDoor {
  def: DoorDef;
  pivot: THREE.Group;
  leafMesh: THREE.Mesh;
  interactMeshes: THREE.Object3D[];
  escapeVisuals?: EscapeLockVisuals;
  lockBadgeMesh?: THREE.Group;
}

/**
 * Builds a framed hinged door with door jambs, lintel, paneled leaf, brass knob,
 * and optional Front Escape Door locks or area lock hardware.
 */
export function buildDoorRig(def: DoorDef, textures: HouseTextures): BuiltDoor {
  const pivot = new THREE.Group();
  const baseY = def.floor === 1 ? 4.2 : def.floor === -1 ? -4.2 : 0;
  pivot.position.set(def.hingeX, baseY, def.hingeZ);

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutGrainMap ?? textures.darkWoodMap,
    normalMap: textures.walnutGrainNormal ?? textures.darkWoodNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.walnutGrainRough ?? textures.darkWoodRough,
    color: def.id === 'door_escape' ? 0xb87e62 : 0xf4e4d2,
    roughness: 0.72,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xf5dc9e,
    roughness: 0.85,
    metalness: 0.9,
  });

  // Leaf extends along +X or +Z depending on axis & dir
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(def.width, def.height, 0.09), woodMat);
  leaf.castShadow = true;
  leaf.receiveShadow = true;
  if (def.axis === 'x') {
    leaf.position.set((def.width * 0.5) * def.dir, def.height * 0.5, 0);
  } else {
    leaf.rotation.y = -Math.PI / 2;
    leaf.position.set(0, def.height * 0.5, (def.width * 0.5) * def.dir);
  }
  pivot.add(leaf);

  // Brass doorknob on both sides
  const knobGeo = new THREE.SphereGeometry(0.055, 10, 8);
  const knob1 = new THREE.Mesh(knobGeo, brassMat);
  const knob2 = new THREE.Mesh(knobGeo, brassMat);
  const latchOffset = def.width * 0.85 * def.dir;
  if (def.axis === 'x') {
    knob1.position.set(latchOffset, 1.05, 0.08);
    knob2.position.set(latchOffset, 1.05, -0.08);
  } else {
    knob1.position.set(0.08, 1.05, latchOffset);
    knob2.position.set(-0.08, 1.05, latchOffset);
  }
  pivot.add(knob1, knob2);

  let escapeVisuals: EscapeLockVisuals | undefined;
  let lockBadgeMesh: THREE.Group | undefined;

  if (def.id === 'door_escape') {
    const plankMat = new THREE.MeshStandardMaterial({
      map: textures.atticPlankMap,
      normalMap: textures.atticPlankNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      color: 0xe6dac8,
      roughness: 0.86,
      metalness: 0.04,
    });
    const planksGroup = new THREE.Group();
    for (let i = 0; i < 2; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(def.width * 0.95, 0.22, 0.07), plankMat);
      plank.position.set(def.width * 0.5, 1.15 + i * 0.85, -0.09);
      plank.rotation.z = i === 0 ? 0.07 : -0.06;
      planksGroup.add(plank);
    }
    pivot.add(planksGroup);

    // Electric Alarm Wire
    const wireGroup = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({
      map: textures.wroughtIronMap,
      normalMap: textures.wroughtIronNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughnessMap: textures.wroughtIronRough,
      color: 0xc2c8d0,
      roughness: 0.9,
      metalness: 0.8,
    });
    const wireMat = new THREE.MeshStandardMaterial({
      color: 0xcc2929,
      emissive: 0x701010,
      emissiveIntensity: 0.8,
      roughness: 0.4,
    });
    const junction = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.1), boxMat);
    junction.position.set(def.width * 0.72, 2.15, -0.08);
    const led = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xff2222, emissive: 0xff2222, emissiveIntensity: 2 }),
    );
    led.position.set(def.width * 0.72, 2.24, -0.14);
    const wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.32, 1.72, -0.08),
      new THREE.Vector3(def.width * 0.46, 1.86, -0.12),
      new THREE.Vector3(def.width * 0.71, 2.1, -0.08),
    ]);
    const wireTube = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 12, 0.018, 6, false), wireMat);
    wireGroup.add(junction, led, wireTube);
    pivot.add(wireGroup);

    // Heavy Forged-Iron Padlock & Crossbar
    const padlockGroup = new THREE.Group();
    const padIronMat = new THREE.MeshStandardMaterial({
      map: textures.wroughtIronMap,
      normalMap: textures.wroughtIronNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.wroughtIronRough,
      color: 0xbac2cc,
      roughness: 0.9,
      metalness: 0.84,
    });
    const padBody = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.21, 0.09), padIronMat);
    padBody.position.set(def.width * 0.82, 1.38, -0.09);
    const shackle = new THREE.Mesh(
      new THREE.TorusGeometry(0.065, 0.018, 6, 12, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x9aa2aa, roughness: 0.32, metalness: 0.88 }),
    );
    shackle.position.set(def.width * 0.82, 1.48, -0.09);
    padlockGroup.add(padBody, shackle);
    pivot.add(padlockGroup);

    // Brass Master Deadbolt
    const deadboltGroup = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.06), brassMat);
    plate.position.set(def.width * 0.82, 0.86, -0.07);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.28, 8), brassMat);
    bolt.rotation.z = Math.PI / 2;
    bolt.position.set(def.width * 0.85, 0.86, -0.1);
    deadboltGroup.add(plate, bolt);
    pivot.add(deadboltGroup);

    // 5th Lock: Forged Bronze-Copper Sanctum Latch
    const latchGroup = new THREE.Group();
    const copperLatchMat = new THREE.MeshStandardMaterial({
      map: textures.tarnishedBrassMap,
      color: 0xd97d48,
      roughness: 0.42,
      metalness: 0.88,
    });
    const latchEscutcheon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.06), copperLatchMat);
    latchEscutcheon.position.set(def.width * 0.26, 1.15, -0.07);
    const latchBar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.06), copperLatchMat);
    latchBar.position.set(def.width * 0.14, 1.15, -0.105);
    const latchKeyhole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.9 }),
    );
    latchKeyhole.rotation.x = Math.PI / 2;
    latchKeyhole.position.set(def.width * 0.26, 1.15, -0.105);
    latchGroup.add(latchEscutcheon, latchBar, latchKeyhole);
    pivot.add(latchGroup);

    // Warden Spectral Seal (shattered by Belfry Chimes)
    const wardenSealGroup = new THREE.Group();
    const sealMat = new THREE.MeshStandardMaterial({
      color: 0xc93b32,
      emissive: 0x8c1812,
      emissiveIntensity: 1.4,
      roughness: 0.3,
      metalness: 0.65,
    });
    const sealRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 8, 20), sealMat);
    sealRing.position.set(def.width * 0.5, 1.56, -0.09);
    const sealCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), sealMat);
    sealCore.position.set(def.width * 0.5, 1.56, -0.09);
    wardenSealGroup.add(sealRing, sealCore);
    pivot.add(wardenSealGroup);

    escapeVisuals = { planksGroup, wireGroup, padlockGroup, deadboltGroup, latchGroup, wardenSealGroup };
  } else if (def.lockedBy === 'study_key' || def.lockedBy === 'library_key') {
    lockBadgeMesh = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.04), brassMat);
    plate.position.set(def.width * 0.84, 1.25, 0.06);
    const plateBack = plate.clone();
    plateBack.position.z = -0.06;
    lockBadgeMesh.add(plate, plateBack);
    pivot.add(lockBadgeMesh);
  } else if (def.lockedBy === 'wire_cutters') {
    lockBadgeMesh = new THREE.Group();
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0xb83028,
      emissive: 0x450b0b,
      roughness: 0.45,
      metalness: 0.35,
    });
    const cable = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.95), cableMat);
    cable.position.set(0, 1.28, def.width * 0.65);
    const cable2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.95), cableMat);
    cable2.position.set(0, 1.44, def.width * 0.65);
    cable2.rotation.x = 0.22;
    lockBadgeMesh.add(cable, cable2);
    pivot.add(lockBadgeMesh);
  }

  return {
    def,
    pivot,
    leafMesh: leaf,
    interactMeshes: [leaf, knob1, knob2],
    escapeVisuals,
    lockBadgeMesh,
  };
}

export interface BuiltContainer {
  def: ContainerDef;
  root: THREE.Group;
  openPivot: THREE.Group;
  interactMeshes: THREE.Object3D[];
  itemAnchor: THREE.Group;
  pendulum?: THREE.Group;
}

/**
 * Builds composite searchable containers (Drawers, Kitchen Cabinets, Iron Safe, Wall Vent, Attic Chest).
 */
export function buildContainerRig(def: ContainerDef, textures: HouseTextures): BuiltContainer {
  const root = new THREE.Group();
  root.position.set(def.x, def.y, def.z);
  root.rotation.y = def.rotY;

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutGrainMap ?? textures.darkWoodMap,
    normalMap: textures.walnutGrainNormal ?? textures.darkWoodNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.walnutGrainRough ?? textures.darkWoodRough,
    color: 0xe6d6c3,
    roughness: 0.76,
    metalness: 0.06,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.wroughtIronMap,
    normalMap: textures.wroughtIronNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.wroughtIronRough,
    color: 0xc6ccd4,
    roughness: 0.9,
    metalness: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xf5dc9e,
    roughness: 0.85,
    metalness: 0.9,
  });

  const openPivot = new THREE.Group();
  const itemAnchor = new THREE.Group();
  const interactMeshes: THREE.Object3D[] = [];
  let pendulum: THREE.Group | undefined;

  if (def.kind === 'drawer' || def.kind === 'cabinet') {
    // Desk/Dresser body elevated on 4 legs (scaled to enlarged rooms)
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.86, 0.78), woodMat);
    body.position.y = 0.6;
    body.castShadow = true;
    body.receiveShadow = true;
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.07, 0.86), woodMat);
    topSlab.position.y = 1.06;
    root.add(body, topSlab);

    const legGeo = new THREE.BoxGeometry(0.1, 0.2, 0.1);
    for (const lx of [-0.6, 0.6]) {
      for (const lz of [-0.28, 0.28]) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(lx, 0.1, lz);
        root.add(leg);
      }
    }

    const lowFront = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.28, 0.05), woodMat);
    lowFront.position.set(0, 0.42, 0.4);
    const lowKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), brassMat);
    lowKnob.position.set(0, 0.42, 0.44);
    root.add(lowFront, lowKnob);

    // Build an open-topped drawer so the item spawned inside can be seen and
    // picked up once the drawer slides forward, rather than being buried inside
    // one solid box mesh.
    const drawerBottom = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.05, 0.66), woodMat);
    drawerBottom.name = 'drawer-bottom';
    drawerBottom.position.set(0, 0.7, 0.1);
    const drawerSideGeo = new THREE.BoxGeometry(0.055, 0.2, 0.66);
    const drawerSideL = new THREE.Mesh(drawerSideGeo, woodMat);
    drawerSideL.name = 'drawer-side-left';
    drawerSideL.position.set(-0.54, 0.82, 0.1);
    const drawerSideR = new THREE.Mesh(drawerSideGeo, woodMat);
    drawerSideR.name = 'drawer-side-right';
    drawerSideR.position.set(0.54, 0.82, 0.1);
    const drawerBack = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.2, 0.055), woodMat);
    drawerBack.name = 'drawer-back';
    drawerBack.position.set(0, 0.82, -0.23);
    const drawerFront = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.28, 0.055), woodMat);
    drawerFront.name = 'drawer-front';
    drawerFront.position.set(0, 0.82, 0.43);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.06), brassMat);
    handle.name = 'drawer-handle';
    handle.position.set(0, 0.82, 0.47);
    openPivot.add(drawerBottom, drawerSideL, drawerSideR, drawerBack, drawerFront, handle);
    itemAnchor.position.set(0, 0.8, 0.1);
    openPivot.add(itemAnchor);
    root.add(openPivot);
    interactMeshes.push(body, drawerFront, handle);
  } else if (def.kind === 'safe') {
    const safeOuter = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.32, 0.96), ironMat);
    safeOuter.position.y = 0.66;
    safeOuter.castShadow = true;
    const safeRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.08, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x151719, roughness: 0.9 }),
    );
    safeRecess.position.set(0, 0.66, 0.44);
    root.add(safeOuter, safeRecess);

    openPivot.position.set(-0.46, 0.66, 0.49);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.12, 0.08), ironMat);
    doorLeaf.position.set(0.46, 0, 0);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 16), brassMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.48, 0.08, 0.06);
    const dialFace = new THREE.Mesh(
      new THREE.CircleGeometry(0.132, 18),
      new THREE.MeshStandardMaterial({ map: textures.safeDialMap, roughness: 0.35, metalness: 0.4 }),
    );
    dialFace.position.set(0.48, 0.08, 0.1);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.05), brassMat);
    spoke.position.set(0.68, -0.08, 0.06);
    openPivot.add(doorLeaf, dial, dialFace, spoke);
    root.add(openPivot);

    // Keep contents just outside the recessed face: the safe shell itself is a
    // solid box, so an interior anchor would leave keys visually buried in metal.
    itemAnchor.position.set(0, 0.82, 0.6);
    root.add(itemAnchor);
    interactMeshes.push(safeOuter, doorLeaf, dial, dialFace);
  } else if (def.kind === 'vent') {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.68, 0.14), ironMat);
    const cavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.54, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x0e1012, roughness: 0.95 }),
    );
    cavity.position.z = -0.01;
    root.add(frame, cavity);

    for (let s = -2; s <= 2; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.042, 0.05), ironMat);
      slat.position.set(0, s * 0.095, 0.09);
      slat.rotation.x = 0.35;
      openPivot.add(slat);
    }
    const screwL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 8), brassMat);
    screwL.rotation.x = Math.PI / 2;
    screwL.position.set(-0.4, 0.25, 0.09);
    const screwR = screwL.clone();
    screwR.position.x = 0.4;
    openPivot.add(screwL, screwR);
    root.add(openPivot);

    // Place the key just in front of the grille so it is raycastable after the
    // vent slats open; the vent cavity is dark solid geometry behind the frame.
    itemAnchor.position.set(0, -0.08, 0.22);
    root.add(itemAnchor);
    interactMeshes.push(frame, ...openPivot.children);
  } else if (def.kind === 'display') {
    // Glass Vitrine Display Table (Attic Trophy Room; rotY = -PI/2 -> local X = Z, local Z = -X)
    const tableW = 2.65;
    const tableD = 1.85;
    const top = new THREE.Mesh(new THREE.BoxGeometry(tableW, 0.1, tableD), woodMat);
    top.position.y = 0.95;
    top.castShadow = true;
    top.receiveShadow = true;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(tableW * 0.88, 0.16, tableD * 0.82), woodMat);
    apron.position.y = 0.84;
    const velvetBed = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.03, 0.95),
      new THREE.MeshStandardMaterial({
        map: textures.velvetDamaskMap,
        color: 0x7b2c2a,
        roughness: 0.92,
      }),
    );
    velvetBed.position.y = 1.015;
    const legGeo = new THREE.BoxGeometry(0.11, 0.9, 0.11);
    for (const lx of [-tableW * 0.42, tableW * 0.42]) {
      for (const lz of [-tableD * 0.36, tableD * 0.36]) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(lx, 0.45, lz);
        leg.castShadow = true;
        root.add(leg);
      }
    }
    const brassTrim = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.04, 1.04), brassMat);
    brassTrim.position.y = 1.01;
    root.add(top, apron, velvetBed, brassTrim);

    // Hinged glass vitrine cover on back (-Z) edge
    openPivot.position.set(0, 1.02, -0.5);
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xb8d4e6,
      roughness: 0.12,
      metalness: 0.15,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    const glassHood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.34, 0.98), glassMat);
    glassHood.position.set(0, 0.17, 0.5);
    const glassRim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 1.02), brassMat);
    glassRim.position.set(0, 0.34, 0.5);
    const latchKnob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), brassMat);
    latchKnob.position.set(0, 0.06, 1.0);
    openPivot.add(glassHood, glassRim, latchKnob);
    root.add(openPivot);

    // Place key cleanly on the velvet display cushion above table top
    itemAnchor.position.set(0, 1.04, 0);
    root.add(itemAnchor);
    interactMeshes.push(top, brassTrim, glassHood, glassRim, latchKnob);
  } else if (def.kind === 'clock') {
    // Interactive Grandfather Clock with hinged glazed waist door & brass pendulum
    const clockGroup = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.35, 0.5), woodMat);
    plinth.position.y = 0.175;
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.45, 0.4), woodMat);
    trunk.position.y = 1.07;
    const recess = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.85, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.9 }),
    );
    recess.position.set(0, 1.15, 0.18);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.46), woodMat);
    hood.position.y = 2.08;
    const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.32, 4), woodMat);
    pediment.rotation.y = Math.PI / 4;
    pediment.position.y = 2.55;
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 20),
      new THREE.MeshStandardMaterial({ map: textures.clockFaceMap, roughness: 0.5 }),
    );
    dial.position.set(0, 2.08, 0.24);
    clockGroup.add(plinth, trunk, recess, hood, pediment, dial);

    pendulum = new THREE.Group();
    pendulum.position.set(0, 1.55, 0.22);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 6), brassMat);
    rod.position.y = -0.32;
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), brassMat);
    bob.rotation.x = Math.PI / 2;
    bob.position.y = -0.65;
    pendulum.add(rod, bob);
    clockGroup.add(pendulum);
    clockGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    clockGroup.scale.setScalar(1.22);
    root.add(clockGroup);

    // Hinged brass & wood waist door covering front recess (scaled world dims)
    openPivot.position.set(-0.27, 1.16, 0.3);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.045), woodMat);
    doorFrame.position.set(0.25, 0, 0);
    const paneGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.78, 0.025),
      new THREE.MeshStandardMaterial({
        color: 0xb0cad6,
        roughness: 0.15,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    paneGlass.position.set(0.25, 0, 0.018);
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.03), brassMat);
    lockPlate.position.set(0.45, 0.04, 0.03);
    openPivot.add(doorFrame, paneGlass, lockPlate);
    root.add(openPivot);

    // Place latch_key cleanly in front of the solid trunk face (z=0.244) so it is visible & raycastable
    itemAnchor.position.set(0, 1.04, 0.42);
    root.add(itemAnchor);
    interactMeshes.push(trunk, recess, doorFrame, paneGlass, lockPlate);
  } else {
    const crateMat = new THREE.MeshStandardMaterial({
      map: textures.crateStencilMap,
      normalMap: textures.crateStencilNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: textures.crateStencilRough,
      roughness: 0.95,
      metalness: 0.04,
    });
    const chestBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.68, 0.84), crateMat);
    chestBody.position.y = 0.34;
    chestBody.castShadow = true;
    const bandL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.7, 0.86), ironMat);
    bandL.position.set(-0.46, 0.35, 0);
    const bandR = bandL.clone();
    bandR.position.x = 0.46;
    root.add(chestBody, bandL, bandR);

    openPivot.position.set(0, 0.68, -0.41);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.12, 0.86), woodMat);
    lid.position.set(0, 0.06, 0.41);
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.06), brassMat);
    latch.position.set(0, -0.02, 0.85);
    openPivot.add(lid, latch);
    root.add(openPivot);

    // The chest body is a solid mesh rather than an open cavity, so lift the
    // spawned contents above its rim when the lid swings open.
    itemAnchor.position.set(0, 0.82, 0.05);
    root.add(itemAnchor);
    interactMeshes.push(chestBody, lid);
  }

  return { def, root, openPivot, interactMeshes, itemAnchor, pendulum };
}

export interface BuiltHidingSpot {
  def: HidingSpotDef;
  root: THREE.Group;
  doorL?: THREE.Group;
  doorR?: THREE.Group;
  interactMeshes: THREE.Object3D[];
}

export function buildHidingSpotRig(def: HidingSpotDef, textures: HouseTextures): BuiltHidingSpot {
  const root = new THREE.Group();
  root.position.set(def.x, def.y, def.z);
  root.rotation.y = def.rotY;

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutGrainMap ?? textures.darkWoodMap,
    normalMap: textures.walnutGrainNormal ?? textures.darkWoodNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.walnutGrainRough ?? textures.darkWoodRough,
    color: 0xe4d4c2,
    roughness: 0.76,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xf5dc9e,
    roughness: 0.85,
    metalness: 0.88,
  });
  const interactMeshes: THREE.Object3D[] = [];

  if (def.kind === 'wardrobe') {
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.75, 0.1), woodMat);
    back.position.set(0, 1.375, -0.48);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.75, 1.05), woodMat);
    sideL.position.set(-0.775, 1.375, 0);
    const sideR = sideL.clone();
    sideR.position.x = 0.775;
    const crown = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.16, 1.15), woodMat);
    crown.position.set(0, 2.78, 0);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 1.02), woodMat);
    floor.position.set(0, 0.05, 0);
    root.add(back, sideL, sideR, crown, floor);

    const doorL = new THREE.Group();
    doorL.position.set(-0.74, 1.38, 0.49);
    const leafL = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.58, 0.06), woodMat);
    leafL.position.set(0.36, 0, 0);
    const hL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), brassMat);
    hL.position.set(0.64, 0, 0.05);
    doorL.add(leafL, hL);

    const doorR = new THREE.Group();
    doorR.position.set(0.74, 1.38, 0.49);
    const leafR = new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.58, 0.06), woodMat);
    leafR.position.set(-0.36, 0, 0);
    const hR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), brassMat);
    hR.position.set(-0.64, 0, 0.05);
    doorR.add(leafR, hR);

    root.add(doorL, doorR);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    interactMeshes.push(leafL, leafR, sideL, sideR);
    return { def, root, doorL, doorR, interactMeshes };
  } else {
    // Large Manor Bed with 0.62m clearance underneath for hiding
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x5c2424, roughness: 0.92 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xbcb29d, roughness: 0.88 });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.16, 2.86), woodMat);
    frame.position.y = 0.68;
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.28, 2.7), fabricMat);
    mattress.position.y = 0.9;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.15, 0.54), sheetMat);
    pillow.position.set(0, 1.1, -0.98);
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.52, 0.12), woodMat);
    headboard.position.set(0, 0.76, -1.42);
    const footboard = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.92, 0.12), woodMat);
    footboard.position.set(0, 0.46, 1.42);
    root.add(frame, mattress, pillow, headboard, footboard);
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    interactMeshes.push(frame, mattress, headboard);
    return { def, root, interactMeshes };
  }
}

/**
 * Builds composite Grandfather Clock with swinging brass pendulum.
 */
export function buildGrandfatherClock(textures: HouseTextures): {
  group: THREE.Group;
  pendulum: THREE.Group;
} {
  const group = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutGrainMap ?? textures.darkWoodMap,
    normalMap: textures.walnutGrainNormal ?? textures.darkWoodNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.walnutGrainRough ?? textures.darkWoodRough,
    color: 0xe6d6c3,
    roughness: 0.72,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xffe4a8,
    roughness: 0.82,
    metalness: 0.9,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.35, 0.5), woodMat);
  plinth.position.y = 0.175;
  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.45, 0.4), woodMat);
  trunk.position.y = 1.07;
  const recess = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.85, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.9 }),
  );
  recess.position.set(0, 1.15, 0.18);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.62, 0.46), woodMat);
  hood.position.y = 2.08;
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.32, 4), woodMat);
  pediment.rotation.y = Math.PI / 4;
  pediment.position.y = 2.55;
  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.22, 20),
    new THREE.MeshStandardMaterial({ map: textures.clockFaceMap, roughness: 0.5 }),
  );
  dial.position.set(0, 2.08, 0.24);
  group.add(plinth, trunk, recess, hood, pediment, dial);

  const pendulum = new THREE.Group();
  pendulum.position.set(0, 1.55, 0.22);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.65, 6), brassMat);
  rod.position.y = -0.32;
  const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 16), brassMat);
  bob.rotation.x = Math.PI / 2;
  bob.position.y = -0.65;
  pendulum.add(rod, bob);
  group.add(pendulum);
  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  group.scale.setScalar(1.22);

  return { group, pendulum };
}

/**
 * Builds composite Bear Trap hazard.
 */
export function buildBearTrap(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x555b62,
    roughness: 0.42,
    metalness: 0.85,
  });
  const rustMat = new THREE.MeshStandardMaterial({
    color: 0x6b3a28,
    roughness: 0.72,
    metalness: 0.55,
  });
  const base = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 16), rustMat);
  base.rotation.x = Math.PI / 2;
  base.position.y = 0.02;
  const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 12), steelMat);
  pan.position.y = 0.03;
  const jawL = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.02, 6, 12, Math.PI), steelMat);
  jawL.rotation.x = Math.PI / 2;
  jawL.rotation.z = Math.PI / 2;
  jawL.position.y = 0.04;
  const jawR = jawL.clone();
  jawR.rotation.z = -Math.PI / 2;
  g.add(base, pan, jawL, jawR);
  return g;
}

/**
 * Composite 8-part Bookshelf stocked with leather-bound book rows.
 */
export function buildBookshelf(textures: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutGrainMap ?? textures.darkWoodMap,
    normalMap: textures.walnutGrainNormal ?? textures.darkWoodNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.walnutGrainRough ?? textures.darkWoodRough,
    color: 0xe6d6c3,
    roughness: 0.76,
  });
  const bookMat = new THREE.MeshStandardMaterial({
    map: textures.bookSpinesMap,
    normalMap: textures.bookSpinesNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.bookSpinesRough,
    roughness: 0.92,
  });

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.06), woodMat);
  back.position.set(0, 1.1, -0.18);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.2, 0.42), woodMat);
  sideL.position.set(-0.665, 1.1, 0);
  const sideR = sideL.clone();
  sideR.position.x = 0.665;
  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.48), woodMat);
  crown.position.set(0, 2.24, 0.02);
  g.add(back, sideL, sideR, crown);

  for (let s = 0; s < 4; s++) {
    const sy = 0.25 + s * 0.52;
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.05, 0.38), woodMat);
    shelf.position.set(0, sy, 0);
    g.add(shelf);
    if (s < 3) {
      const booksGeo = new THREE.BoxGeometry(1.18, 0.36, 0.26);
      // Slice 1 individual shelf row out of the 4-row bookSpinesMap sheet
      const uv = booksGeo.attributes.uv;
      const vBase = 0.75 - s * 0.25;
      for (let i = 0; i < uv.count; i++) {
        uv.setY(i, vBase + uv.getY(i) * 0.245);
      }
      uv.needsUpdate = true;
      const books = new THREE.Mesh(booksGeo, bookMat);
      books.position.set(0, sy + 0.205, -0.02);
      g.add(books);
    }
  }
  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  g.scale.set(1.36, 1.24, 1.32);
  return g;
}

/**
 * Composite Wingback Velvet Armchair for Living Parlor.
 */
export function buildArmchair(textures: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.walnutGrainMap ?? textures.darkWoodMap,
    normalMap: textures.walnutGrainNormal ?? textures.darkWoodNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughnessMap: textures.walnutGrainRough ?? textures.darkWoodRough,
    color: 0xe4d4c2,
    roughness: 0.74,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    map: textures.velvetDamaskMap,
    normalMap: textures.velvetDamaskNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.velvetDamaskRough,
    color: 0xc99890,
    roughness: 0.95,
  });

  const legGeo = new THREE.CylinderGeometry(0.035, 0.024, 0.22, 8);
  for (const lx of [-0.34, 0.34]) {
    for (const lz of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(lx, 0.11, lz);
      g.add(leg);
    }
  }
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.24, 0.78), velvetMat);
  seat.position.set(0, 0.34, 0);
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.74, 0.18), velvetMat);
  backrest.position.set(0, 0.76, -0.32);
  backrest.rotation.x = -0.08;
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.74), velvetMat);
  armL.position.set(-0.38, 0.54, -0.02);
  const armR = armL.clone();
  armR.position.x = 0.38;
  g.add(seat, backrest, armL, armR);
  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  g.scale.setScalar(1.34);
  return g;
}

/**
 * Composite Cast-Iron Kitchen Stove with Copper Kettle.
 */
export function buildKitchenStove(textures: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.wroughtIronMap,
    normalMap: textures.wroughtIronNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures.wroughtIronRough,
    color: 0xb0b8c2,
    roughness: 0.92,
    metalness: 0.82,
    bumpMap: textures.metalBrushBump,
    bumpScale: 0.02,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xf5dc9e,
    roughness: 0.85,
    metalness: 0.9,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xd17e52,
    roughness: 0.82,
    metalness: 0.85,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.88, 0.78), ironMat);
  body.position.y = 0.48;
  const ovenDoor = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.44, 0.06), ironMat);
  ovenDoor.position.set(0, 0.42, 0.4);
  const latch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.05), brassMat);
  latch.position.set(0, 0.56, 0.44);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.8, 12), ironMat);
  pipe.position.set(-0.34, 1.8, -0.22);
  g.add(body, ovenDoor, latch, pipe);

  // Burners & Kettle
  for (const bx of [-0.28, 0.28]) {
    for (const bz of [-0.15, 0.15]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.014, 6, 14), ironMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(bx, 0.93, bz);
      g.add(ring);
    }
  }
  const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), copperMat);
  kettle.scale.set(1, 0.85, 1);
  kettle.position.set(0.28, 1.03, 0.15);
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), brassMat);
  lid.position.set(0.28, 1.15, 0.15);
  g.add(kettle, lid);
  g.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
  g.scale.setScalar(1.32);
  return g;
}

/**
 * Helper: builds a sculpted dripping beeswax candle with wick, glowing flame & warm halo.
 */
function buildSingleCandle(
  radius: number,
  height: number,
  waxMat: THREE.Material,
  wickMat: THREE.Material,
  flameMat: THREE.Material,
  haloMat: THREE.Material,
  flameSpriteMat?: THREE.Material,
): THREE.Group {
  const c = new THREE.Group();
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 1.05, 0.0),
    new THREE.Vector2(radius * 0.98, height * 0.42),
    new THREE.Vector2(radius * 1.04, height * 0.72),
    new THREE.Vector2(radius * 0.92, height * 0.94),
    new THREE.Vector2(radius * 1.08, height),
    new THREE.Vector2(radius * 0.55, height * 0.97),
    new THREE.Vector2(0.0, height * 0.96),
  ];
  const waxBody = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), waxMat);
  c.add(waxBody);

  if (flameSpriteMat) {
    const spriteH = 0.135;
    const spriteW = Math.max(radius * 2.9, 0.095);
    const planeGeo = new THREE.PlaneGeometry(spriteW, spriteH);
    const p1 = new THREE.Mesh(planeGeo, flameSpriteMat);
    p1.position.y = height + spriteH * 0.34;
    const p2 = new THREE.Mesh(planeGeo, flameSpriteMat);
    p2.position.y = height + spriteH * 0.34;
    p2.rotation.y = Math.PI / 2;
    c.add(p1, p2);
  } else {
    const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.028, 6), wickMat);
    wick.position.y = height + 0.01;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.65, 0.068, 8), flameMat);
    flame.position.y = height + 0.052;
    const halo = new THREE.Mesh(new THREE.SphereGeometry(radius * 2.1, 10, 10), haloMat);
    halo.position.y = height + 0.055;
    c.add(wick, flame, halo);
  }
  return c;
}

/**
 * Ornate 6-Arm Forged Wrought-Iron & Tarnished-Brass Manor Chandelier with Beeswax Candles.
 */
export function buildChandelier(textures: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.wroughtIronMap,
    normalMap: textures.wroughtIronNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughnessMap: textures.wroughtIronRough,
    color: 0xccd2da,
    roughness: 0.9,
    metalness: 0.84,
    bumpMap: textures.metalBrushBump,
    bumpScale: 0.025,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xffe4ad,
    roughness: 0.84,
    metalness: 0.88,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    map: textures.beeswaxCandleMap,
    normalMap: textures.beeswaxCandleNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures.beeswaxCandleRough,
    color: 0xfff8eb,
    roughness: 0.88,
    metalness: 0.02,
    emissive: 0x3b220c,
    emissiveIntensity: 0.42,
  });
  const wickMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.95 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffca66,
    emissive: 0xff8c22,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const flameSpriteMat = new THREE.MeshBasicMaterial({
    map: textures.candleFlameMap,
    transparent: true,
    alphaTest: 0.03,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Ceiling brass rosette canopy & forged iron drop rod
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.07, 0.07, 14), brassMat);
  canopy.position.y = -0.035;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.56, 8), ironMat);
  rod.position.y = -0.32;
  const centerHub = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), brassMat);
  centerHub.position.y = -0.58;
  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 8), brassMat);
  finial.rotation.x = Math.PI;
  finial.position.y = -0.7;

  // Main forged iron wheel
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.03, 10, 28), ironMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.56;
  g.add(canopy, rod, centerHub, finial, ring);

  // 6 Radial Scroll Arms, Bobeche Cups & Beeswax Candles
  const bobechePts = [
    new THREE.Vector2(0.015, 0.0),
    new THREE.Vector2(0.075, 0.028),
    new THREE.Vector2(0.068, 0.038),
    new THREE.Vector2(0.028, 0.02),
  ];
  const bobecheGeo = new THREE.LatheGeometry(bobechePts, 14);

  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2;
    const cx = Math.cos(a) * 0.48;
    const cz = Math.sin(a) * 0.48;

    // Radial support spoke
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.5, 6), ironMat);
    spoke.position.set(cx * 0.5, -0.44, cz * 0.5);
    spoke.lookAt(cx, -0.56, cz);
    spoke.rotateX(Math.PI / 2);

    const cup = new THREE.Mesh(bobecheGeo, brassMat);
    cup.position.set(cx, -0.54, cz);

    const candle = buildSingleCandle(0.032, 0.16, waxMat, wickMat, flameMat, haloMat, flameSpriteMat);
    candle.position.set(cx, -0.515, cz);
    candle.rotation.y = c * 1.1;

    g.add(spoke, cup, candle);
  }
  g.scale.setScalar(1.28);
  return g;
}

/**
 * Trio of textured Beeswax Pillar Candles on a Tarnished Brass Tray for tables & mantles.
 */
export function buildCandleCluster(textures: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures.tarnishedBrassMap,
    normalMap: textures.tarnishedBrassNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures.tarnishedBrassRough,
    color: 0xffe4ad,
    roughness: 0.84,
    metalness: 0.88,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    map: textures.beeswaxCandleMap,
    normalMap: textures.beeswaxCandleNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures.beeswaxCandleRough,
    color: 0xfff8eb,
    roughness: 0.9,
    metalness: 0.02,
    emissive: 0x382008,
    emissiveIntensity: 0.35,
  });
  const wickMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.95 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffca66,
    emissive: 0xff8c22,
    emissiveIntensity: 2.6,
  });
  const flameSpriteMat = new THREE.MeshBasicMaterial({
    map: textures.candleFlameMap,
    transparent: true,
    alphaTest: 0.03,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.02, 16), brassMat);
  tray.position.y = 0.01;
  g.add(tray);

  const specs: [number, number, number, number][] = [
    [-0.04, -0.02, 0.036, 0.18],
    [0.048, 0.02, 0.032, 0.13],
    [-0.01, 0.055, 0.028, 0.095],
  ];
  for (let i = 0; i < specs.length; i++) {
    const [cx, cz, rad, h] = specs[i];
    const c = buildSingleCandle(rad, h, waxMat, wickMat, flameMat, haloMat, flameSpriteMat);
    c.position.set(cx, 0.02, cz);
    c.rotation.y = i * 2.1;
    g.add(c);
  }
  return g;
}

/**
 * Composite Wrought-Iron & Tarnished-Brass Wall Sconce with Textured Beeswax Candle.
 */
export function buildWallSconce(textures?: HouseTextures): THREE.Group {
  const g = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures?.wroughtIronMap ?? null,
    normalMap: textures?.wroughtIronNormal ?? null,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughnessMap: textures?.wroughtIronRough ?? null,
    color: textures ? 0xc8cfd6 : 0x24272b,
    roughness: 0.9,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    map: textures?.tarnishedBrassMap ?? null,
    normalMap: textures?.tarnishedBrassNormal ?? null,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures?.tarnishedBrassRough ?? null,
    color: textures ? 0xf5dc9e : 0xc99c42,
    roughness: 0.84,
    metalness: 0.88,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    map: textures?.beeswaxCandleMap ?? null,
    normalMap: textures?.beeswaxCandleNormal ?? null,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: textures?.beeswaxCandleRough ?? null,
    color: 0xfff6e6,
    roughness: 0.9,
    emissive: 0x331c08,
    emissiveIntensity: 0.35,
  });
  const wickMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.95 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffba52,
    emissive: 0xff8c24,
    emissiveIntensity: 2.5,
  });
  const flameSpriteMat = textures?.candleFlameMap
    ? new THREE.MeshBasicMaterial({
        map: textures.candleFlameMap,
        transparent: true,
        alphaTest: 0.03,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    : undefined;
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xffb85c,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.035), brassMat);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.22), ironMat);
  arm.position.set(0, -0.04, 0.11);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.045, 0.04, 12), brassMat);
  cup.position.set(0, -0.01, 0.2);

  const candle = buildSingleCandle(0.028, 0.11, waxMat, wickMat, flameMat, haloMat, flameSpriteMat);
  candle.position.set(0, 0.01, 0.2);

  g.add(plate, arm, cup, candle);
  return g;
}
