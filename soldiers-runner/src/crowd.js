import * as THREE from 'three';

export const MAX_RENDER_SOLDIERS = 220;
export const MAX_RENDER_ZOMBIES = 180;

const GOLDEN_ANGLE = 2.399963229728653;

// 使用 InstancedMesh 僅耗費 6 個 Draw Call 即可渲染 220 名具備擺腿跑步動畫的 3D 小兵
export class SoldierCrowd {
  constructor(scene) {
    this.scene = scene;
    this.logicalCount = 4;
    this.x = 0;
    this.z = 0;
    this.targetX = 0;
    this.recoil = 0;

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

    // 共用材質
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.15 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xfed7aa, roughness: 0.65 });
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45 });
    const legMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.6 });
    this.gunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.6 });

    // 低多邊形平滑幾何體組件（遠景視覺完全一致，頂點數降低 65%）
    const helmetGeo = new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.62);
    const headGeo = new THREE.SphereGeometry(0.18, 7, 6);
    const bodyGeo = new THREE.CapsuleGeometry(0.17, 0.26, 3, 6);
    const legGeo = new THREE.CapsuleGeometry(0.07, 0.2, 2, 5);
    const gunGeo = new THREE.BoxGeometry(0.11, 0.12, 0.48);

    this.helmetMesh = this.makeInstanced(helmetGeo, helmetMat, MAX_RENDER_SOLDIERS, false);
    this.headMesh = this.makeInstanced(headGeo, skinMat, MAX_RENDER_SOLDIERS, false);
    this.bodyMesh = this.makeInstanced(bodyGeo, bodyMat, MAX_RENDER_SOLDIERS, true);
    this.leftLegMesh = this.makeInstanced(legGeo, legMat, MAX_RENDER_SOLDIERS, false);
    this.rightLegMesh = this.makeInstanced(legGeo, legMat, MAX_RENDER_SOLDIERS, false);
    this.gunMesh = this.makeInstanced(gunGeo, this.gunMat, MAX_RENDER_SOLDIERS, false);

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

  getVisibleCount() {
    return Math.min(MAX_RENDER_SOLDIERS, Math.max(0, Math.round(this.logicalCount)));
  }

  getFormationRadius() {
    const vis = this.getVisibleCount();
    if (vis <= 1) return 0.35;
    return Math.min(2.7, 0.34 * Math.sqrt(vis) + 0.25);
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

  // 取得前排發射點清單（限制同時產生的實體子彈數，傷害自動按總兵力放大）
  getMuzzlePoints(maxShooters = 18) {
    const vis = this.getVisibleCount();
    if (vis <= 0) return [];
    const count = Math.min(vis, maxShooters);
    const points = [];
    const step = vis / count;
    const bridgeHalf = 4.65;

    for (let i = 0; i < count; i++) {
      const idx = Math.floor(i * step);
      const off = this.offsets[idx];
      const sx = THREE.MathUtils.clamp(this.x + off.ox, -bridgeHalf, bridgeHalf);
      const sz = this.z + off.oz - 0.36;
      points.push({ x: sx, y: 0.68, z: sz });
    }
    return points;
  }

  update(dt, elapsed, bridgeHalfWidth = 4.65) {
    const vis = this.getVisibleCount();
    this.recoil = Math.max(0, this.recoil - dt * 1.4);

    // 平滑追蹤玩家目標 X，並依隊伍半徑限制不超出橋面護欄
    const maxCenterOffset = Math.max(1.8, bridgeHalfWidth - Math.min(1.6, this.getFormationRadius() * 0.55));
    const clampedTarget = THREE.MathUtils.clamp(this.targetX, -maxCenterOffset, maxCenterOffset);
    this.x = THREE.MathUtils.lerp(this.x, clampedTarget, Math.min(1, dt * 16));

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
      // 靠近橋邊時自動微幅內縮側翼士兵，避免懸空在海面上
      const rawX = this.x + off.ox;
      const px = THREE.MathUtils.clamp(rawX, -bridgeHalfWidth, bridgeHalfWidth);
      const pz = this.z + off.oz;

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

// 敵方殭屍紅軍批次渲染器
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
    for (let i = 0; i < wave.count; i++) {
      if (this.zombies.length >= MAX_RENDER_ZOMBIES) break;
      const r = 0.42 * Math.sqrt(i);
      const theta = i * GOLDEN_ANGLE;
      const x = THREE.MathUtils.clamp(
        wave.centerX + Math.cos(theta) * Math.min(wave.spreadX, r * 1.35),
        -4.3,
        4.3
      );
      const z = wave.z - Math.abs(Math.sin(theta)) * r * 1.5 - (i % 5) * 0.45;
      this.zombies.push({
        x,
        z,
        hp: wave.hp,
        maxHp: wave.hp,
        speed: 3.2 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
        flash: 0,
        activeZ: wave.z + 52,
      });
    }
  }

  update(dt, elapsed, playerZ, playerX) {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const zmb = this.zombies[i];
      zmb.flash = Math.max(0, zmb.flash - dt * 7);

      if (playerZ < zmb.z + 58) {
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
      const wobble = Math.sin(elapsed * 11 + zmb.phase);
      const bob = Math.abs(wobble) * 0.1;

      dummy.scale.set(1, 1, 1);

      dummy.position.set(zmb.x, 0.58 + bob, zmb.z);
      dummy.rotation.set(0.18, 0, wobble * 0.14);
      dummy.updateMatrix();
      this.bodyMesh.setMatrixAt(i, dummy.matrix);
      this.bodyMesh.setColorAt(i, zmb.flash > 0 ? this.flashColor : this.baseColor);

      dummy.position.set(zmb.x, 0.98 + bob, zmb.z + 0.05);
      dummy.rotation.set(0, 0, wobble * 0.12);
      dummy.updateMatrix();
      this.headMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(zmb.x - 0.19, 0.72 + bob, zmb.z + 0.22);
      dummy.rotation.set(0.15 + wobble * 0.15, 0, 0);
      dummy.updateMatrix();
      this.leftArmMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(zmb.x + 0.19, 0.72 + bob, zmb.z + 0.22);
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
