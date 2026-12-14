import * as THREE from 'three';
import { GatePanelTexture, BarrelLabelTexture, createBarricadeTexture } from './textures.js';
import { WEAPONS } from './levels.js';

const MAX_BULLETS = 450;
const MAX_PARTICLES = 360;
const MAX_MUZZLE_FLASHES = 48;

export function disposeObject3D(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const instancedMeshes = [];
  root.traverse((obj) => {
    if (obj.isInstancedMesh && typeof obj.dispose === 'function') {
      instancedMeshes.push(obj);
    }
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => materials.add(m));
      } else {
        materials.add(obj.material);
      }
    }
  });
  instancedMeshes.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

// 子彈批次池（單一 InstancedMesh 繪製滿屏彈幕）
export class BulletPool {
  constructor(scene) {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_BULLETS);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.bullets = [];
    this.dummy = new THREE.Object3D();
    this.tempColor = new THREE.Color();
  }

  clear() {
    this.bullets.length = 0;
    this.sync();
  }

  spawn(x, y, z, vx, vz, damage, weaponKey) {
    if (this.bullets.length >= MAX_BULLETS) return;
    const isDrone = weaponKey === 'drone';
    const w = isDrone
      ? { color: 0x2dd4bf, scale: [0.18, 0.18, 0.72] }
      : WEAPONS[weaponKey] || WEAPONS.rifle;
    this.bullets.push({
      x,
      y,
      z,
      prevX: x,
      prevZ: z,
      vx,
      vz,
      damage,
      life: 1.05,
      color: w.color,
      scale: w.scale,
    });
  }

  update(dt) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.prevX = b.x;
      b.prevZ = b.z;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.life -= dt;
      if (b.life <= 0 || Math.abs(b.x) > 5.4) {
        this.bullets.splice(i, 1);
      }
    }
    this.sync();
  }

  sync() {
    const dummy = this.dummy;
    const count = this.bullets.length;
    for (let i = 0; i < MAX_BULLETS; i++) {
      if (i >= count) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        this.mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const b = this.bullets[i];
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
      dummy.scale.set(b.scale[0], b.scale[1], b.scale[2]);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
      this.tempColor.setHex(b.color);
      this.mesh.setColorAt(i, this.tempColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

// 爆汁方塊粒子池（單一 InstancedMesh）
export class ParticlePool {
  constructor(scene) {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.4 });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.particles = [];
    this.dummy = new THREE.Object3D();
    this.tempColor = new THREE.Color();
  }

  burst(x, y, z, colorHex, count = 12, speed = 7) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * spd,
        vy: 2.5 + Math.random() * speed * 0.75,
        vz: Math.sin(angle) * spd,
        rot: Math.random() * 6,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: colorHex,
      });
    }
  }

  clear() {
    this.particles.length = 0;
    this.sync();
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy -= 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += 8 * dt;
      p.life -= dt;
      if (p.y < 0.08) {
        p.y = 0.08;
        p.vy *= -0.35;
      }
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    this.sync();
  }

  sync() {
    const dummy = this.dummy;
    const count = this.particles.length;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      if (i >= count) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        this.mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const p = this.particles[i];
      const s = Math.max(0.05, (p.life / p.maxLife) * 1.25);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rot, p.rot * 0.7, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
      this.tempColor.setHex(p.color);
      this.mesh.setColorAt(i, this.tempColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

// 槍口閃光池（單一 InstancedMesh，零配置開銷）
export class MuzzleFlashPool {
  constructor(scene) {
    const geo = new THREE.SphereGeometry(0.18, 6, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_MUZZLE_FLASHES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    this.flashes = [];
    this.dummy = new THREE.Object3D();
    this.tempColor = new THREE.Color();
  }

  spawn(x, y, z, colorHex = 0xfef08a) {
    if (this.flashes.length >= MAX_MUZZLE_FLASHES) {
      this.flashes.shift();
    }
    this.flashes.push({ x, y, z, life: 0.085, maxLife: 0.085, color: colorHex });
  }

  clear() {
    this.flashes.length = 0;
    this.sync();
  }

  update(dt) {
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      this.flashes[i].life -= dt;
      if (this.flashes[i].life <= 0) {
        this.flashes.splice(i, 1);
      }
    }
    this.sync();
  }

  sync() {
    const dummy = this.dummy;
    const count = this.flashes.length;
    for (let i = 0; i < MAX_MUZZLE_FLASHES; i++) {
      if (i >= count) {
        dummy.position.set(0, -50, 0);
        dummy.scale.set(0.001, 0.001, 0.001);
        dummy.updateMatrix();
        this.mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const f = this.flashes[i];
      const s = Math.max(0.05, (f.life / f.maxLife) * 1.45);
      dummy.position.set(f.x, f.y, f.z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
      this.tempColor.setHex(f.color);
      this.mesh.setColorAt(i, this.tempColor);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) {
      this.mesh.instanceColor.needsUpdate = true;
    }
  }
}

// 數字計算門實體（支援 DPS 充能成長、可射擊倍率門與左右移動門）
export class MathGate {
  constructor(scene, cfg) {
    this.scene = scene;
    this.z = cfg.z;
    this.lane = cfg.lane || 'center';
    this.baseX = cfg.x ?? (this.lane === 'left' ? -2.42 : this.lane === 'right' ? 2.42 : 0);
    this.x = this.baseX;
    this.width = cfg.width ?? 4.55;
    this.op = cfg.op;
    this.value = cfg.value;
    this.shootable = Boolean(cfg.shootable);
    this.step = cfg.step || 1;
    this.maxValue = cfg.maxValue ?? (this.op === 'mul' ? 4 : 999);
    this.charge = 0;
    this.chargeThreshold = cfg.chargeThreshold ?? (this.op === 'mul' ? 60 : 12);
    this.moveSpeed = cfg.moveSpeed || 0;
    this.moveRange = cfg.moveRange || 0;
    this.movePhase = cfg.movePhase || 0;
    this.moveTime = 0;
    this.lastHitAt = 0;
    this.lastFxAt = 0;
    this.consumed = false;
    this._disposed = false;
    this.hitBounce = 0;

    this.group = new THREE.Group();
    this.group.position.set(this.x, 0, this.z);

    // 兩側金屬門柱
    const pillarGeo = new THREE.CylinderGeometry(0.13, 0.15, 3.1, 10);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.65, roughness: 0.25 });
    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-this.width / 2, 1.55, 0);
    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(this.width / 2, 1.55, 0);
    this.group.add(leftPillar, rightPillar);

    // 半透明發光計算面板
    this.panelTex = new GatePanelTexture(this.op, this.value, this.shootable, this.step);
    const panelGeo = new THREE.PlaneGeometry(this.width - 0.22, 2.85);
    this.panelMat = new THREE.MeshBasicMaterial({
      map: this.panelTex.texture,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.panelMesh = new THREE.Mesh(panelGeo, this.panelMat);
    this.panelMesh.position.set(0, 1.55, 0);
    this.group.add(this.panelMesh);

    scene.add(this.group);
  }

  onBulletHit(damage = this.chargeThreshold) {
    if (!this.shootable || this.consumed) {
      return { changed: false, flippedPositive: false, upgradedMul: false };
    }
    const safeDmg = Number.isFinite(damage) ? Math.max(0, damage) : 0;
    this.charge += safeDmg;
    let changed = false;
    let flippedPositive = false;
    let upgradedMul = false;

    while (this.charge >= this.chargeThreshold) {
      this.charge -= this.chargeThreshold;
      if (this.op === 'mul') {
        if (this.value >= this.maxValue) {
          this.charge = 0;
          break;
        }
        this.value = Math.min(this.maxValue, this.value + this.step);
        changed = true;
        upgradedMul = true;
      } else {
        if (this.value >= this.maxValue) {
          this.charge = 0;
          break;
        }
        const wasGood = this.isGood();
        this.value = Math.min(this.maxValue, this.value + this.step);
        const nowGood = this.isGood();
        changed = true;
        if (!wasGood && nowGood) {
          flippedPositive = true;
        }
      }
    }

    if (changed) {
      this.panelTex.draw(this.op, this.value, this.shootable, this.step);
      this.hitBounce = 1.0;
    }
    return { changed, flippedPositive, upgradedMul };
  }

  applyToCount(currentCount) {
    if (this.op === 'mul') return Math.max(1, Math.round(currentCount * this.value));
    if (this.op === 'div') return Math.floor(currentCount / Math.max(1, this.value));
    return Math.round(currentCount + this.value);
  }

  getPopupText() {
    if (this.op === 'mul') {
      const v = Number.isInteger(this.value) ? this.value : Number(this.value.toFixed(1));
      return `×${v}`;
    }
    if (this.op === 'div') return `÷${this.value}`;
    const v = Math.round(this.value);
    return v >= 0 ? `+${v}` : `${v}`;
  }

  isGood() {
    return this.panelTex.isPositive(this.op, this.value);
  }

  update(dt) {
    if (this.moveSpeed > 0 && this.moveRange > 0 && !this.consumed) {
      this.moveTime += dt;
      const maxCenter = Math.max(0, 4.55 - this.width * 0.5);
      const safeRange = Math.min(this.moveRange, Math.max(0, maxCenter - Math.abs(this.baseX)));
      const rawX = this.baseX + Math.sin(this.moveTime * this.moveSpeed + this.movePhase) * safeRange;
      this.x = THREE.MathUtils.clamp(rawX, -maxCenter, maxCenter);
      this.group.position.x = this.x;
    }

    if (this.hitBounce > 0) {
      this.hitBounce = Math.max(0, this.hitBounce - dt * 8);
      const s = 1 + Math.sin(this.hitBounce * Math.PI) * 0.11;
      this.panelMesh.scale.set(s, s, 1);
    }
  }

  destroy() {
    if (this._disposed) return;
    this._disposed = true;
    this.scene.remove(this.group);
    this.panelTex.dispose();
    disposeObject3D(this.group);
  }
}

// 滾動數字木桶（支援武器、援軍、TNT 爆破與 Buff 增益道具）
export class RollingBarrel {
  constructor(scene, cfg) {
    this.scene = scene;
    this.baseX = cfg.x ?? 0;
    this.x = this.baseX;
    this.z = cfg.z;
    this.hp = cfg.hp;
    this.maxHp = cfg.hp;
    this.rewardType = cfg.rewardType; // 'weapon' | 'soldiers' | 'tnt' | 'buff'
    this.buffType = cfg.buffType || (this.rewardType === 'buff' ? cfg.rewardValue : null);
    this.weaponId = cfg.weaponId || (this.rewardType === 'weapon' ? cfg.rewardValue : null);
    this.soldiers = cfg.soldiers ?? (this.rewardType === 'soldiers' ? cfg.rewardValue : null);
    this.rewardValue = cfg.rewardValue ?? this.weaponId ?? this.soldiers ?? this.buffType ?? 0;
    this.blastRadius = cfg.radius || cfg.blastRadius || 8.5;
    this.radius = cfg.radius || 0.95;
    this.speed = cfg.speed || 2.5;
    this.moveX = cfg.moveX || 0;
    this.moveSpeed = cfg.moveSpeed || 1.8;
    this.moveTime = 0;
    this.dead = false;
    this._disposed = false;
    this.flash = 0;

    let baseColorHex = 0xb45309;
    let bandColorHex = 0x1e293b;
    let rewardLabel = '';
    let rewardColor = '#facc15';

    if (this.rewardType === 'weapon') {
      const w = WEAPONS[this.weaponId || this.rewardValue] || WEAPONS.rifle;
      rewardLabel = `${w.icon} ${w.name}`;
      rewardColor = '#fde047';
    } else if (this.rewardType === 'tnt') {
      baseColorHex = 0xdc2626;
      bandColorHex = 0xfacc15;
      rewardLabel = '💣 TNT 爆破';
      rewardColor = '#f87171';
    } else if (this.rewardType === 'buff') {
      if (this.buffType === 'shield') {
        baseColorHex = 0x0284c7;
        bandColorHex = 0xbae6fd;
        rewardLabel = '🛡️ 護盾防護';
        rewardColor = '#38bdf8';
      } else if (this.buffType === 'frenzy') {
        baseColorHex = 0xc026d3;
        bandColorHex = 0xf9a8d4;
        rewardLabel = '⚡ 狂暴射速';
        rewardColor = '#f472b6';
      } else {
        baseColorHex = 0x0d9488;
        bandColorHex = 0x99f6e4;
        rewardLabel = '🛸 支援無人機';
        rewardColor = '#2dd4bf';
      }
    } else {
      rewardLabel = `🪖 +${this.soldiers ?? this.rewardValue} 援軍`;
      rewardColor = '#38bdf8';
    }
    this.baseColorHex = baseColorHex;

    this.group = new THREE.Group();
    this.group.position.set(this.x, 0, this.z);

    // 滾動木桶本體
    this.roller = new THREE.Group();
    this.roller.position.y = 0.85;

    const woodGeo = new THREE.CylinderGeometry(0.82, 0.82, 1.9, 16);
    woodGeo.rotateZ(Math.PI / 2);
    this.woodMat = new THREE.MeshStandardMaterial({ color: this.baseColorHex, roughness: 0.65 });
    const woodMesh = new THREE.Mesh(woodGeo, this.woodMat);
    woodMesh.castShadow = true;
    this.roller.add(woodMesh);

    const bandGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.16, 16);
    bandGeo.rotateZ(Math.PI / 2);
    const bandMat = new THREE.MeshStandardMaterial({ color: bandColorHex, metalness: 0.65, roughness: 0.3 });
    const b1 = new THREE.Mesh(bandGeo, bandMat);
    b1.position.x = -0.58;
    const b2 = new THREE.Mesh(bandGeo, bandMat);
    b2.position.x = 0.58;
    this.roller.add(b1, b2);

    this.group.add(this.roller);

    // 桶子上方懸浮 3D 預覽模型
    this.preview = this.buildPreviewModel();
    this.preview.position.set(0, 2.05, 0);
    this.group.add(this.preview);

    // 血量與獎勵名稱看板
    this.labelTex = new BarrelLabelTexture(this.hp, rewardLabel, rewardColor);
    const spriteMat = new THREE.SpriteMaterial({ map: this.labelTex.texture, transparent: true });
    this.sprite = new THREE.Sprite(spriteMat);
    this.sprite.position.set(0, 2.95, 0.2);
    this.sprite.scale.set(2.9, 1.8, 1);
    this.group.add(this.sprite);

    scene.add(this.group);
  }

  buildPreviewModel() {
    const g = new THREE.Group();
    if (this.rewardType === 'weapon') {
      const color = WEAPONS[this.weaponId || this.rewardValue]?.color || 0xfacc15;
      const mat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        metalness: 0.5,
        roughness: 0.25,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.28, 0.28), mat);
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.36, 0.2), mat);
      grip.position.set(-0.2, -0.24, 0);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.65, 8), mat);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(0.6, 0.04, 0);
      g.add(body, grip, barrel);
    } else if (this.rewardType === 'tnt') {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xdc2626,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      });
      const capMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 0.4 });
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), mat);
      const fuse = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.4, 8), capMat);
      fuse.position.y = 0.32;
      g.add(core, fuse);
    } else if (this.rewardType === 'buff') {
      const c = this.buffType === 'shield' ? 0x38bdf8 : this.buffType === 'frenzy' ? 0xf472b6 : 0x2dd4bf;
      const mat = new THREE.MeshStandardMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 0.45,
        metalness: 0.35,
        roughness: 0.2,
      });
      if (this.buffType === 'shield') {
        const shield = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 0), mat);
        g.add(shield);
      } else if (this.buffType === 'frenzy') {
        const bolt = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), mat);
        bolt.scale.set(0.75, 1.3, 0.75);
        g.add(bolt);
      } else {
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.5), mat);
        const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12), mat);
        rotor.position.y = 0.14;
        g.add(body, rotor);
      }
    } else {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.3,
      });
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mat);
      g.add(dome);
    }
    return g;
  }

  onHit(dmg) {
    this.hp -= dmg;
    this.flash = 1.0;
    if (this.hp > 0) {
      this.labelTex.update(this.hp);
    }
    return this.hp <= 0;
  }

  update(dt, elapsed, playerZ) {
    if (playerZ < this.z + 62) {
      this.z += this.speed * dt;
      this.roller.rotation.x += this.speed * dt * 1.25;
      if (this.moveX > 0) {
        this.moveTime += dt;
        this.x = THREE.MathUtils.clamp(
          this.baseX + Math.sin(this.moveTime * this.moveSpeed) * this.moveX,
          -3.5,
          3.5
        );
      }
    }

    this.preview.rotation.y = elapsed * 2.6;
    this.preview.position.y = 2.02 + Math.sin(elapsed * 4) * 0.1;

    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 9);
      this.woodMat.color.setHex(this.flash > 0.3 ? 0xffffff : this.baseColorHex);
      const s = 1 + Math.sin(this.flash * Math.PI) * 0.09;
      this.roller.scale.set(s, s, s);
    } else {
      this.woodMat.color.setHex(this.baseColorHex);
      this.roller.scale.set(1, 1, 1);
    }

    this.group.position.set(this.x, 0, this.z);
  }

  destroy() {
    if (this._disposed) return;
    this._disposed = true;
    this.dead = true;
    this.scene.remove(this.group);
    this.labelTex.dispose();
    disposeObject3D(this.group);
  }
}

// 可破壞道路障礙物（水泥路障 / 尖刺陷阱）
export class RoadBarricade {
  constructor(scene, cfg) {
    this.scene = scene;
    this.x = cfg.x ?? 0;
    this.z = cfg.z ?? -80;
    this.width = cfg.width ?? 2.6;
    this.depth = cfg.depth ?? 1.0;
    this.hp = cfg.hp ?? 30;
    this.maxHp = this.hp;
    this.kind = cfg.kind || 'concrete';
    this.dead = false;
    this._disposed = false;
    this.flash = 0;

    this.group = new THREE.Group();
    this.group.position.set(this.x, 0, this.z);

    this.barricadeTex = createBarricadeTexture(this.kind);
    this.bodyMat = new THREE.MeshStandardMaterial({
      map: this.barricadeTex,
      roughness: 0.65,
      metalness: this.kind === 'spikes' ? 0.55 : 0.15,
    });

    if (this.kind === 'spikes') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(this.width, 0.28, this.depth), this.bodyMat);
      base.position.y = 0.14;
      base.castShadow = true;
      this.group.add(base);

      const spikeMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        emissive: 0x991b1b,
        emissiveIntensity: 0.35,
        metalness: 0.75,
        roughness: 0.25,
      });
      const spikeCount = Math.max(3, Math.floor(this.width / 0.55));
      const spikeGeo = new THREE.ConeGeometry(0.18, 0.78, 6);
      for (let i = 0; i < spikeCount; i++) {
        const sx = -this.width * 0.38 + (spikeCount > 1 ? (i / (spikeCount - 1)) * (this.width * 0.76) : 0);
        const spike = new THREE.Mesh(spikeGeo, spikeMat);
        spike.position.set(sx, 0.62, 0);
        spike.castShadow = true;
        this.group.add(spike);
      }
    } else {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(this.width, 1.05, this.depth), this.bodyMat);
      wall.position.y = 0.525;
      wall.castShadow = true;
      this.group.add(wall);

      const topBevel = new THREE.Mesh(
        new THREE.BoxGeometry(this.width * 0.94, 0.22, this.depth * 0.65),
        this.bodyMat
      );
      topBevel.position.y = 1.14;
      this.group.add(topBevel);
    }

    const label = this.kind === 'spikes' ? '⚠️ 尖刺路障' : '🚧 水泥路障';
    const labelColor = this.kind === 'spikes' ? '#f87171' : '#facc15';
    this.labelTex = new BarrelLabelTexture(this.hp, label, labelColor);
    const spriteMat = new THREE.SpriteMaterial({ map: this.labelTex.texture, transparent: true });
    this.sprite = new THREE.Sprite(spriteMat);
    this.sprite.position.set(0, 2.25, 0.15);
    this.sprite.scale.set(2.7, 1.65, 1);
    this.group.add(this.sprite);

    scene.add(this.group);
  }

  onHit(dmg) {
    if (this.dead) return false;
    this.hp -= dmg;
    this.flash = 1.0;
    if (this.hp > 0) {
      this.labelTex.update(this.hp);
    } else {
      this.dead = true;
    }
    return this.hp <= 0;
  }

  getCollisionDamage() {
    if (this.kind === 'spikes') {
      return Math.max(5, Math.ceil(this.hp * 0.34));
    }
    return Math.max(3, Math.ceil(this.hp * 0.22));
  }

  update(dt, _elapsed) {
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 10);
      this.bodyMat.emissive.setHex(this.flash > 0.3 ? 0x94a3b8 : 0x000000);
    } else {
      this.bodyMat.emissive.setHex(0x000000);
    }
  }

  destroy() {
    if (this._disposed) return;
    this._disposed = true;
    this.dead = true;
    this.scene.remove(this.group);
    this.barricadeTex.dispose();
    this.labelTex.dispose();
    disposeObject3D(this.group);
  }
}

// 空中支援無人機（自動鎖定前方最近敵軍、木桶、路障或 Boss 開火）
export class SupportDrone {
  constructor(scene, cfg = {}) {
    this.scene = scene;
    this._disposed = false;
    this.active = true;
    this.x = cfg.x ?? 0;
    this.y = cfg.y ?? 2.65;
    this.z = cfg.z ?? -1.2;
    this.fireInterval = cfg.fireInterval ?? 0.18;
    this.shootAccum = 0;
    this.damage = cfg.damage ?? 2.4;

    this.group = new THREE.Group();
    this.group.position.set(this.x, this.y, this.z);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x0d9488,
      emissiveIntensity: 0.4,
      metalness: 0.7,
      roughness: 0.25,
    });
    const rotorMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.18, 0.62), bodyMat);
    this.group.add(hull);

    this.rotors = [];
    const offsets = [
      [-0.36, 0.12, -0.36],
      [0.36, 0.12, -0.36],
      [-0.36, 0.12, 0.36],
      [0.36, 0.12, 0.36],
    ];
    offsets.forEach(([ox, oy, oz]) => {
      const r = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.08), rotorMat);
      r.position.set(ox, oy, oz);
      this.rotors.push(r);
      this.group.add(r);
    });

    scene.add(this.group);
  }

  setActive(val) {
    this.active = Boolean(val);
    this.group.visible = this.active;
  }

  update(dt, elapsed = 0, crowdX = 0, crowdZ = 0, targets = null, bullets = null) {
    if (this._disposed || !this.active) return;

    const targetX = crowdX + Math.sin(elapsed * 2.2) * 1.15;
    const targetZ = crowdZ - 1.3;
    this.x = THREE.MathUtils.lerp(this.x, targetX, Math.min(1, dt * 7));
    this.z = THREE.MathUtils.lerp(this.z, targetZ, Math.min(1, dt * 10));
    this.y = 2.65 + Math.sin(elapsed * 5.2) * 0.14;
    this.group.position.set(this.x, this.y, this.z);

    for (let i = 0; i < this.rotors.length; i++) {
      this.rotors[i].rotation.y = elapsed * 24 + i;
    }

    if (bullets && targets) {
      this.shootAccum += dt;
      while (this.shootAccum >= this.fireInterval) {
        this.shootAccum -= this.fireInterval;
        const best = this.findNearestTarget(targets, crowdZ);
        if (!best) break;
        const dx = best.x - this.x;
        const dz = best.z - this.z;
        const dist = Math.hypot(dx, dz) || 1;
        const spd = 66;
        bullets.spawn(this.x, 0.72, this.z - 0.3, (dx / dist) * spd, (dz / dist) * spd, this.damage, 'drone');
      }
    }
  }

  findNearestTarget(targets, crowdZ) {
    let best = null;
    let bestDistSq = Infinity;
    const consider = (tx, tz) => {
      if (tz > crowdZ + 2 || tz < crowdZ - 64) return;
      const dx = tx - this.x;
      const dz = tz - this.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        best = { x: tx, z: tz };
      }
    };

    if (targets.zombies) {
      for (let i = 0; i < targets.zombies.length; i++) {
        consider(targets.zombies[i].x, targets.zombies[i].z);
      }
    }
    if (targets.barricades) {
      for (let i = 0; i < targets.barricades.length; i++) {
        const b = targets.barricades[i];
        if (!b.dead) consider(b.x, b.z);
      }
    }
    if (targets.barrels) {
      for (let i = 0; i < targets.barrels.length; i++) {
        const b = targets.barrels[i];
        if (!b.dead) consider(b.x, b.z);
      }
    }
    if (targets.boss && !targets.boss.dead) {
      consider(targets.boss.x, targets.boss.z);
    }
    return best;
  }

  destroy() {
    if (this._disposed) return;
    this._disposed = true;
    this.active = false;
    this.scene.remove(this.group);
    disposeObject3D(this.group);
  }
}

// 終點巨型 Boss（支援多關卡造型配色、專屬輪廓、預警衝擊波、小怪召喚與二階段狂暴）
export class GiantBoss {
  constructor(scene, z, cfgOrHp) {
    const cfg = typeof cfgOrHp === 'number' ? { hp: cfgOrHp } : cfgOrHp || {};
    this.scene = scene;
    this.x = 0;
    this.z = z;
    this.name = cfg.name || '終點巨型裝甲暴君';
    this.subtitle = cfg.subtitle || 'Armored Tyrant';
    this.maxHp = cfg.hp || 1150;
    this.hp = this.maxHp;
    this.baseColorHex = cfg.color ?? 0x991b1b;
    this.accentColorHex = cfg.accentColor ?? 0xfef08a;
    this.scale = cfg.scale ?? 1.0;
    this.attackInterval = cfg.attackInterval ?? 3.5;
    this.summonCount = cfg.summonCount ?? 4;
    this.enrageThreshold = cfg.enrageThreshold ?? 0.5;
    this.pattern = cfg.pattern || 'shockwave';
    this.enrageColorHex =
      cfg.enrageColor ??
      (this.pattern === 'slam_summon'
        ? 0xea580c
        : this.pattern === 'barrage_enrage'
          ? 0xa21caf
          : 0xdc2626);
    this.frontPadding = Math.max(2.0, 2.0 * this.scale);
    this.clashHalfWidth = 2.2 * this.scale;

    this.dead = false;
    this._disposed = false;
    this.engaged = false;
    this._justEngaged = false;
    this.phase = 1;
    this.enraged = false;
    this._justEnraged = false;
    this.flash = 0;

    this.attackTimer = 0.65;
    this.attackCount = 0;
    this.telegraphing = false;
    this.slamSwingTimer = 0;
    this.hammerArm = null;
    this.halo = null;
    this.hazards = [];
    this.hazardGroup = new THREE.Group();
    scene.add(this.hazardGroup);

    this.group = new THREE.Group();
    this.group.position.set(0, 0, z);
    this.group.scale.setScalar(this.scale);

    this.armorMat = new THREE.MeshStandardMaterial({
      color: this.baseColorHex,
      roughness: 0.35,
      metalness: 0.35,
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.78 });
    const glowMat = new THREE.MeshBasicMaterial({ color: this.accentColorHex });

    // 軀幹
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.3, 1.5), this.armorMat);
    torso.position.y = 2.4;
    torso.castShadow = true;
    this.group.add(torso);

    // 胸口核心發光體
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), glowMat);
    core.position.set(0, 2.5, 0.85);
    this.core = core;
    this.group.add(core);

    // 頭部
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 1.15), darkMat);
    head.position.y = 4.15;
    this.group.add(head);

    // 雙臂基礎群組
    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-1.75, 3.2, 0);
    const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.1, 0.85), this.armorMat);
    armMeshL.position.y = -0.85;
    this.leftArm.add(armMeshL);
    this.group.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(1.75, 3.2, 0);
    const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.1, 0.85), this.armorMat);
    armMeshR.position.y = -0.85;
    this.rightArm.add(armMeshR);
    this.group.add(this.rightArm);

    // 雙腿
    this.leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 1.0), darkMat);
    this.leftLeg.position.set(-0.68, 0.7, 0);
    this.rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.4, 1.0), darkMat);
    this.rightLeg.position.set(0.68, 0.7, 0);
    this.group.add(this.leftLeg, this.rightLeg);

    if (this.pattern === 'slam_summon') {
      // 爆破重錘領主：工業護目鏡面罩、雙斜排氣煙囪、巨型攻城戰錘與裝甲防暴盾
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.24, 0.16), glowMat);
      visor.position.set(0, 4.22, 0.58);
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.45, 1.05), steelMat);
      crest.position.set(0, 4.88, 0);
      this.group.add(visor, crest);

      // 背後雙排氣煙囪
      const stackGeo = new THREE.CylinderGeometry(0.2, 0.26, 1.55, 8);
      const tipGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.18, 8);
      [-0.78, 0.78].forEach((sx) => {
        const stack = new THREE.Mesh(stackGeo, steelMat);
        stack.position.set(sx, 3.9, -0.85);
        stack.rotation.x = -0.22;
        stack.rotation.z = sx < 0 ? 0.15 : -0.15;
        const tip = new THREE.Mesh(tipGeo, glowMat);
        tip.position.set(sx * 1.12, 4.62, -1.02);
        this.group.add(stack, tip);
      });

      // 右手巨型攻城戰錘（動畫控制點）
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.8, 8), steelMat);
      shaft.rotation.x = Math.PI / 2;
      shaft.position.set(0, -1.7, 0.9);
      const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.85), darkMat);
      hammerHead.position.set(0, -1.7, 2.25);
      const band1 = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.22, 0.24), glowMat);
      band1.position.set(0, -1.7, 1.65);
      const band2 = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.22, 0.24), glowMat);
      band2.position.set(0, -1.7, 2.85);
      this.rightArm.add(shaft, hammerHead, band1, band2);
      this.hammerArm = this.rightArm;

      // 左手裝甲防暴盾
      const riotShield = new THREE.Mesh(new THREE.BoxGeometry(0.32, 2.1, 1.45), steelMat);
      riotShield.position.set(-0.52, -0.9, 0.42);
      const shieldCore = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.95, 0.75), glowMat);
      shieldCore.position.set(-0.52, -0.9, 0.42);
      this.leftArm.add(riotShield, shieldCore);
    } else if (this.pattern === 'barrage_enrage') {
      // 深淵電漿魔神：三尖皇冠、四枚發光霓虹翼、旋轉能量光環與雙臂電漿砲管
      const eyeGeo = new THREE.BoxGeometry(0.32, 0.16, 0.12);
      const leftEye = new THREE.Mesh(eyeGeo, glowMat);
      leftEye.position.set(-0.28, 4.2, 0.58);
      const rightEye = new THREE.Mesh(eyeGeo, glowMat);
      rightEye.position.set(0.28, 4.2, 0.58);
      this.group.add(leftEye, rightEye);

      const crownGeo = new THREE.ConeGeometry(0.18, 1.05, 6);
      [-0.45, 0, 0.45].forEach((cx, idx) => {
        const spike = new THREE.Mesh(crownGeo, glowMat);
        spike.position.set(cx, idx === 1 ? 5.18 : 4.95, 0.1);
        spike.rotation.z = idx === 0 ? 0.28 : idx === 2 ? -0.28 : 0;
        this.group.add(spike);
      });

      // 四片斜展霓虹能量翼
      const wingGeo = new THREE.BoxGeometry(1.75, 0.34, 0.14);
      const wingSpecs = [
        [-1.9, 3.55, -0.82, 0.42],
        [1.9, 3.55, -0.82, -0.42],
        [-1.65, 2.65, -0.82, -0.24],
        [1.65, 2.65, -0.82, 0.24],
      ];
      wingSpecs.forEach(([wx, wy, wz, rz]) => {
        const wing = new THREE.Mesh(wingGeo, glowMat);
        wing.position.set(wx, wy, wz);
        wing.rotation.z = rz;
        this.group.add(wing);
      });

      // 背後旋轉能量光環
      this.halo = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.11, 8, 28), glowMat);
      this.halo.position.set(0, 3.1, -0.95);
      this.group.add(this.halo);

      // 雙臂電漿砲管
      const cannonGeo = new THREE.CylinderGeometry(0.24, 0.3, 1.45, 10);
      const ringGeo = new THREE.TorusGeometry(0.28, 0.06, 6, 14);
      [this.leftArm, this.rightArm].forEach((arm) => {
        const barrel = new THREE.Mesh(cannonGeo, darkMat);
        barrel.rotation.x = Math.PI / 2;
        barrel.position.set(0, -1.55, 0.65);
        const muzzleRing = new THREE.Mesh(ringGeo, glowMat);
        muzzleRing.position.set(0, -1.55, 1.38);
        arm.add(barrel, muzzleRing);
      });
    } else {
      // 裝甲暴君（Stage 1）：前胸重裝甲盾板、雙角、層疊肩甲與尖刺重拳
      const eyeGeo = new THREE.BoxGeometry(0.32, 0.16, 0.1);
      const leftEye = new THREE.Mesh(eyeGeo, glowMat);
      leftEye.position.set(-0.28, 4.2, 0.58);
      const rightEye = new THREE.Mesh(eyeGeo, glowMat);
      rightEye.position.set(0.28, 4.2, 0.58);
      this.group.add(leftEye, rightEye);

      const hornGeo = new THREE.ConeGeometry(0.22, 0.95, 8);
      const leftHorn = new THREE.Mesh(hornGeo, glowMat);
      leftHorn.position.set(-0.75, 4.85, 0);
      leftHorn.rotation.z = 0.45;
      const rightHorn = new THREE.Mesh(hornGeo, glowMat);
      rightHorn.position.set(0.75, 4.85, 0);
      rightHorn.rotation.z = -0.45;
      this.group.add(leftHorn, rightHorn);

      // 胸前重裝盾板
      const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.45, 0.32), steelMat);
      chestPlate.position.set(0, 2.38, 0.72);
      this.group.add(chestPlate);

      // 層疊肩甲與尖刺護手
      const pauldronGeo = new THREE.BoxGeometry(1.18, 0.55, 1.15);
      const gauntletGeo = new THREE.BoxGeometry(1.02, 0.72, 1.02);
      const spikeGeo = new THREE.ConeGeometry(0.14, 0.45, 6);
      [this.leftArm, this.rightArm].forEach((arm) => {
        const pauldron = new THREE.Mesh(pauldronGeo, steelMat);
        pauldron.position.set(0, 0.15, 0);
        const gauntlet = new THREE.Mesh(gauntletGeo, darkMat);
        gauntlet.position.set(0, -1.65, 0.1);
        const knuckle = new THREE.Mesh(spikeGeo, glowMat);
        knuckle.rotation.x = Math.PI / 2;
        knuckle.position.set(0, -1.65, 0.72);
        arm.add(pauldron, gauntlet, knuckle);
      });
    }

    scene.add(this.group);
  }

  onHit(dmg) {
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 1.0;
    if (this.hp > 0 && !this.enraged && this.hp / this.maxHp <= this.enrageThreshold) {
      this.enraged = true;
      this.phase = 2;
      this._justEnraged = true;
      this.group.scale.setScalar(this.scale * 1.1);
    }
    return this.hp <= 0;
  }

  spawnDangerLane(x, width, timer, opts = {}) {
    const laneGeo = new THREE.PlaneGeometry(width, 34);
    laneGeo.rotateX(-Math.PI / 2);
    const laneMat = new THREE.MeshBasicMaterial({
      color: opts.laneColor ?? 0xef4444,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(laneGeo, laneMat);
    mesh.position.set(x, 0.06, this.z + 17);
    this.hazardGroup.add(mesh);

    this.hazards.push({
      kind: opts.projKind ?? this.pattern,
      projKind: opts.projKind ?? this.pattern,
      x,
      z: this.z + 1.4,
      width,
      halfW: width * 0.5,
      timer,
      maxTimer: timer,
      state: 'telegraph',
      speed: opts.speed ?? 22,
      damageRatio: opts.damageRatio ?? (this.enraged ? 0.18 : 0.14),
      minDmg: opts.minDmg ?? (this.enraged ? 4 : 3),
      resolved: false,
      mesh,
      projMesh: null,
    });
  }

  startAttack(playerX = 0, callbacks = null) {
    this.attackCount++;

    if (this.pattern === 'slam_summon') {
      // 第 2 關：重錘大範圍震盪（單道寬 2.6 + 固定召喚；狂暴偶數回追加輔助震波且嚴格保留安全閃避走廊）
      const warnTime = this.enraged ? 1.1 : 1.4;
      const isDualSlam = this.enraged && this.attackCount % 2 === 0;
      const primaryWidth = isDualSlam ? 2.5 : 2.6;
      const primaryHalf = primaryWidth * 0.5;
      const lane1 = THREE.MathUtils.clamp(playerX, -(4.55 - primaryHalf), 4.55 - primaryHalf);
      this.spawnDangerLane(lane1, primaryWidth, warnTime, {
        laneColor: 0xf97316,
        speed: 18.5,
        damageRatio: this.enraged ? 0.2 : 0.18,
        minDmg: 5,
        projKind: 'slam',
      });

      if (isDualSlam) {
        const secondaryWidth = 1.5;
        const lane2 = Math.abs(lane1) < 0.7 ? (lane1 >= 0 ? 3.7 : -3.7) : lane1 >= 0 ? -3.7 : 3.7;
        this.spawnDangerLane(lane2, secondaryWidth, warnTime, {
          laneColor: 0xf97316,
          speed: 19.5,
          damageRatio: 0.16,
          minDmg: 4,
          projKind: 'slam',
        });
      }

      callbacks?.onSummon?.(this.x, this.z + 2.5, this.summonCount);
    } else if (this.pattern === 'barrage_enrage') {
      // 第 3 關起：雙道齊發電漿彈幕（從開場即雙軌，嚴格保留安全閃避走廊）
      const laneWidth = 1.8;
      const laneHalf = laneWidth * 0.5;
      const lane1 = THREE.MathUtils.clamp(playerX, -(4.55 - laneHalf), 4.55 - laneHalf);
      const warnTime = this.enraged ? 0.9 : 1.15;
      const plasmaOpts = {
        laneColor: 0xe879f9,
        speed: 27,
        damageRatio: this.enraged ? 0.19 : 0.16,
        minDmg: 4,
        projKind: 'plasma',
      };
      this.spawnDangerLane(lane1, laneWidth, warnTime, plasmaOpts);

      const lane2 = Math.abs(lane1) < 0.6 ? (lane1 >= 0 ? 3.6 : -3.6) : lane1 >= 0 ? -3.6 : 3.6;
      this.spawnDangerLane(lane2, laneWidth, warnTime, plasmaOpts);

      if (this.enraged || this.attackCount % 2 === 1) {
        callbacks?.onSummon?.(this.x, this.z + 2.5, this.summonCount);
      }
    } else {
      // 第 1 關（shockwave）：純單道衝擊波，僅二階段偶數次才召喚少量小怪
      const laneWidth = this.enraged ? 2.4 : 2.1;
      const laneHalf = laneWidth * 0.5;
      const lane1 = THREE.MathUtils.clamp(playerX, -(4.55 - laneHalf), 4.55 - laneHalf);
      const warnTime = this.enraged ? 1.05 : 1.35;
      this.spawnDangerLane(lane1, laneWidth, warnTime, {
        laneColor: 0xef4444,
        speed: this.enraged ? 24 : 21,
        damageRatio: this.enraged ? 0.17 : 0.14,
        minDmg: this.enraged ? 4 : 3,
        projKind: 'shockwave',
      });

      if (this.enraged && this.attackCount % 2 === 0) {
        callbacks?.onSummon?.(this.x, this.z + 2.5, this.summonCount);
      }
    }

    callbacks?.onTelegraph?.();
  }

  buildProjectileMesh(h) {
    if (h.projKind === 'slam') {
      const grp = new THREE.Group();
      const waveMat = new THREE.MeshBasicMaterial({ color: this.enraged ? 0xfb923c : 0xf97316 });
      const coreMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const base = new THREE.Mesh(new THREE.BoxGeometry(h.width, 0.95, 1.5), waveMat);
      base.position.y = 0.48;
      grp.add(base);
      const spikeGeo = new THREE.ConeGeometry(0.32, 1.15, 5);
      [-h.width * 0.3, 0, h.width * 0.3].forEach((sx) => {
        const sp = new THREE.Mesh(spikeGeo, coreMat);
        sp.position.set(sx, 1.2, 0);
        grp.add(sp);
      });
      grp.position.set(h.x, 0, h.z);
      return grp;
    }

    if (h.projKind === 'plasma') {
      const grp = new THREE.Group();
      const outerMat = new THREE.MeshBasicMaterial({ color: this.enraged ? 0xf43f5e : 0xe879f9 });
      const innerMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), innerMat);
      orb.scale.set(h.width * 0.42, 0.85, 1.35);
      orb.position.y = 0.65;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 6, 16), outerMat);
      ring.rotation.x = Math.PI / 2;
      ring.scale.set(h.width * 0.45, 0.85, 1);
      ring.position.y = 0.65;
      grp.add(orb, ring);
      grp.position.set(h.x, 0, h.z);
      return grp;
    }

    const projGeo = new THREE.BoxGeometry(h.width, 0.75, 1.3);
    const projMat = new THREE.MeshBasicMaterial({
      color: this.enraged ? 0xf43f5e : this.accentColorHex,
    });
    const mesh = new THREE.Mesh(projGeo, projMat);
    mesh.position.set(h.x, 0.42, h.z);
    return mesh;
  }

  disposeHazardMeshes(h) {
    if (h.mesh) {
      this.hazardGroup.remove(h.mesh);
      disposeObject3D(h.mesh);
      h.mesh = null;
    }
    if (h.projMesh) {
      this.hazardGroup.remove(h.projMesh);
      disposeObject3D(h.projMesh);
      h.projMesh = null;
    }
  }

  update(dt, elapsed, playerFrontZ, playerX = 0, callbacks = null) {
    if (this.dead) return;

    const wasEngaged = this.engaged;
    if (playerFrontZ < this.z + 52) {
      this.engaged = true;
    }
    if (!wasEngaged && this.engaged) {
      this._justEngaged = true;
    }

    const clashing = playerFrontZ <= this.z + this.frontPadding + 0.15;
    this.telegraphing = this.hazards.some((h) => !h.resolved && h.state === 'telegraph');
    this.slamSwingTimer = Math.max(0, this.slamSwingTimer - dt);

    if (this.engaged) {
      if (!clashing) {
        this.z += 2.8 * dt;
      }
      // 預警蓄力期間不跟隨玩家左右移動，讓玩家能明確閃避紅區車道
      if (!this.telegraphing) {
        const targetX = THREE.MathUtils.clamp(playerX * 0.9, -2.5, 2.5);
        this.x = THREE.MathUtils.lerp(this.x, targetX, Math.min(1, dt * 4.5));
      }

      const cadenceMult = this.enraged ? (this.pattern === 'barrage_enrage' ? 1.4 : 1.3) : 1.0;
      this.attackTimer -= dt * cadenceMult;
      if (this.attackTimer <= 0) {
        this.attackTimer = this.attackInterval;
        this.startAttack(playerX, callbacks);
      }

      const stompSpeed = clashing ? 16 : 7;
      const stomp = Math.sin(elapsed * stompSpeed);
      this.leftArm.rotation.x = clashing ? -0.9 + stomp * 0.85 : stomp * 0.55;
      if (this.hammerArm) {
        if (this.slamSwingTimer > 0) {
          this.hammerArm.rotation.x = 0.35;
        } else if (this.telegraphing) {
          this.hammerArm.rotation.x = THREE.MathUtils.lerp(this.hammerArm.rotation.x, -2.2, Math.min(1, dt * 8));
        } else {
          this.hammerArm.rotation.x = clashing ? -0.9 - stomp * 0.85 : -stomp * 0.55;
        }
      } else {
        this.rightArm.rotation.x = clashing ? -0.9 - stomp * 0.85 : -stomp * 0.55;
      }
      this.leftLeg.position.y = 0.7 + Math.max(0, stomp) * 0.28;
      this.rightLeg.position.y = 0.7 + Math.max(0, -stomp) * 0.28;
      this.group.position.y = Math.abs(stomp) * 0.14;
    }

    // 更新預警地帶與衝擊波投射物
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (h.resolved) {
        this.disposeHazardMeshes(h);
        this.hazards.splice(i, 1);
        continue;
      }

      if (h.state === 'telegraph') {
        h.timer -= dt;
        if (h.mesh?.material) {
          h.mesh.material.opacity = 0.24 + 0.36 * (1 - Math.max(0, h.timer) / h.maxTimer);
        }
        if (h.timer <= 0) {
          h.state = 'active';
          h.z = this.z + 1.4;
          if (h.mesh) {
            this.hazardGroup.remove(h.mesh);
            disposeObject3D(h.mesh);
            h.mesh = null;
          }
          h.projMesh = this.buildProjectileMesh(h);
          this.hazardGroup.add(h.projMesh);
          if (this.hammerArm) {
            this.slamSwingTimer = 0.35;
          }
          callbacks?.onAttackFire?.();
        }
      } else {
        h.z += h.speed * dt;
        if (h.projMesh) {
          h.projMesh.position.z = h.z;
        }
        if (h.z > playerFrontZ + 14) {
          h.resolved = true;
          this.disposeHazardMeshes(h);
          this.hazards.splice(i, 1);
        }
      }
    }

    this.core.rotation.z = elapsed * (clashing ? 8 : 3);
    if (this.halo) {
      this.halo.rotation.z = elapsed * (this.enraged ? 3.6 : 1.2);
    }

    const activeArmorHex = this.enraged ? this.enrageColorHex : this.baseColorHex;
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 10);
      this.armorMat.color.setHex(this.flash > 0.35 ? 0xfca5a5 : activeArmorHex);
    } else {
      this.armorMat.color.setHex(activeArmorHex);
    }

    this.group.position.x = this.x;
    this.group.position.z = this.z;
  }

  destroy() {
    if (this._disposed) return;
    this._disposed = true;
    this.dead = true;
    this.hazards.length = 0;
    this.scene.remove(this.group);
    this.scene.remove(this.hazardGroup);
    disposeObject3D(this.group);
    disposeObject3D(this.hazardGroup);
  }
}
