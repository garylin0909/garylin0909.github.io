import * as THREE from 'three';

export const MAX_RENDER_SOLDIERS = 220;
export const MAX_RENDER_ZOMBIES = 220;

const GOLDEN_ANGLE = 2.399963229728653;

export const ZOMBIE_ARCHETYPES = {
  normal: {
    scale: 1.0,
    color: 0xdc2626,
    speedMult: 1.0,
    hpMult: 1.0,
    coins: 1,
    hitRadius: 0.55,
    clashDamage: 1,
  },
  runner: {
    scale: 0.85,
    color: 0xf97316,
    speedMult: 1.65,
    hpMult: 0.65,
    coins: 2,
    hitRadius: 0.50,
    clashDamage: 1,
  },
  brute: {
    scale: 1.65,
    color: 0x7e22ce,
    speedMult: 0.68,
    hpMult: 4.5,
    coins: 6,
    hitRadius: 0.90,
    clashDamage: 3,
  },
};

// 使用 InstancedMesh 僅耗費 6 個 Draw Call 即可渲染 220 名具備擺腿跑步動畫的 3D 小兵
export class SoldierCrowd {
  constructor(scene) {
    this.scene = scene;
    this.logicalCount = 4;
    this.x = 0;
    this.z = 0;
    this.targetX = 0;
    this.recoil = 0;
    this.shieldActive = false;
    this.frenzyActive = false;
    this.eliteRank = 0;
    this.isElite = false;

    // 預先計算黃金螺旋隊形偏移，讓軍團自然聚攏成圓陣
    this.offsets = [];
    for (let i = 0; i < MAX_RENDER_SOLDIERS; i++) {
      if (i === 0) {
        this.offsets.push({ ox: 0, oz: 0, phase: 0 });
      } else {
        const r = 0.34 * Math.sqrt(i);
        const theta = i * GOLDEN_ANGLE;
        this.offsets.push({
          ox: Math.cos(theta) * r,
          oz: Math.sin(theta) * r * 0.92,
          phase: (i * 0.73) % (Math.PI * 2),
        });
      }
    }

    this.boundsByCount = [{ minOz: 0, maxOz: 0, maxNegOx: 0, maxPosOx: 0, maxAbsOx: 0 }];
    let minOz = 0;
    let maxOz = 0;
    let maxNegOx = 0;
    let maxPosOx = 0;
    let maxAbsOx = 0;
    for (let i = 0; i < MAX_RENDER_SOLDIERS; i++) {
      const off = this.offsets[i];
      if (off.oz < minOz) minOz = off.oz;
      if (off.oz > maxOz) maxOz = off.oz;
      if (off.ox < maxNegOx) maxNegOx = off.ox;
      if (off.ox > maxPosOx) maxPosOx = off.ox;
      if (Math.abs(off.ox) > maxAbsOx) maxAbsOx = Math.abs(off.ox);
      this.boundsByCount.push({ minOz, maxOz, maxNegOx, maxPosOx, maxAbsOx });
    }
    this.bridgeHalfWidth = 4.55;

    // 共用材質
    this.helmetMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.15 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.65 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 });
    this.gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.6 });

    // 低多邊形平滑幾何體組件
    const helmetGeo = new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const headGeo = new THREE.SphereGeometry(0.18, 7, 6);
    const bodyGeo = new THREE.CapsuleGeometry(0.17, 0.26, 3, 6);
    const legGeo = new THREE.CapsuleGeometry(0.07, 0.2, 2, 5);
    const gunGeo = new THREE.BoxGeometry(0.11, 0.12, 0.48);

    this.helmetMesh = this.makeInstanced(helmetGeo, this.helmetMat, MAX_RENDER_SOLDIERS, false);
    this.headMesh = this.makeInstanced(headGeo, skinMat, MAX_RENDER_SOLDIERS, false);
    this.bodyMesh = this.makeInstanced(bodyGeo, bodyMat, MAX_RENDER_SOLDIERS, true);
    this.leftLegMesh = this.makeInstanced(legGeo, legMat, MAX_RENDER_SOLDIERS, false);
    this.rightLegMesh = this.makeInstanced(legGeo, legMat, MAX_RENDER_SOLDIERS, false);
    this.gunMesh = this.makeInstanced(gunGeo, this.gunMat, MAX_RENDER_SOLDIERS, false);

    // 護盾穹頂與菁英軍團光環
    const shieldGeo = new THREE.SphereGeometry(1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.65);
    this.shieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, this.shieldMat);
    this.shieldMesh.visible = false;
    this.scene.add(this.shieldMesh);

    const auraGeo = new THREE.RingGeometry(0.76, 1.0, 28);
    auraGeo.rotateX(-Math.PI / 2);
    this.auraMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.auraMesh = new THREE.Mesh(auraGeo, this.auraMat);
    this.auraMesh.visible = false;
    this.scene.add(this.auraMesh);

    this.dummy = new THREE.Object3D();
    this.currentScale = new Array(MAX_RENDER_SOLDIERS).fill(0);
    this.currentScale[0] = 1;
  }

  makeInstanced(geo, mat, max, castShadow = false) {
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = castShadow;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  reset(initialCount = 4) {
    this.logicalCount = initialCount;
    this.x = 0;
    this.z = 0;
    this.targetX = 0;
    this.recoil = 0;
    this.setBuffVisuals({ shieldActive: false, frenzyActive: false });
    this.updateEliteState();
    const vis = this.getVisibleCount();
    for (let i = 0; i < MAX_RENDER_SOLDIERS; i++) {
      this.currentScale[i] = i < vis ? 1 : 0;
    }
  }

  setBuffVisuals({ shieldActive = false, frenzyActive = false } = {}) {
    this.shieldActive = Boolean(shieldActive);
    this.frenzyActive = Boolean(frenzyActive);
    this.shieldMesh.visible = this.shieldActive;
    if (this.frenzyActive) {
      this.gunMat.emissive.setHex(0xf43f5e);
      this.gunMat.emissiveIntensity = 0.72;
    } else {
      this.gunMat.emissive.setHex(0x000000);
      this.gunMat.emissiveIntensity = 0;
    }
  }

  updateEliteState(elapsed = 0) {
    this.eliteRank = this.logicalCount >= 120 ? 2 : this.logicalCount >= 40 ? 1 : 0;
    this.isElite = this.eliteRank > 0;
    this.auraMesh.visible = this.isElite;
    if (this.isElite) {
      const radius = this.getFormationRadius() + 0.45;
      this.auraMesh.position.set(this.x, 0.05, this.z);
      this.auraMesh.scale.set(radius, 1, radius);
      this.auraMesh.rotation.y = elapsed * 1.4;
      this.auraMat.color.setHex(this.eliteRank === 2 ? 0xfacc15 : 0x38bdf8);
    }
    if (this.eliteRank === 2) {
      this.helmetMat.emissive.setHex(0xb45309);
      this.helmetMat.emissiveIntensity = 0.45;
    } else {
      this.helmetMat.emissive.setHex(0x000000);
      this.helmetMat.emissiveIntensity = 0;
    }
  }

  getVisibleCount() {
    return Math.min(MAX_RENDER_SOLDIERS, Math.max(0, Math.round(this.logicalCount)));
  }

  getFormationRadius() {
    const vis = this.getVisibleCount();
    if (vis <= 1) return 0.35;
    return Math.min(2.7, 0.34 * Math.sqrt(vis) + 0.25);
  }

  getFrontMinOz() {
    return this.boundsByCount[this.getVisibleCount()].minOz;
  }

  getFrontZ() {
    return this.z + this.getFrontMinOz();
  }

  clampFrontZ(minFrontZ) {
    const minCenterZ = minFrontZ - this.getFrontMinOz();
    if (this.z < minCenterZ) {
      this.z = minCenterZ;
    }
  }

  getWidthExtent() {
    const vis = this.getVisibleCount();
    if (vis <= 1) return 0.35;
    return Math.min(this.bridgeHalfWidth, this.boundsByCount[vis].maxAbsOx + 0.22);
  }

  getSoldierWorldXZ(idx, bridgeHalfWidth = this.bridgeHalfWidth) {
    const vis = this.getVisibleCount();
    const bounds = this.boundsByCount[Math.max(1, vis, idx + 1)];
    const off = this.offsets[idx];
    const safeHalf = Math.max(0.5, bridgeHalfWidth - 0.15);
    const availLeft = Math.max(0.2, safeHalf + this.x);
    const availRight = Math.max(0.2, safeHalf - this.x);
    let ox = off.ox;
    if (ox < 0 && bounds.maxNegOx < -availLeft) {
      ox *= availLeft / (-bounds.maxNegOx);
    } else if (ox > 0 && bounds.maxPosOx > availRight) {
      ox *= availRight / bounds.maxPosOx;
    }
    const px = THREE.MathUtils.clamp(this.x + ox, -bridgeHalfWidth, bridgeHalfWidth);
    return { x: px, z: this.z + off.oz };
  }

  setWeaponTint(weaponId) {
    if (weaponId === 'shotgun') this.gunMat.color.setHex(0x9a3412);
    else if (weaponId === 'gatling') this.gunMat.color.setHex(0x0284c7);
    else if (weaponId === 'plasma') this.gunMat.color.setHex(0x9333ea);
    else this.gunMat.color.setHex(0x1e293b);
  }

  triggerRecoil() {
    this.recoil = 0.13;
  }

  // 取得前排發射點清單
  getMuzzlePoints(maxShooters = 18) {
    const vis = this.getVisibleCount();
    if (vis <= 0) return [];
    const count = Math.min(vis, maxShooters);
    const points = [];
    const step = vis / count;

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(i * step);
      const pos = this.getSoldierWorldXZ(idx, this.bridgeHalfWidth);
      points.push({ x: pos.x, y: 0.68, z: pos.z - 0.36 });
    }
    return points;
  }

  update(dt, elapsed, bridgeHalfWidth = 4.55) {
    this.bridgeHalfWidth = bridgeHalfWidth;
    const vis = this.getVisibleCount();
    this.recoil = Math.max(0, this.recoil - dt * 1.4);

    // 平滑追蹤玩家目標 X，並依隊伍半徑限制不超出橋面護欄
    const maxCenterOffset = Math.max(2.85, bridgeHalfWidth - Math.min(1.7, this.getWidthExtent() * 0.55));
    const clampedTarget = THREE.MathUtils.clamp(this.targetX, -maxCenterOffset, maxCenterOffset);
    this.x = THREE.MathUtils.lerp(this.x, clampedTarget, Math.min(1, dt * 16));

    this.updateEliteState(elapsed);

    if (this.shieldActive) {
      const sRad = (this.getFormationRadius() + 0.55) * (1 + Math.sin(elapsed * 6) * 0.03);
      this.shieldMesh.position.set(this.x, 0.2, this.z);
      this.shieldMesh.scale.set(sRad, sRad * 0.88, sRad);
      this.shieldMesh.rotation.y = elapsed * 0.9;
    }

    const dummy = this.dummy;

    for (let i = 0; i < MAX_RENDER_SOLDIERS; i++) {
      const active = i < vis;
      const targetS = active ? 1 : 0;
      this.currentScale[i] = THREE.MathUtils.lerp(this.currentScale[i], targetS, Math.min(1, dt * 14));
      const s = this.currentScale[i];

      if (s < 0.02) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        this.helmetMesh.setMatrixAt(i, dummy.matrix);
        this.headMesh.setMatrixAt(i, dummy.matrix);
        this.bodyMesh.setMatrixAt(i, dummy.matrix);
        this.leftLegMesh.setMatrixAt(i, dummy.matrix);
        this.rightLegMesh.setMatrixAt(i, dummy.matrix);
        this.gunMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const off = this.offsets[i];
      const { x: px, z: pz } = this.getSoldierWorldXZ(i, bridgeHalfWidth);

      const runCycle = elapsed * 15 + off.phase;
      const bob = Math.abs(Math.sin(runCycle)) * 0.11;
      const legSwing = Math.sin(runCycle) * 0.55;

      // 身體
      dummy.position.set(px, (0.58 + bob) * s, pz);
      dummy.rotation.set(-0.08, 0, Math.sin(runCycle * 0.5) * 0.05);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      this.bodyMesh.setMatrixAt(i, dummy.matrix);

      // 頭部
      dummy.position.set(px, (0.96 + bob) * s, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.headMesh.setMatrixAt(i, dummy.matrix);

      // 鋼盔
      dummy.position.set(px, (1.01 + bob) * s, pz);
      dummy.rotation.set(-0.12, 0, 0);
      dummy.updateMatrix();
      this.helmetMesh.setMatrixAt(i, dummy.matrix);

      // 左腿與右腿擺動
      dummy.position.set(px - 0.09 * s, (0.24 + bob * 0.3) * s, pz);
      dummy.rotation.set(legSwing, 0, 0);
      dummy.updateMatrix();
      this.leftLegMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(px + 0.09 * s, (0.24 + bob * 0.3) * s, pz);
      dummy.rotation.set(-legSwing, 0, 0);
      dummy.updateMatrix();
      this.rightLegMesh.setMatrixAt(i, dummy.matrix);

      // 步槍（含開火後座力）
      dummy.position.set(px + 0.14 * s, (0.64 + bob) * s, pz - (0.24 - this.recoil) * s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.gunMesh.setMatrixAt(i, dummy.matrix);
    }

    this.helmetMesh.count = MAX_RENDER_SOLDIERS;
    this.headMesh.count = MAX_RENDER_SOLDIERS;
    this.bodyMesh.count = MAX_RENDER_SOLDIERS;
    this.leftLegMesh.count = MAX_RENDER_SOLDIERS;
    this.rightLegMesh.count = MAX_RENDER_SOLDIERS;
    this.gunMesh.count = MAX_RENDER_SOLDIERS;

    this.helmetMesh.instanceMatrix.needsUpdate = true;
    this.headMesh.instanceMatrix.needsUpdate = true;
    this.bodyMesh.instanceMatrix.needsUpdate = true;
    this.leftLegMesh.instanceMatrix.needsUpdate = true;
    this.rightLegMesh.instanceMatrix.needsUpdate = true;
    this.gunMesh.instanceMatrix.needsUpdate = true;
  }
}

// 敵方殭屍軍團批次渲染器（支援普通、疾行、重裝巨型變異體）
export class ZombieHordeManager {
  constructor(scene) {
    this.scene = scene;
    this.zombies = [];

    const headGeo = new THREE.SphereGeometry(0.2, 7, 6);
    const bodyGeo = new THREE.CapsuleGeometry(0.18, 0.28, 3, 6);
    const armGeo = new THREE.BoxGeometry(0.09, 0.09, 0.36);

    const headMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.55 });
    const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
    const armMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, roughness: 0.55 });

    this.headMesh = this.makeInstanced(headGeo, headMat, MAX_RENDER_ZOMBIES, false);
    this.bodyMesh = this.makeInstanced(bodyGeo, bodyMat, MAX_RENDER_ZOMBIES, true);
    this.leftArmMesh = this.makeInstanced(armGeo, armMat, MAX_RENDER_ZOMBIES, false);
    this.rightArmMesh = this.makeInstanced(armGeo, armMat, MAX_RENDER_ZOMBIES, false);

    this.dummy = new THREE.Object3D();
    this.baseColor = new THREE.Color(0xdc2626);
    this.flashColor = new THREE.Color(0xffffff);
    this.tempColor = new THREE.Color();
  }

  makeInstanced(geo, mat, max, castShadow = false) {
    const mesh = new THREE.InstancedMesh(geo, mat, max);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.castShadow = castShadow;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  clear() {
    this.zombies.length = 0;
    this.syncInstances(0);
  }

  spawnWave(wave) {
    const baseZ = wave.z ?? wave.spawnZ ?? -80;
    const centerX = wave.centerX ?? 0;
    const spreadX = wave.spreadX ?? 4.0;
    const count = wave.count || 0;
    const eliteMix = wave.eliteMix || {};
    const bruteCount = Math.round(count * (eliteMix.bruteRatio || 0));
    const runnerCount = Math.round(count * (eliteMix.runnerRatio || 0));
    const activeRange = wave.triggerZ ? Math.max(40, Math.abs(baseZ - wave.triggerZ) + 6) : 58;

    for (let i = 0; i < count; i++) {
      if (this.zombies.length >= MAX_RENDER_ZOMBIES) break;
      const type = i < bruteCount ? 'brute' : i < bruteCount + runnerCount ? 'runner' : 'normal';
      const arch = ZOMBIE_ARCHETYPES[type];
      const r = 0.42 * Math.sqrt(i);
      const theta = i * GOLDEN_ANGLE;
      const x = THREE.MathUtils.clamp(
        centerX + Math.cos(theta) * Math.min(spreadX, r * 1.35),
        -4.3,
        4.3
      );
      const z = baseZ - Math.abs(Math.sin(theta)) * r * 1.5 - (i % 5) * 0.45;
      const hp = Math.max(1, Math.round((wave.hp || 5) * arch.hpMult));
      const baseSpeed = (wave.speed || (3.2 + Math.random() * 0.9)) * arch.speedMult;

      this.zombies.push({
        x,
        z,
        hp,
        maxHp: hp,
        speed: baseSpeed,
        phase: Math.random() * Math.PI * 2,
        flash: 0,
        activeRange,
        type,
        archetype: type,
        scale: arch.scale,
        colorHex: arch.color,
        coins: arch.coins,
        hitRadius: arch.hitRadius,
        clashDamage: arch.clashDamage,
      });
    }
  }

  spawnMinions(centerX, centerZ, count = 4, hp = 8, eliteMix = { runnerRatio: 0.4, bruteRatio: 0 }) {
    const bruteCount = Math.round(count * (eliteMix.bruteRatio || 0));
    const runnerCount = Math.round(count * (eliteMix.runnerRatio || 0));

    for (let i = 0; i < count; i++) {
      if (this.zombies.length >= MAX_RENDER_ZOMBIES) break;
      const type = i < bruteCount ? 'brute' : i < bruteCount + runnerCount ? 'runner' : 'normal';
      const arch = ZOMBIE_ARCHETYPES[type];
      const spread = (i - (count - 1) / 2) * 1.05;
      const x = THREE.MathUtils.clamp(centerX + spread + (Math.random() - 0.5) * 0.5, -4.2, 4.2);
      const z = centerZ + (Math.random() - 0.5) * 1.2;
      const finalHp = Math.max(1, Math.round(hp * arch.hpMult));

      this.zombies.push({
        x,
        z,
        hp: finalHp,
        maxHp: finalHp,
        speed: (3.6 + Math.random() * 0.7) * arch.speedMult,
        phase: Math.random() * Math.PI * 2,
        flash: 0,
        activeRange: 999,
        type,
        archetype: type,
        scale: arch.scale,
        colorHex: arch.color,
        coins: arch.coins,
        hitRadius: arch.hitRadius,
        clashDamage: arch.clashDamage,
      });
    }
  }

  update(dt, elapsed, playerZ, playerX) {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const zmb = this.zombies[i];
      zmb.flash = Math.max(0, zmb.flash - dt * 7);

      const range = zmb.activeRange || 58;
      if (playerZ < zmb.z + range) {
        zmb.z += zmb.speed * dt;
        const dx = playerX - zmb.x;
        zmb.x += THREE.MathUtils.clamp(dx, -1, 1) * 0.65 * dt;
        zmb.x = THREE.MathUtils.clamp(zmb.x, -4.4, 4.4);
      }

      if (zmb.z > playerZ + 12) {
        this.zombies.splice(i, 1);
      }
    }

    this.syncInstances(elapsed);
  }

  syncInstances(elapsed) {
    const dummy = this.dummy;
    const count = Math.min(this.zombies.length, MAX_RENDER_ZOMBIES);

    for (let i = 0; i < MAX_RENDER_ZOMBIES; i++) {
      if (i >= count) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        this.headMesh.setMatrixAt(i, dummy.matrix);
        this.bodyMesh.setMatrixAt(i, dummy.matrix);
        this.leftArmMesh.setMatrixAt(i, dummy.matrix);
        this.rightArmMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const zmb = this.zombies[i];
      const s = zmb.scale || 1;
      const wobble = Math.sin(elapsed * (zmb.type === 'runner' ? 16 : 11) + zmb.phase);
      const bob = Math.abs(wobble) * 0.1 * s;

      dummy.scale.set(s, s, s);

      // 身體微前傾搖晃
      dummy.position.set(zmb.x, 0.58 * s + bob, zmb.z);
      dummy.rotation.set(0.18, 0, wobble * 0.14);
      dummy.updateMatrix();
      this.bodyMesh.setMatrixAt(i, dummy.matrix);
      this.bodyMesh.setColorAt(
        i,
        zmb.flash > 0 ? this.flashColor : this.tempColor.setHex(zmb.colorHex || 0xdc2626)
      );

      // 殭屍綠頭
      dummy.position.set(zmb.x, 0.98 * s + bob, zmb.z + 0.05 * s);
      dummy.rotation.set(0, 0, wobble * 0.12);
      dummy.updateMatrix();
      this.headMesh.setMatrixAt(i, dummy.matrix);

      // 往前伸出的雙手
      dummy.position.set(zmb.x - 0.19 * s, 0.72 * s + bob, zmb.z + 0.22 * s);
      dummy.rotation.set(0.15 + wobble * 0.15, 0, 0);
      dummy.updateMatrix();
      this.leftArmMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(zmb.x + 0.19 * s, 0.72 * s + bob, zmb.z + 0.22 * s);
      dummy.rotation.set(0.15 - wobble * 0.15, 0, 0);
      dummy.updateMatrix();
      this.rightArmMesh.setMatrixAt(i, dummy.matrix);
    }

    this.headMesh.instanceMatrix.needsUpdate = true;
    this.bodyMesh.instanceMatrix.needsUpdate = true;
    this.leftArmMesh.instanceMatrix.needsUpdate = true;
    this.rightArmMesh.instanceMatrix.needsUpdate = true;
    if (this.bodyMesh.instanceColor) {
      this.bodyMesh.instanceColor.needsUpdate = true;
    }
  }
}
