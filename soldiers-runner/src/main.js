import * as THREE from 'three';
import { createRoadTexture, createWaterTexture } from './textures.js';
import { WEAPONS, buildStageData } from './levels.js';
import { SoldierCrowd, ZombieHordeManager, MAX_RENDER_SOLDIERS } from './crowd.js';
import { BulletPool, ParticlePool, MathGate, RollingBarrel, GiantBoss } from './entities.js';
import { sfx } from './audio.js';

const BRIDGE_HALF_WIDTH = 4.55;
const RUN_SPEED = 10.2;

class BridgeRunnerGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.BasicShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x38bdf8);
    this.scene.fog = new THREE.Fog(0x7dd3fc, 68, 155);

    this.camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.5, 220);

    this.setupLights();
    this.setupEnvironment();

    // 遊戲實體管理
    this.crowd = new SoldierCrowd(this.scene);
    this.zombieManager = new ZombieHordeManager(this.scene);
    this.bullets = new BulletPool(this.scene);
    this.particles = new ParticlePool(this.scene);

    this.gates = [];
    this.barrels = [];
    this.boss = null;

    // 狀態
    this.state = 'menu'; // 'menu' | 'playing' | 'victory' | 'gameover'
    this.stageNum = 1;
    this.stageLength = 290;
    this.currentWeapon = 'rifle';
    this.shootAccumulator = 0;
    this.shooterCursor = 0;
    this.cameraShake = 0;
    this.peakSoldiers = 4;
    this.bossClashAccum = 0;

    // 輸入狀態
    this.keys = { left: false, right: false };
    this.isPointerDown = false;
    this.pointerStartX = 0;
    this.crowdStartX = 0;

    // FPS 統計
    this.fpsFrames = 0;
    this.fpsTimer = 0;

    this.cacheDom();
    this.bindEvents();
    this.loadStage(1);
    this.onResize();

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  cacheDom() {
    this.dom = {
      squadBadge: document.getElementById('squad-badge'),
      squadCount: document.getElementById('squad-count-text'),
      bossHud: document.getElementById('boss-hud'),
      bossFill: document.getElementById('boss-bar-fill'),
      bossHpText: document.getElementById('boss-hp-text'),
      floatingTexts: document.getElementById('floating-texts'),
      stageLabel: document.getElementById('stage-label'),
      stageProgress: document.getElementById('stage-progress-fill'),
      weaponIcon: document.getElementById('weapon-icon'),
      weaponName: document.getElementById('weapon-name'),
      fpsText: document.getElementById('fps-text'),
      renderCountText: document.getElementById('render-count-text'),
      stressBtn: document.getElementById('stress-btn'),
      soundBtn: document.getElementById('sound-btn'),
      bannerToast: document.getElementById('banner-toast'),
      overlay: document.getElementById('overlay-screen'),
      modalBadge: document.getElementById('modal-badge'),
      modalTitle: document.getElementById('modal-title'),
      modalDesc: document.getElementById('modal-desc'),
      modalStats: document.getElementById('modal-stats'),
      modalTips: document.getElementById('modal-tips'),
      startBtn: document.getElementById('start-btn'),
    };
  }

  setupLights() {
    const hemi = new THREE.HemisphereLight(0xffffff, 0x0284c7, 0.95);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    this.dirLight.position.set(16, 32, 18);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 5;
    this.dirLight.shadow.camera.far = 110;
    const d = 28;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
  }

  setupEnvironment() {
    // 海洋平面
    this.waterTex = createWaterTexture();
    const waterGeo = new THREE.PlaneGeometry(360, 460);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshBasicMaterial({ map: this.waterTex });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.y = -2.2;
    this.scene.add(this.waterMesh);

    // 跨海大橋主體
    this.bridgeGroup = new THREE.Group();
    this.roadTex = createRoadTexture();
    const bridgeLen = 560;

    const roadGeo = new THREE.BoxGeometry(10.2, 0.6, bridgeLen);
    const roadMat = new THREE.MeshStandardMaterial({ map: this.roadTex, roughness: 0.8 });
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.position.set(0, -0.3, -bridgeLen / 2 + 30);
    roadMesh.receiveShadow = true;
    this.bridgeGroup.add(roadMesh);

    // 左右護欄
    const railGeo = new THREE.BoxGeometry(0.32, 0.55, bridgeLen);
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.4 });
    const leftRail = new THREE.Mesh(railGeo, railMat);
    leftRail.position.set(-5.05, 0.28, -bridgeLen / 2 + 30);
    const rightRail = new THREE.Mesh(railGeo, railMat);
    rightRail.position.set(5.05, 0.28, -bridgeLen / 2 + 30);
    this.bridgeGroup.add(leftRail, rightRail);

    // 護欄頂部警示藍邊
    const capGeo = new THREE.BoxGeometry(0.36, 0.12, bridgeLen);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 });
    const leftCap = new THREE.Mesh(capGeo, capMat);
    leftCap.position.set(-5.05, 0.58, -bridgeLen / 2 + 30);
    const rightCap = new THREE.Mesh(capGeo, capMat);
    rightCap.position.set(5.05, 0.58, -bridgeLen / 2 + 30);
    this.bridgeGroup.add(leftCap, rightCap);

    // 橋墩批次渲染
    const pillarCount = 34;
    const pillarGeo = new THREE.CylinderGeometry(0.55, 0.65, 5.0, 10);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
    const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarCount * 2);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let i = 0; i < pillarCount; i++) {
      const pz = 16 - i * 16;
      dummy.position.set(-4.3, -2.6, pz);
      dummy.updateMatrix();
      pillars.setMatrixAt(idx++, dummy.matrix);
      dummy.position.set(4.3, -2.6, pz);
      dummy.updateMatrix();
      pillars.setMatrixAt(idx++, dummy.matrix);
    }
    this.bridgeGroup.add(pillars);

    // 終點黑白格紋線
    const finishCanvas = document.createElement('canvas');
    finishCanvas.width = 256;
    finishCanvas.height = 64;
    const fctx = finishCanvas.getContext('2d');
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 8; c++) {
        fctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#0f172a';
        fctx.fillRect(c * 32, r * 32, 32, 32);
      }
    }
    const finishTex = new THREE.CanvasTexture(finishCanvas);
    finishTex.colorSpace = THREE.SRGBColorSpace;
    this.finishMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(9.6, 2.4),
      new THREE.MeshBasicMaterial({ map: finishTex })
    );
    this.finishMesh.rotation.x = -Math.PI / 2;
    this.finishMesh.position.set(0, 0.02, -260);
    this.scene.add(this.finishMesh);

    this.scene.add(this.bridgeGroup);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.onResize());

    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    });

    // 滑鼠與觸控左右拖曳控制（1:1 跟手感）
    this.canvas.addEventListener('pointerdown', (e) => {
      this.isPointerDown = true;
      this.pointerStartX = e.clientX;
      this.crowdStartX = this.crowd.targetX;
      sfx.init();
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isPointerDown || this.state !== 'playing') return;
      const deltaPx = e.clientX - this.pointerStartX;
      const sensitivity = (11.5 / Math.min(window.innerWidth, 560));
      this.crowd.targetX = THREE.MathUtils.clamp(
        this.crowdStartX + deltaPx * sensitivity,
        -BRIDGE_HALF_WIDTH,
        BRIDGE_HALF_WIDTH
      );
    });

    window.addEventListener('pointerup', () => {
      this.isPointerDown = false;
    });

    this.dom.soundBtn.addEventListener('click', () => {
      const on = sfx.toggle();
      this.dom.soundBtn.textContent = on ? '🔊' : '🔇';
    });

    this.dom.stressBtn.addEventListener('click', () => {
      sfx.init();
      if (this.state !== 'playing') {
        this.startGame();
      }
      this.setSoldierCount(this.crowd.logicalCount + 500);
      sfx.passGoodGate();
      this.particles.burst(this.crowd.x, 1.3, this.crowd.z, 0x38bdf8, 22, 8);
      this.spawnFloatingText(this.crowd.x, 2.5, this.crowd.z, '+500 兵力實測！', 'big');
    });

    this.dom.startBtn.addEventListener('click', () => {
      sfx.init();
      if (this.state === 'victory') {
        this.loadStage(this.stageNum + 1);
      } else {
        this.loadStage(this.stageNum);
      }
      this.startGame();
    });
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    // 直向手機螢幕稍微拉遠視角，確保橋面雙車道完整入鏡
    this.camera.fov = w / h < 0.8 ? 60 : 50;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  clearStageEntities() {
    this.gates.forEach((g) => g.destroy());
    this.gates = [];
    this.barrels.forEach((b) => b.destroy());
    this.barrels = [];
    if (this.boss) {
      this.boss.destroy();
      this.boss = null;
    }
    this.zombieManager.clear();
    this.bullets.clear();
  }

  loadStage(stageNum) {
    this.clearStageEntities();
    this.stageNum = stageNum;
    const data = buildStageData(stageNum);
    this.stageLength = data.length;

    this.crowd.logicalCount = data.initialSoldiers;
    this.crowd.x = 0;
    this.crowd.targetX = 0;
    this.crowd.z = 0;
    this.peakSoldiers = data.initialSoldiers;

    this.equipWeapon('rifle', false);

    data.gates.forEach((g) => {
      const gate = new MathGate(this.scene, g);
      gate.lastHitAt = 0;
      this.gates.push(gate);
    });

    data.barrels.forEach((b) => {
      this.barrels.push(new RollingBarrel(this.scene, b));
    });

    data.zombieWaves.forEach((w) => {
      this.zombieManager.spawnWave(w);
    });

    this.finishMesh.position.z = -(this.stageLength - 22);
    this.boss = new GiantBoss(this.scene, -this.stageLength, data.bossHp);

    this.dom.stageLabel.textContent = `第 ${this.stageNum} 關`;
    this.dom.stageProgress.style.width = '0%';
    this.dom.bossHud.classList.add('hidden');
    this.updateCamera(0.016, true);
    this.crowd.update(0.016, 0, BRIDGE_HALF_WIDTH);
    this.updateHud();
  }

  startGame() {
    this.state = 'playing';
    this.dom.overlay.classList.add('hidden');
    this.dom.squadBadge.classList.remove('hidden');
  }

  equipWeapon(weaponKey, showToast = true) {
    this.currentWeapon = weaponKey;
    const w = WEAPONS[weaponKey];
    this.crowd.setWeaponTint(weaponKey);
    this.dom.weaponIcon.textContent = w.icon;
    this.dom.weaponName.textContent = w.name;

    if (showToast) {
      this.showBanner(`${w.icon} 升級武器：${w.name}！`);
    }
  }

  showBanner(text) {
    const el = this.dom.bannerToast;
    el.textContent = text;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => el.classList.add('hidden'), 1900);
  }

  spawnFloatingText(worldX, worldY, worldZ, text, styleClass = 'pos') {
    const screen = this.projectToScreen(worldX, worldY, worldZ);
    if (!screen.visible) return;
    const div = document.createElement('div');
    div.className = `float-pop ${styleClass}`;
    div.textContent = text;
    div.style.left = `${screen.x}px`;
    div.style.top = `${screen.y}px`;
    this.dom.floatingTexts.appendChild(div);
    setTimeout(() => div.remove(), 860);
  }

  bumpSquadBadge() {
    this.dom.squadBadge.classList.add('bump');
    clearTimeout(this.bumpTimer);
    this.bumpTimer = setTimeout(() => this.dom.squadBadge.classList.remove('bump'), 110);
  }

  setSoldierCount(newCount) {
    this.crowd.logicalCount = Math.max(0, Math.min(99999, Math.round(newCount)));
    this.peakSoldiers = Math.max(this.peakSoldiers, this.crowd.logicalCount);
    this.bumpSquadBadge();

    if (this.crowd.logicalCount <= 0 && this.state === 'playing') {
      this.onDefeat();
    }
  }

  onVictory() {
    this.state = 'victory';
    sfx.victory();
    this.dom.bossHud.classList.add('hidden');
    this.dom.modalBadge.textContent = `STAGE ${this.stageNum} CLEAR`;
    this.dom.modalTitle.textContent = '🎉 大獲全勝！';
    this.dom.modalDesc.textContent = `你的軍團成功轟碎了第 ${this.stageNum} 關的終點裝甲暴君！準備好迎接更猛烈的下一關嗎？`;
    this.dom.modalStats.classList.remove('hidden');
    this.dom.modalStats.innerHTML = `最高兵力規模：${this.peakSoldiers} 人<br>存活兵力：${this.crowd.logicalCount} 人`;
    this.dom.modalTips.classList.add('hidden');
    this.dom.startBtn.textContent = `前往第 ${this.stageNum + 1} 關 ▶`;
    this.dom.overlay.classList.remove('hidden');
  }

  onDefeat() {
    this.state = 'gameover';
    sfx.defeat();
    this.dom.squadBadge.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.dom.modalBadge.textContent = 'MISSION FAILED';
    this.dom.modalTitle.textContent = '💥 全軍覆沒';
    this.dom.modalDesc.textContent = '別灰心！優先集中火力把負數門射成正數，並打破木桶搶奪格林機槍與電漿重砲！';
    this.dom.modalStats.classList.remove('hidden');
    this.dom.modalStats.innerHTML = `本局最高兵力：${this.peakSoldiers} 人`;
    this.dom.modalTips.classList.add('hidden');
    this.dom.startBtn.textContent = '重新挑戰本關 ↻';
    this.dom.overlay.classList.remove('hidden');
  }

  handleShooting(dt) {
    if (this.crowd.logicalCount <= 0) return;

    const w = WEAPONS[this.currentWeapon];
    const muzzles = this.crowd.getMuzzlePoints(16);
    if (muzzles.length === 0) return;

    // 邏輯總火力隨真實兵力平滑成長，實體子彈流上限鎖在 16 道以維持極致流暢度
    const shooterStreams = muzzles.length;
    const armyPower = Math.pow(this.crowd.logicalCount, 0.78);
    const singleBulletDmg = (w.damage * (armyPower / shooterStreams)) / w.pellets;

    const shotsPerSec = shooterStreams / w.fireInterval;
    this.shootAccumulator += shotsPerSec * dt;

    let firedAny = false;
    while (this.shootAccumulator >= 1) {
      this.shootAccumulator -= 1;
      const m = muzzles[this.shooterCursor % muzzles.length];
      this.shooterCursor++;

      for (let p = 0; p < w.pellets; p++) {
        const angleOffset =
          w.pellets === 1
            ? (Math.random() - 0.5) * w.spread
            : ((p / (w.pellets - 1)) - 0.5) * w.spread * 2 + (Math.random() - 0.5) * 0.03;
        const vx = Math.sin(angleOffset) * w.bulletSpeed;
        const vz = -Math.cos(angleOffset) * w.bulletSpeed;
        this.bullets.spawn(m.x, m.y, m.z, vx, vz, singleBulletDmg, this.currentWeapon);
      }
      firedAny = true;
    }

    if (firedAny) {
      this.crowd.triggerRecoil();
      sfx.shoot(this.currentWeapon);
    }
  }

  handleBulletCollisions() {
    const bulletArr = this.bullets.bullets;
    const now = performance.now();

    for (let i = bulletArr.length - 1; i >= 0; i--) {
      const b = bulletArr[i];
      let hit = false;

      // 1. 子彈命中數字計算門
      for (let gIdx = 0; gIdx < this.gates.length; gIdx++) {
        const g = this.gates[gIdx];
        if (g.consumed) continue;
        if (Math.abs(b.z - g.z) < 0.75 && Math.abs(b.x - g.x) < g.width * 0.48) {
          hit = true;
          if (g.shootable && now - g.lastHitAt > 78) {
            g.lastHitAt = now;
            const res = g.onBulletHit();
            if (res.flippedPositive) {
              sfx.gateFlipPositive();
              this.particles.burst(g.x, 1.6, g.z, 0x38bdf8, 16, 8);
              this.spawnFloatingText(g.x, 2.8, g.z, '轉正！', 'big');
            } else if (res.changed) {
              sfx.hitGate(g.value);
              this.particles.burst(b.x, b.y, g.z, g.isGood() ? 0x38bdf8 : 0xf87171, 2, 3.5);
            }
          } else if (!g.shootable) {
            this.particles.burst(b.x, b.y, g.z, 0xcbd5e1, 1, 2.5);
          }
          break;
        }
      }
      if (hit) {
        bulletArr.splice(i, 1);
        continue;
      }

      // 2. 子彈命中滾動木桶
      for (let bIdx = this.barrels.length - 1; bIdx >= 0; bIdx--) {
        const brl = this.barrels[bIdx];
        if (Math.abs(b.z - brl.z) < 1.05 && Math.abs(b.x - brl.x) < 1.15) {
          hit = true;
          sfx.hitTarget();
          this.particles.burst(b.x, b.y, brl.z + 0.4, 0xd97706, 2, 4);
          if (brl.onHit(b.damage)) {
            this.onBarrelDestroyed(brl, bIdx);
          }
          break;
        }
      }
      if (hit) {
        bulletArr.splice(i, 1);
        continue;
      }

      // 3. 子彈命中殭屍群
      const zombies = this.zombieManager.zombies;
      for (let zIdx = zombies.length - 1; zIdx >= 0; zIdx--) {
        const zmb = zombies[zIdx];
        if (Math.abs(b.z - zmb.z) < 0.65 && Math.abs(b.x - zmb.x) < 0.55) {
          hit = true;
          zmb.hp -= b.damage;
          zmb.flash = 1.0;
          zmb.z -= 0.16; // 擊退感
          sfx.hitTarget();
          if (zmb.hp <= 0) {
            this.particles.burst(zmb.x, 0.75, zmb.z, 0x4ade80, 7, 5.5);
            zombies.splice(zIdx, 1);
          }
          break;
        }
      }
      if (hit) {
        bulletArr.splice(i, 1);
        continue;
      }

      // 4. 子彈命中終點 Boss（加寬近身判定厚度避免貼臉開火穿隧）
      if (this.boss && !this.boss.dead) {
        if (b.z <= this.boss.z + 1.8 && b.z >= this.boss.z - 2.2 && Math.abs(b.x - this.boss.x) < 2.15) {
          hit = true;
          sfx.hitTarget();
          this.particles.burst(b.x, 1.5 + Math.random() * 1.6, this.boss.z + 0.8, 0xfacc15, 3, 5);
          if (this.boss.onHit(b.damage)) {
            this.particles.burst(this.boss.x, 2.4, this.boss.z, 0xfacc15, 45, 12);
            this.particles.burst(this.boss.x, 2.0, this.boss.z, 0xef4444, 35, 10);
            this.cameraShake = 0.55;
            this.boss.destroy();
            this.onVictory();
          }
        }
      }
      if (hit) {
        bulletArr.splice(i, 1);
      }
    }
  }

  onBarrelDestroyed(brl, index) {
    sfx.barrelBreak();
    this.cameraShake = 0.22;
    this.particles.burst(brl.x, 1.0, brl.z, 0xf59e0b, 20, 8);

    if (brl.rewardType === 'weapon') {
      this.equipWeapon(brl.rewardValue, true);
      const w = WEAPONS[brl.rewardValue];
      this.spawnFloatingText(brl.x, 2.2, brl.z, `${w.icon} ${w.name}`, 'big');
    } else {
      this.setSoldierCount(this.crowd.logicalCount + brl.rewardValue);
      this.spawnFloatingText(brl.x, 2.2, brl.z, `+${brl.rewardValue} 士兵`, 'pos');
    }

    brl.destroy();
    this.barrels.splice(index, 1);
  }

  handleSquadCollisions() {
    const px = this.crowd.x;
    const pz = this.crowd.z;
    const squadRad = this.crowd.getFormationRadius();

    // 1. 通過數字計算門（同一排雙門只觸發隊伍中心所在的那一扇，避免大軍團誤觸隔壁懲罰門）
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      if (g.consumed) continue;

      if (pz <= g.z + 0.45 && pz >= g.z - 1.5) {
        // 找出同排另一扇門
        const sibling = this.gates.find((other) => other !== g && !other.consumed && Math.abs(other.z - g.z) < 0.8);
        let chosen = g;
        if (sibling) {
          chosen = Math.abs(px - g.x) <= Math.abs(px - sibling.x) ? g : sibling;
          sibling.consumed = true;
          sibling.destroy();
        }
        g.consumed = true;

        if (Math.abs(px - chosen.x) < chosen.width * 0.55 + squadRad * 0.35) {
          const before = this.crowd.logicalCount;
          const after = chosen.applyToCount(before);
          const good = after >= before;

          if (good) {
            sfx.passGoodGate();
            this.particles.burst(px, 1.2, chosen.z, 0x38bdf8, 18, 7);
          } else {
            sfx.passBadGate();
            this.cameraShake = 0.25;
            this.particles.burst(px, 1.2, chosen.z, 0xef4444, 18, 7);
          }

          this.spawnFloatingText(
            px,
            2.3,
            pz,
            chosen.getPopupText(),
            chosen.op === 'mul' ? 'big' : good ? 'pos' : 'neg'
          );
          this.setSoldierCount(after);
        }

        chosen.destroy();
      }
    }

    // 2. 未打破的木桶撞上軍團
    for (let i = this.barrels.length - 1; i >= 0; i--) {
      const brl = this.barrels[i];
      const distX = Math.abs(px - brl.x);
      const distZ = Math.abs(pz - brl.z);
      if (distZ < 1.1 + squadRad * 0.35 && distX < 1.05 + squadRad * 0.55) {
        const loss = Math.max(2, Math.ceil(brl.hp * 0.35));
        sfx.passBadGate();
        this.cameraShake = 0.3;
        this.particles.burst(brl.x, 1.0, brl.z, 0xef4444, 18, 8);
        this.spawnFloatingText(px, 2.2, pz, `-${loss}`, 'neg');
        brl.destroy();
        this.barrels.splice(i, 1);
        this.setSoldierCount(this.crowd.logicalCount - loss);
      } else if (brl.z > pz + 10) {
        brl.destroy();
        this.barrels.splice(i, 1);
      }
    }

    // 3. 殭屍衝進軍團肉搏互消
    const zombies = this.zombieManager.zombies;
    for (let i = zombies.length - 1; i >= 0; i--) {
      const zmb = zombies[i];
      const dx = px - zmb.x;
      const dz = pz - zmb.z;
      if (dx * dx + dz * dz < (squadRad * 0.65 + 0.55) ** 2) {
        this.particles.burst(zmb.x, 0.8, zmb.z, 0xef4444, 10, 6);
        this.particles.burst(zmb.x, 0.8, zmb.z, 0x2563eb, 6, 5);
        sfx.hitTarget();
        zombies.splice(i, 1);
        this.spawnFloatingText(zmb.x, 1.8, zmb.z, '-1', 'neg');
        this.setSoldierCount(this.crowd.logicalCount - 1);
      }
    }

    // 4. Boss 終點死鬥對撞（雙方死死卡住互撞互扣血，直到一方歸零為止，絕不可繞過或穿過）
    if (this.boss && !this.boss.dead) {
      const minClashZ = this.boss.z + 2.35;
      if (this.crowd.z <= minClashZ + 0.15) {
        // 強制鎖定前線位置並把軍團往 Boss 身上吸過去肉搏
        this.crowd.z = minClashZ;
        this.crowd.targetX = THREE.MathUtils.lerp(this.crowd.targetX, this.boss.x, 0.18);

        this.bossClashAccum += this._lastDt || 0.016;
        const clashInterval = 0.085;
        while (this.bossClashAccum >= clashInterval && this.crowd.logicalCount > 0 && !this.boss.dead) {
          this.bossClashAccum -= clashInterval;

          // 每次對撞依當前兵力規模衝撞 Boss，且最多只消耗足以擊殺 Boss 剩餘血量的士兵數（不溢扣兵力）
          const clashDamagePerSoldier = 14;
          const neededToKill = Math.max(1, Math.ceil(this.boss.hp / clashDamagePerSoldier));
          const waveSacrifice = Math.max(1, Math.ceil(this.crowd.logicalCount * 0.065));
          const actualSacrifice = Math.min(this.crowd.logicalCount, waveSacrifice, neededToKill);
          const totalClashDmg = actualSacrifice * clashDamagePerSoldier;

          this.cameraShake = 0.28;
          this.particles.burst(this.boss.x + (Math.random() - 0.5) * 1.6, 1.3, this.boss.z + 1.1, 0xef4444, 8, 7.5);
          this.particles.burst(this.crowd.x + (Math.random() - 0.5) * 1.4, 1.0, this.crowd.z - 0.5, 0x38bdf8, 6, 6.5);
          this.spawnFloatingText(this.crowd.x + (Math.random() - 0.5) * 0.8, 2.2, this.crowd.z, `-${actualSacrifice}`, 'neg');
          sfx.passBadGate();

          const bossDied = this.boss.onHit(totalClashDmg);
          if (bossDied) {
            this.setSoldierCount(Math.max(1, this.crowd.logicalCount - actualSacrifice));
            this.particles.burst(this.boss.x, 2.4, this.boss.z, 0xfacc15, 50, 13);
            this.particles.burst(this.boss.x, 2.0, this.boss.z, 0xef4444, 40, 11);
            this.cameraShake = 0.6;
            this.boss.destroy();
            this.onVictory();
            break;
          } else {
            this.setSoldierCount(this.crowd.logicalCount - actualSacrifice);
          }
        }
      } else {
        this.bossClashAccum = 0;
      }
    }
  }

  updateCamera(dt, instant = false) {
    const aspect = window.innerWidth / window.innerHeight;
    const camHeight = aspect < 0.8 ? 11.6 : 9.4;
    const camDist = aspect < 0.8 ? 16.5 : 13.8;

    const targetCamX = this.crowd.x * 0.36;
    const targetCamZ = this.crowd.z + camDist;

    if (instant) {
      this.camera.position.set(targetCamX, camHeight, targetCamZ);
    } else {
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetCamX, Math.min(1, dt * 8));
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, camHeight, Math.min(1, dt * 8));
      this.camera.position.z = targetCamZ;
    }

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
      this.camera.position.x += (Math.random() - 0.5) * this.cameraShake;
      this.camera.position.y += (Math.random() - 0.5) * this.cameraShake;
    }

    this.camera.lookAt(this.crowd.x * 0.22, 1.1, this.crowd.z - 12.5);

    // 陰影燈光與海面跟隨玩家推進
    this.dirLight.position.set(16, 32, this.crowd.z + 18);
    this.dirLight.target.position.set(0, 0, this.crowd.z - 16);
    this.waterMesh.position.z = this.crowd.z - 80;
  }

  projectToScreen(x, y, z) {
    const v = new THREE.Vector3(x, y, z);
    v.project(this.camera);
    return {
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      visible: v.z < 1,
    };
  }

  updateHud() {
    this.dom.squadCount.textContent = this.crowd.logicalCount.toLocaleString();
    this.dom.renderCountText.textContent = `${this.crowd.getVisibleCount()}`;

    const badgePos = this.projectToScreen(this.crowd.x, 1.95, this.crowd.z);
    if (badgePos.visible) {
      this.dom.squadBadge.style.left = `${badgePos.x}px`;
      this.dom.squadBadge.style.top = `${badgePos.y}px`;
    }

    const progress = THREE.MathUtils.clamp((-this.crowd.z / this.stageLength) * 100, 0, 100);
    this.dom.stageProgress.style.width = `${progress.toFixed(1)}%`;

    if (this.boss && !this.boss.dead && this.boss.engaged && this.state === 'playing') {
      this.dom.bossHud.classList.remove('hidden');
      const pct = (this.boss.hp / this.boss.maxHp) * 100;
      this.dom.bossFill.style.width = `${pct.toFixed(1)}%`;
      this.dom.bossHpText.textContent = `${Math.ceil(this.boss.hp)} / ${this.boss.maxHp}`;
    } else {
      this.dom.bossHud.classList.add('hidden');
    }
  }

  animate() {
    requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, this.clock.getDelta());
    this._lastDt = dt;
    this.elapsed += dt;

    // FPS 計算
    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.dom.fpsText.textContent = `${fps}`;
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    // 海浪滾動動畫
    this.waterTex.offset.y -= dt * 0.18;
    this.waterTex.offset.x = Math.sin(this.elapsed * 0.4) * 0.08;

    if (this.state === 'playing') {
      // 鍵盤左右移動支援
      const keyDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      if (keyDir !== 0) {
        this.crowd.targetX = THREE.MathUtils.clamp(
          this.crowd.targetX + keyDir * 9.5 * dt,
          -BRIDGE_HALF_WIDTH,
          BRIDGE_HALF_WIDTH
        );
      }

      // 前進速度（存活 Boss 擋在前方時絕不可越過 Boss 防線）
      this.crowd.z -= RUN_SPEED * dt;
      if (this.boss && !this.boss.dead) {
        const minClashZ = this.boss.z + 2.35;
        if (this.crowd.z < minClashZ) {
          this.crowd.z = minClashZ;
        }
      }

      this.crowd.update(dt, this.elapsed, BRIDGE_HALF_WIDTH);
      this.handleShooting(dt);
      this.bullets.update(dt);

      this.gates.forEach((g) => g.update(dt));
      this.barrels.forEach((b) => b.update(dt, this.elapsed, this.crowd.z));
      this.zombieManager.update(dt, this.elapsed, this.crowd.z, this.crowd.x);
      if (this.boss && !this.boss.dead) {
        this.boss.update(dt, this.elapsed, this.crowd.z, this.crowd.x);
        // 雙重保險：Boss 往前推進時也推動對撞線，絕不穿過玩家軍團
        if (this.crowd.z < this.boss.z + 2.35) {
          this.crowd.z = this.boss.z + 2.35;
        }
      }

      this.handleBulletCollisions();
      this.handleSquadCollisions();
      this.particles.update(dt);
      this.updateCamera(dt);
      this.updateHud();
    } else {
      // 待命／結算畫面維持待機動態
      this.crowd.update(dt, this.elapsed * 0.45, BRIDGE_HALF_WIDTH);
      this.particles.update(dt);
      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__game = new BridgeRunnerGame();
});
