import * as THREE from 'three';
import { GatePanelTexture, BarrelLabelTexture } from './textures.js';
import { WEAPONS } from './levels.js';

const MAX_BULLETS = 450;
const MAX_PARTICLES = 360;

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
    const w = WEAPONS[weaponKey] || WEAPONS.rifle;
    this.bullets.push({
      x,
      y,
      z,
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

// 數字計算門實體
export class MathGate {
  constructor(scene, cfg) {
    this.scene = scene;
    this.z = cfg.z;
    this.lane = cfg.lane;
    this.x = cfg.lane === 'left' ? -2.42 : 2.42;
    this.width = 4.55;
    this.op = cfg.op;
    this.value = cfg.value;
    this.shootable = cfg.shootable;
    this.step = cfg.step || 1;
    this.consumed = false;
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

  onBulletHit() {
    if (!this.shootable || this.consumed) return { changed: false, flippedPositive: false };
    const wasNegative = this.value < 0;
    this.value += this.step;
    const nowPositive = this.value >= 0;
    this.panelTex.draw(this.op, this.value, this.shootable, this.step);
    this.hitBounce = 1.0;
    return {
      changed: true,
      flippedPositive: wasNegative && nowPositive,
    };
  }

  applyToCount(currentCount) {
    if (this.op === 'mul') return Math.max(1, Math.round(currentCount * this.value));
    if (this.op === 'div') return Math.floor(currentCount / Math.max(1, this.value));
    return Math.round(currentCount + this.value);
  }

  getPopupText() {
    if (this.op === 'mul') return `×${this.value}`;
    if (this.op === 'div') return `÷${this.value}`;
    const v = Math.round(this.value);
    return v >= 0 ? `+${v}` : `${v}`;
  }

  isGood() {
    return this.panelTex.isPositive(this.op, this.value);
  }

  update(dt) {
    if (this.hitBounce > 0) {
      this.hitBounce = Math.max(0, this.hitBounce - dt * 8);
      const s = 1 + Math.sin(this.hitBounce * Math.PI) * 0.11;
      this.panelMesh.scale.set(s, s, 1);
    }
  }

  destroy() {
    this.scene.remove(this.group);
    this.panelTex.dispose();
  }
}

// 滾動數字木桶（內含 3D 旋轉武器全息模型或援軍獎勵）
export class RollingBarrel {
  constructor(scene, cfg) {
    this.scene = scene;
    this.x = cfg.x;
    this.z = cfg.z;
    this.hp = cfg.hp;
    this.maxHp = cfg.hp;
    this.rewardType = cfg.rewardType; // 'weapon' | 'soldiers'
    this.rewardValue = cfg.rewardValue;
    this.speed = cfg.speed || 2.5;
    this.radius = 0.95;
    this.dead = false;
    this.flash = 0;

    this.group = new THREE.Group();
    this.group.position.set(this.x, 0, this.z);

    // 滾動木桶本體（橫躺圓柱體，滾動更有真實假廣告味）
    this.roller = new THREE.Group();
    this.roller.position.y = 0.85;

    const woodGeo = new THREE.CylinderGeometry(0.82, 0.82, 1.9, 16);
    woodGeo.rotateZ(Math.PI / 2);
    this.woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 });
    const woodMesh = new THREE.Mesh(woodGeo, this.woodMat);
    woodMesh.castShadow = true;
    this.roller.add(woodMesh);

    const bandGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.16, 16);
    bandGeo.rotateZ(Math.PI / 2);
    const bandMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 });
    const b1 = new THREE.Mesh(bandGeo, bandMat);
    b1.position.x = -0.58;
    const b2 = new THREE.Mesh(bandGeo, bandMat);
    b2.position.x = 0.58;
    this.roller.add(b1, b2);

    this.group.add(this.roller);

    // 桶子上方懸浮 3D 武器／小兵預覽模型
    this.preview = this.buildPreviewModel();
    this.preview.position.set(0, 2.05, 0);
    this.group.add(this.preview);

    // 血量與獎勵名稱看板
    let rewardLabel = '';
    let rewardColor = '#facc15';
    if (this.rewardType === 'weapon') {
      const w = WEAPONS[this.rewardValue];
      rewardLabel = `${w.icon} ${w.name}`;
      rewardColor = '#fde047';
    } else {
      rewardLabel = `🪖 +${this.rewardValue} 援軍`;
      rewardColor = '#38bdf8';
    }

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
      const color = WEAPONS[this.rewardValue]?.color || 0xfacc15;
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
    }

    this.preview.rotation.y = elapsed * 2.6;
    this.preview.position.y = 2.02 + Math.sin(elapsed * 4) * 0.1;

    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 9);
      this.woodMat.color.setHex(this.flash > 0.3 ? 0xffffff : 0xb45309);
      const s = 1 + Math.sin(this.flash * Math.PI) * 0.09;
      this.roller.scale.set(s, s, s);
    } else {
      this.woodMat.color.setHex(0xb45309);
      this.roller.scale.set(1, 1, 1);
    }

    this.group.position.set(this.x, 0, this.z);
  }

  destroy() {
    this.dead = true;
    this.scene.remove(this.group);
    this.labelTex.dispose();
  }
}

// 終點巨型裝甲暴君 Boss
export class GiantBoss {
  constructor(scene, z, maxHp) {
    this.scene = scene;
    this.x = 0;
    this.z = z;
    this.hp = maxHp;
    this.maxHp = maxHp;
    this.dead = false;
    this.engaged = false;
    this.flash = 0;

    this.group = new THREE.Group();
    this.group.position.set(0, 0, z);

    this.armorMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.35, metalness: 0.35 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    // 軀幹
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.3, 1.5), this.armorMat);
    torso.position.y = 2.4;
    torso.castShadow = true;
    this.group.add(torso);

    // 胸口核心發光體
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), glowMat);
    core.position.set(0, 2.5, 0.8);
    this.core = core;
    this.group.add(core);

    // 頭部與惡魔雙角
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.15, 1.15), darkMat);
    head.position.y = 4.15;
    this.group.add(head);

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

    // 肩甲與巨臂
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

    scene.add(this.group);
  }

  onHit(dmg) {
    this.hp = Math.max(0, this.hp - dmg);
    this.flash = 1.0;
    return this.hp <= 0;
  }

  update(dt, elapsed, playerZ, playerX = 0) {
    if (this.dead) return;

    if (playerZ < this.z + 50) {
      this.engaged = true;
    }

    const clashing = playerZ <= this.z + 2.6;

    if (this.engaged) {
      // 尚未貼身時往前逼近；一旦與軍團短兵相接就死死擋在橋中央對撞，絕不讓玩家穿過去
      if (!clashing) {
        this.z += 2.8 * dt;
      }
      // 橫向主動攔截玩家軍團
      const targetX = THREE.MathUtils.clamp(playerX * 0.75, -2.6, 2.6);
      this.x = THREE.MathUtils.lerp(this.x, targetX, Math.min(1, dt * 4.5));

      const stompSpeed = clashing ? 16 : 7;
      const stomp = Math.sin(elapsed * stompSpeed);
      this.leftArm.rotation.x = clashing ? -0.9 + stomp * 0.85 : stomp * 0.55;
      this.rightArm.rotation.x = clashing ? -0.9 - stomp * 0.85 : -stomp * 0.55;
      this.leftLeg.position.y = 0.7 + Math.max(0, stomp) * 0.28;
      this.rightLeg.position.y = 0.7 + Math.max(0, -stomp) * 0.28;
      this.group.position.y = Math.abs(stomp) * 0.14;
    }

    this.core.rotation.z = elapsed * (clashing ? 8 : 3);

    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 10);
      this.armorMat.color.setHex(this.flash > 0.35 ? 0xfca5a5 : 0x991b1b);
    } else {
      this.armorMat.color.setHex(0x991b1b);
    }

    this.group.position.x = this.x;
    this.group.position.z = this.z;
  }

  destroy() {
    this.dead = true;
    this.scene.remove(this.group);
  }
}
