import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js";

function makeSilhouetteMat(color = 0x0b0d14, emissive = 0x000000, emissiveIntensity = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.25,
    emissive,
    emissiveIntensity,
  });
}

function buildWeaponMesh(kind, bodyMat, bladeMat, accentHex) {
  const g = new THREE.Group();
  if (kind === "naginata") {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 1.55, 8), bodyMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.x = 0.52;
    g.add(shaft);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.08), makeSilhouetteMat(0x283244, accentHex, 0.25));
    guard.position.x = 1.24;
    g.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.02), bladeMat);
    blade.position.x = 1.6;
    g.add(blade);
  } else if (kind === "dual") {
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.22, 8), bodyMat);
    hilt.rotation.z = Math.PI / 2;
    g.add(hilt);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.08), makeSilhouetteMat(0x283244, accentHex, 0.25));
    guard.position.x = 0.1;
    g.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.052, 0.018), bladeMat);
    blade.position.x = 0.54;
    g.add(blade);
  } else {
    // katana
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 8), bodyMat);
    hilt.rotation.z = Math.PI / 2;
    g.add(hilt);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.09), makeSilhouetteMat(0x283244, accentHex, 0.22));
    guard.position.x = 0.12;
    g.add(guard);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.055, 0.018), bladeMat);
    blade.position.x = 0.72;
    g.add(blade);
  }
  return g;
}

function buildNinjaRig(accentHex) {
  const root = new THREE.Group();
  const bodyMat = makeSilhouetteMat(0x0b0d14, 0x0d1424, 0.22);
  const accentMat = new THREE.MeshBasicMaterial({ color: accentHex });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe7f5,
    roughness: 0.2,
    metalness: 0.9,
    emissive: accentHex,
    emissiveIntensity: 0.3,
  });

  const hips = new THREE.Group();
  hips.position.y = 0.92;
  root.add(hips);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 12), bodyMat);
  torso.position.y = 0.34;
  hips.add(torso);

  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.14, 12), makeSilhouetteMat(accentHex, accentHex, 0.35));
  sash.position.y = 0.08;
  hips.add(sash);

  const head = new THREE.Group();
  head.position.set(0, 0.78, 0);
  hips.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), bodyMat);
  head.add(skull);

  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.036, 0.12), accentMat);
  eye.position.set(0.13, 0.02, 0.07);
  head.add(eye);
  const eye2 = eye.clone();
  eye2.position.z = -0.07;
  head.add(eye2);

  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.028, 6, 18), makeSilhouetteMat(accentHex, accentHex, 0.4));
  headband.rotation.x = Math.PI / 2;
  headband.position.y = 0.07;
  head.add(headband);

  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.025), makeSilhouetteMat(accentHex, accentHex, 0.3));
  tail.position.set(-0.34, 0.06, 0);
  head.add(tail);

  const armR = new THREE.Group();
  armR.position.set(0.05, 0.54, 0.22);
  hips.add(armR);
  const upperR = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), bodyMat);
  upperR.position.y = -0.18;
  armR.add(upperR);

  const foreR = new THREE.Group();
  foreR.position.set(0, -0.34, 0);
  armR.add(foreR);
  const lowerR = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.26, 4, 8), bodyMat);
  lowerR.position.y = -0.15;
  foreR.add(lowerR);

  const swordMount = new THREE.Group();
  swordMount.position.set(0.02, -0.28, 0);
  foreR.add(swordMount);

  const armL = new THREE.Group();
  armL.position.set(-0.04, 0.54, -0.22);
  hips.add(armL);
  const upperL = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.38, 4, 8), bodyMat);
  upperL.position.y = -0.22;
  armL.add(upperL);

  const leftSwordMount = new THREE.Group();
  leftSwordMount.position.set(0.02, -0.36, 0);
  armL.add(leftSwordMount);

  const trailGeo = new THREE.RingGeometry(0.85, 1.52, 24, 1, -Math.PI * 0.48, Math.PI * 0.96);
  const trailMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const trail = new THREE.Mesh(trailGeo, trailMat);
  trail.position.set(0.55, 0.42, 0);
  hips.add(trail);

  const legR = new THREE.Group();
  legR.position.set(0.05, 0, 0.12);
  hips.add(legR);
  const thighR = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.54, 4, 8), bodyMat);
  thighR.position.y = -0.36;
  legR.add(thighR);

  const legL = new THREE.Group();
  legL.position.set(-0.05, 0, -0.12);
  hips.add(legL);
  const thighL = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.54, 4, 8), bodyMat);
  thighL.position.y = -0.36;
  legL.add(thighL);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 20),
    new THREE.MeshBasicMaterial({ color: 0x05070c, transparent: true, opacity: 0.45 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  const rig = {
    root, hips, head, tail, armR, foreR, armL, legR, legL,
    sword: swordMount, leftSword: leftSwordMount, trail, bodyMat, shadow,
    weaponId: null,
  };

  rig.setWeapon = (weaponId) => {
    if (rig.weaponId === weaponId) return;
    rig.weaponId = weaponId;
    while (swordMount.children.length) swordMount.remove(swordMount.children[0]);
    while (leftSwordMount.children.length) leftSwordMount.remove(leftSwordMount.children[0]);
    swordMount.add(buildWeaponMesh(weaponId, bodyMat, bladeMat, accentHex));
    if (weaponId === "dual") {
      leftSwordMount.add(buildWeaponMesh("dual", bodyMat, bladeMat, accentHex));
    }
  };
  rig.setWeapon("katana");
  return rig;
}

function animateRig(rig, f, nowSec) {
  rig.setWeapon(f.weapon || "katana");
  rig.root.position.set(f.x, f.y, 0);
  rig.root.rotation.y = f.facing >= 0 ? 0 : Math.PI;
  rig.shadow.position.y = -f.y + 0.02;
  rig.shadow.scale.setScalar(Math.max(0.45, 1 - f.y * 0.16));

  rig.tail.rotation.z = Math.sin(nowSec * 6.5 + (f.id === "cpu" ? 1.5 : 0)) * 0.24 - 0.14;
  rig.trail.material.opacity = 0;

  if (f.flashTime > 0) {
    rig.bodyMat.emissive.setHex(0xffffff);
    rig.bodyMat.emissiveIntensity = 0.58;
  } else if (f.state === "special") {
    rig.bodyMat.emissive.setHex(f.id === "cpu" ? 0xff4d6d : 0x52d6ff);
    rig.bodyMat.emissiveIntensity = 0.65;
  } else {
    rig.bodyMat.emissive.setHex(0x0d1424);
    rig.bodyMat.emissiveIntensity = 0.22;
  }

  rig.hips.rotation.set(0, 0, 0);
  rig.hips.position.y = 0.92;
  rig.head.rotation.set(0, 0, 0);
  rig.armR.rotation.set(0, 0, 0);
  rig.foreR.rotation.set(0, 0, 0);
  rig.armL.rotation.set(0, 0, 0);
  rig.legR.rotation.set(0, 0, 0);
  rig.legL.rotation.set(0, 0, 0);
  rig.sword.rotation.set(0, 0, 0);
  rig.leftSword.rotation.set(0, 0, 0);

  if (f.state === "idle") {
    const b = Math.sin(nowSec * 3.4);
    rig.hips.position.y = 0.9 + b * 0.03;
    rig.hips.rotation.z = -0.06;
    rig.armR.rotation.z = 0.45 + b * 0.06;
    rig.foreR.rotation.z = 0.35;
    rig.sword.rotation.z = -0.35;
    rig.armL.rotation.z = -0.5 + b * 0.05;
    rig.legR.rotation.z = -0.18;
    rig.legL.rotation.z = 0.22;
  } else if (f.state === "walk") {
    const w = nowSec * 12;
    rig.hips.position.y = 0.9 + Math.abs(Math.sin(w)) * 0.06;
    rig.hips.rotation.z = -0.14;
    rig.legR.rotation.z = Math.sin(w) * 0.52;
    rig.legL.rotation.z = -Math.sin(w) * 0.52;
    rig.armR.rotation.z = 0.4 + Math.cos(w) * 0.2;
    rig.foreR.rotation.z = 0.35;
    rig.armL.rotation.z = -0.45 - Math.cos(w) * 0.2;
  } else if (f.state === "jump") {
    rig.hips.rotation.z = -0.12;
    rig.legR.rotation.z = 0.55;
    rig.legL.rotation.z = -0.42;
    rig.armR.rotation.z = 0.85;
    rig.armL.rotation.z = -0.7;
  } else if (f.state === "guard") {
    rig.hips.position.y = 0.84;
    rig.hips.rotation.z = 0.14;
    rig.armR.rotation.z = 1.25;
    rig.foreR.rotation.z = 0.65;
    rig.sword.rotation.z = 0.95;
    rig.armL.rotation.z = 0.6;
    rig.legR.rotation.z = -0.26;
    rig.legL.rotation.z = 0.3;
  } else if (f.state === "light") {
    const p = Math.min(1, f.stateTime / 0.34);
    const swing = p < 0.3 ? -1.1 * (p / 0.3) : 1.75 * Math.sin(((p - 0.3) / 0.7) * Math.PI * 0.65);
    rig.hips.rotation.z = -0.18 - swing * 0.1;
    rig.armR.rotation.z = 1.2 - swing * 0.95;
    rig.foreR.rotation.z = 0.18;
    rig.sword.rotation.z = -0.12;
    rig.armL.rotation.z = f.weapon === "dual" ? -0.4 + swing * 0.9 : -0.4;
    rig.legR.rotation.z = -0.35;
    rig.legL.rotation.z = 0.38;
    if (p > 0.2 && p < 0.74) {
      rig.trail.material.opacity = (1 - Math.abs(p - 0.45) * 3.2) * 0.75;
      rig.trail.rotation.z = -0.3;
      rig.trail.scale.setScalar(f.weapon === "naginata" ? 1.18 : 0.92);
    }
  } else if (f.state === "heavy") {
    const p = Math.min(1, f.stateTime / 0.62);
    if (p < 0.34) {
      const wind = p / 0.34;
      rig.hips.rotation.z = 0.22 * wind;
      rig.armR.rotation.z = 2.4 * wind;
      rig.foreR.rotation.z = 0.35;
      rig.sword.rotation.z = 0.25;
      rig.legR.rotation.z = -0.25;
      rig.legL.rotation.z = 0.32;
    } else {
      const s = (p - 0.34) / 0.66;
      rig.hips.rotation.z = -0.32 + s * 0.12;
      rig.armR.rotation.z = 2.4 - Math.min(1, s * 2.2) * 3.1;
      rig.foreR.rotation.z = 0.08;
      rig.sword.rotation.z = -0.15;
      rig.legR.rotation.z = -0.5;
      rig.legL.rotation.z = 0.55;
      if (s < 0.55) {
        rig.trail.material.opacity = (1 - s / 0.55) * 0.95;
        rig.trail.rotation.z = 0.05;
        rig.trail.scale.setScalar(f.weapon === "naginata" ? 1.48 : 1.24);
      }
    }
  } else if (f.state === "special") {
    // 必殺技：影斬り！高速ダッシュ＋巨大斬撃アーク
    const p = Math.min(1, f.stateTime / 0.68);
    rig.hips.rotation.z = -0.42;
    rig.armR.rotation.z = 2.8 - Math.min(1, p * 2.5) * 3.8;
    rig.foreR.rotation.z = 0.05;
    rig.sword.rotation.z = -0.1;
    rig.armL.rotation.z = f.weapon === "dual" ? 1.9 - Math.min(1, p * 2.5) * 2.6 : -0.9;
    rig.legR.rotation.z = -0.6;
    rig.legL.rotation.z = 0.7;
    if (p > 0.12 && p < 0.75) {
      rig.trail.material.opacity = 1.0 - Math.abs(p - 0.38) * 1.9;
      rig.trail.rotation.z = p * 1.8;
      rig.trail.scale.setScalar(1.92);
    }
  } else if (f.state === "hitstun") {
    rig.hips.rotation.z = 0.36;
    rig.head.rotation.z = 0.25;
    rig.armR.rotation.z = -0.55;
    rig.armL.rotation.z = 0.7;
    rig.legR.rotation.z = 0.12;
    rig.legL.rotation.z = -0.18;
  } else if (f.state === "ko") {
    const p = Math.min(1, f.stateTime / 0.6);
    rig.hips.position.y = 0.92 - p * 0.74;
    rig.hips.rotation.z = p * (Math.PI * 0.48);
    rig.armR.rotation.z = 0.9;
    rig.armL.rotation.z = -0.8;
  }
}

function buildStageGroup(stageId) {
  const g = new THREE.Group();
  const lanternLights = [];
  let snowSystem = null;

  if (stageId === "sunset") {
    // 夕焼けの五重塔
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(4.6, 48),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false })
    );
    sun.position.set(0, 2.7, -16);
    g.add(sun);

    const sunGlow = new THREE.Mesh(
      new THREE.CircleGeometry(7.2, 48),
      new THREE.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.28, fog: false })
    );
    sunGlow.position.set(0, 2.7, -16.2);
    g.add(sunGlow);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.4, 7.5),
      new THREE.MeshStandardMaterial({ color: 0x2a1814, roughness: 0.72, metalness: 0.15 })
    );
    floor.position.set(0, -0.2, 0);
    g.add(floor);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.12, 0.14), new THREE.MeshBasicMaterial({ color: 0xff9b54 }));
    edge.position.set(0, 0.01, 2.8);
    g.add(edge);

    // 五重塔シルエット
    const pagodaMat = new THREE.MeshBasicMaterial({ color: 0x1a0c0e });
    const px = 4.6;
    const pz = -9.5;
    for (let tier = 0; tier < 5; tier++) {
      const w = 2.6 - tier * 0.34;
      const y = 0.6 + tier * 1.15;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.9, w * 0.62), pagodaMat);
      body.position.set(px, y, pz);
      g.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.85, 0.46, 4), pagodaMat);
      roof.position.set(px, y + 0.62, pz);
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.8, 6), pagodaMat);
    spire.position.set(px, 6.7, pz);
    g.add(spire);
  } else if (stageId === "snow") {
    // 雪の神社
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 48),
      new THREE.MeshBasicMaterial({ color: 0xe6f2ff, fog: false })
    );
    moon.position.set(-1.5, 4.0, -16);
    g.add(moon);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.4, 7.5),
      new THREE.MeshStandardMaterial({ color: 0xcbd8e6, roughness: 0.9, metalness: 0.05 })
    );
    floor.position.set(0, -0.2, 0);
    g.add(floor);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.12, 0.14), new THREE.MeshBasicMaterial({ color: 0x8eaac7 }));
    edge.position.set(0, 0.01, 2.8);
    g.add(edge);

    // 朱色の鳥居
    const toriiMat = new THREE.MeshStandardMaterial({ color: 0x8b2635, roughness: 0.65 });
    for (const tx of [-2.2, 2.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 10), toriiMat);
      col.position.set(tx, 2.4, -6.5);
      g.add(col);
    }
    const kasagi = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.36, 0.45), toriiMat);
    kasagi.position.set(0, 4.9, -6.5);
    g.add(kasagi);
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.24, 0.26), toriiMat);
    nuki.position.set(0, 3.85, -6.5);
    g.add(nuki);

    // 降り積もる雪パーティクル
    const count = 140;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 20;
      positions[i * 3 + 1] = Math.random() * 8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.11, transparent: true, opacity: 0.8 });
    snowSystem = new THREE.Points(geo, mat);
    g.add(snowSystem);
  } else {
    // 月夜の竹林道場（デフォルト）
    const moon = new THREE.Mesh(
      new THREE.CircleGeometry(3.8, 48),
      new THREE.MeshBasicMaterial({ color: 0xeaf4ff, fog: false })
    );
    moon.position.set(0, 3.6, -16);
    g.add(moon);

    const moonGlow = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 48),
      new THREE.MeshBasicMaterial({ color: 0x6ea3db, transparent: true, opacity: 0.22, fog: false })
    );
    moonGlow.position.set(0, 3.6, -16.2);
    g.add(moonGlow);

    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.4, 7.5),
      new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.65, metalness: 0.18 })
    );
    floor.position.set(0, -0.2, 0);
    g.add(floor);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.12, 0.14), new THREE.MeshBasicMaterial({ color: 0x456085 }));
    edge.position.set(0, 0.01, 2.8);
    g.add(edge);

    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x0e1826, roughness: 0.9 });
    for (let i = 0; i < 24; i++) {
      const bx = -13 + i * 1.15 + Math.sin(i * 3.1) * 0.3;
      const bz = -4.2 - (i % 3) * 2.1;
      const h = 7.5 + (i % 4) * 1.2;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, h, 8), bambooMat);
      stem.position.set(bx, h / 2 - 0.5, bz);
      stem.rotation.z = Math.sin(i * 1.7) * 0.06;
      g.add(stem);
    }
  }

  // 共通：左右の石灯籠
  const postMat = new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.9 });
  for (const lx of [-5.8, 5.8]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 0.32), postMat);
    post.position.set(lx, 0.68, -2.1);
    g.add(post);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.28, 4), postMat);
    cap.position.set(lx, 1.78, -2.1);
    cap.rotation.y = Math.PI / 4;
    g.add(cap);
    const flame = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xffb95e })
    );
    flame.position.set(lx, 1.48, -2.1);
    g.add(flame);
    const pl = new THREE.PointLight(0xffa742, 2.2, 6);
    pl.position.set(lx, 1.55, -1.6);
    g.add(pl);
    lanternLights.push(pl);
  }

  return { group: g, lanternLights, snowSystem };
}

export function createShadowRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 80);
  camera.position.set(0, 2.55, 8.6);
  camera.lookAt(0, 1.35, 0);

  const hemi = new THREE.HemisphereLight(0x8bb6e8, 0x1a1e28, 0.85);
  scene.add(hemi);
  const backLight = new THREE.DirectionalLight(0xd9ecff, 1.35);
  backLight.position.set(0, 6, -9);
  scene.add(backLight);

  let currentStageId = null;
  let stageObj = null;

  function applyStage(stageId) {
    if (currentStageId === stageId && stageObj) return;
    currentStageId = stageId;
    if (stageObj) scene.remove(stageObj.group);
    stageObj = buildStageGroup(stageId);
    scene.add(stageObj.group);

    if (stageId === "sunset") {
      scene.background = new THREE.Color(0x471c21);
      scene.fog = new THREE.FogExp2(0x6e2a25, 0.036);
      hemi.color.setHex(0xffc38c);
      hemi.groundColor.setHex(0x2a1414);
      backLight.color.setHex(0xffd09a);
    } else if (stageId === "snow") {
      scene.background = new THREE.Color(0x1f3045);
      scene.fog = new THREE.FogExp2(0x3a5473, 0.04);
      hemi.color.setHex(0xd6e8ff);
      hemi.groundColor.setHex(0x5d7691);
      backLight.color.setHex(0xf0f7ff);
    } else {
      scene.background = new THREE.Color(0x111a2b);
      scene.fog = new THREE.FogExp2(0x162238, 0.042);
      hemi.color.setHex(0x8bb6e8);
      hemi.groundColor.setHex(0x1a1e28);
      backLight.color.setHex(0xd9ecff);
    }
  }
  applyStage("moon");

  const playerRig = buildNinjaRig(0x52d6ff);
  const cpuRig = buildNinjaRig(0xff4d6d);
  scene.add(playerRig.root);
  scene.add(cpuRig.root);

  const sparks = [];
  const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
  function spawnSparks(x, y, colorHex, count = 12) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.position.set(x, y, (Math.random() - 0.5) * 0.4);
      scene.add(mesh);
      const ang = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 5.8;
      sparks.push({
        mesh,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 1.8,
        vz: (Math.random() - 0.5) * 2.5,
        life: 0.28 + Math.random() * 0.26,
      });
    }
  }

  function resize() {
    const parent = canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    if (w <= 0 || h <= 0) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  function render(match, dt, nowSec) {
    applyStage(match.stageId || "moon");

    for (const ev of match.events) {
      if (ev.type === "hit") {
        const col = ev.attack === "special" ? 0x6ce7ff : 0xffe07d;
        const cnt = ev.attack === "special" ? 28 : (ev.attack === "heavy" ? 18 : 10);
        spawnSparks(ev.x, ev.y, col, cnt);
      } else if (ev.type === "guard") {
        spawnSparks(ev.x, ev.y, 0x8be9ff, 7);
      }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        scene.remove(s.mesh);
        s.mesh.material.dispose();
        sparks.splice(i, 1);
      } else {
        s.vy -= 14 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.mesh.scale.setScalar(Math.max(0.1, s.life * 2.8));
      }
    }

    if (stageObj) {
      stageObj.lanternLights.forEach((pl, idx) => {
        pl.intensity = 2.0 + Math.sin(nowSec * 9 + idx * 2.1) * 0.35;
      });
      if (stageObj.snowSystem) {
        const arr = stageObj.snowSystem.geometry.attributes.position.array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= 1.25 * dt;
          arr[i] += Math.sin(nowSec + i) * 0.35 * dt;
          if (arr[i + 1] < 0) arr[i + 1] = 8;
        }
        stageObj.snowSystem.geometry.attributes.position.needsUpdate = true;
      }
    }

    animateRig(playerRig, match.player, nowSec);
    animateRig(cpuRig, match.cpu, nowSec);

    const midX = (match.player.x + match.cpu.x) * 0.5;
    const dist = Math.abs(match.player.x - match.cpu.x);
    const targetZ = Math.max(7.2, Math.min(10.8, 5.6 + dist * 0.85));
    const sx = (Math.random() - 0.5) * match.shake;
    const sy = (Math.random() - 0.5) * match.shake;
    camera.position.x += (midX * 0.52 - camera.position.x) * 0.12 + sx;
    camera.position.y += (2.45 - camera.position.y) * 0.1 + sy;
    camera.position.z += (targetZ - camera.position.z) * 0.08;
    camera.lookAt(midX * 0.45, 1.32, 0);

    renderer.render(scene, camera);
  }

  return { render, resize, applyStage };
}
