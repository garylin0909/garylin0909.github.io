import * as THREE from 'three';
import { createRoadTexture, createWaterTexture } from './textures.js';
import { WEAPONS, buildStageData } from './levels.js';
import { SoldierCrowd, ZombieHordeManager, MAX_RENDER_SOLDIERS } from './crowd.js';
import {
  BulletPool,
  ParticlePool,
  MuzzleFlashPool,
  MathGate,
  RollingBarrel,
  RoadBarricade,
  SupportDrone,
  GiantBoss,
  disposeObject3D,
} from './entities.js';
import { sfx } from './audio.js';

const BRIDGE_HALF_WIDTH = 4.55;
const RUN_SPEED = 10.2;
const SAVE_KEY = 'bridge_runner_save_v1';
const MAX_ACTIVE_FLOAT_TEXTS = 22;

export const UPGRADE_DEFS = {
  startSquad: { label: '起始兵力', maxLv: 10, baseCost: 30, mult: 1.45 },
  baseFirepower: { label: '基礎火力', maxLv: 10, baseCost: 40, mult: 1.5 },
  coinBonus: { label: '金幣加成', maxLv: 10, baseCost: 35, mult: 1.45 },
};

export function getUpgradeCost(key, level) {
  const def = UPGRADE_DEFS[key];
  if (!def) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.mult, level));
}

export function sanitizeSaveData(parsed) {
  const data = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  const clampInt = (val, min, max, fallback) => {
    if (typeof val === 'boolean' || typeof val === 'object' || val === undefined || val === '') {
      return fallback;
    }
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(min, Math.min(max, Math.floor(n)));
  };
  const highestUnlockedStage = clampInt(data.highestUnlockedStage, 1, 99, 1);
  const upgrades =
    data.upgrades && typeof data.upgrades === 'object' && !Array.isArray(data.upgrades)
      ? data.upgrades
      : {};
  return {
    coins: clampInt(data.coins, 0, 9999999, 0),
    highestUnlockedStage,
    selectedStage: clampInt(data.selectedStage, 1, highestUnlockedStage, 1),
    muted: data.muted === true,
    upgrades: {
      startSquad: clampInt(upgrades.startSquad, 0, UPGRADE_DEFS.startSquad.maxLv, 0),
      baseFirepower: clampInt(upgrades.baseFirepower, 0, UPGRADE_DEFS.baseFirepower.maxLv, 0),
      coinBonus: clampInt(upgrades.coinBonus, 0, UPGRADE_DEFS.coinBonus.maxLv, 0),
    },
  };
}

export function segmentHitsBox(b, targetX, halfW, minZ, maxZ) {
  const x0 = b.prevX !== undefined ? b.prevX : b.x;
  const z0 = b.prevZ !== undefined ? b.prevZ : b.z;
  const dx = b.x - x0;
  const dz = b.z - z0;
  const minX = targetX - halfW;
  const maxX = targetX + halfW;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x0 <= minX || x0 >= maxX) return null;
  } else {
    const invDx = 1 / dx;
    const tx1 = (minX - x0) * invDx;
    const tx2 = (maxX - x0) * invDx;
    tMin = Math.max(tMin, Math.min(tx1, tx2));
    tMax = Math.min(tMax, Math.max(tx1, tx2));
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (z0 < minZ || z0 > maxZ) return null;
  } else {
    const invDz = 1 / dz;
    const tz1 = (minZ - z0) * invDz;
    const tz2 = (maxZ - z0) * invDz;
    tMin = Math.max(tMin, Math.min(tz1, tz2));
    tMax = Math.min(tMax, Math.max(tz1, tz2));
    if (tMin > tMax) return null;
  }

  return tMin;
}

export class BridgeRunnerGame {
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
    this.muzzleFlashes = new MuzzleFlashPool(this.scene);

    this.gates = [];
    this.barrels = [];
    this.barricades = [];
    this.drones = [];
    this.boss = null;

    // 存檔與成長系統
    this.saveData = this.loadSaveData();
    this.meta = this.saveData;
    sfx.setEnabled(!this.saveData.muted);

    // 狀態
    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'victory' | 'gameover'
    this.stageNum = this.saveData.selectedStage || 1;
    this.stageLength = 290;
    this.runSpeed = RUN_SPEED;
    this.stageData = null;
    this.stageStartFrontZ = 0;
    this.currentWeapon = 'rifle';
    this.shootAccumulator = 0;
    this.shooterCursor = 0;
    this.cameraShake = 0;
    this.peakSoldiers = 4;
    this.bossClashAccum = 0;
    this.runCoins = 0;
    this.coinRemainder = 0;
    this.buffs = { shield: 0, frenzy: 0, drone: 0, overdrive: 0 };

    // 輸入狀態
    this.keys = { left: false, right: false };
    this.isPointerDown = false;
    this.activePointerId = null;
    this.pointerStartX = 0;
    this.crowdStartX = 0;

    // 暫存 UI / 計時器追蹤
    this.activeFloatingTexts = [];
    this.bannerTimer = null;
    this.bossWarnTimer = null;
    this.bumpTimer = null;
    this.bossWarningShown = false;
    this.lastDamagePopupAt = 0;
    this.pendingDamagePopup = 0;

    // FPS 統計
    this.fpsFrames = 0;
    this.fpsTimer = 0;

    this.cacheDom();
    this.dom.soundBtn.textContent = sfx.enabled ? '🔊' : '🔇';
    this.bindEvents();
    this.loadStage(this.stageNum);
    this.onResize();

    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  loadSaveData() {
    try {
      const raw = window.localStorage?.getItem(SAVE_KEY);
      if (!raw) return sanitizeSaveData(null);
      return sanitizeSaveData(JSON.parse(raw));
    } catch (_) {
      return sanitizeSaveData(null);
    }
  }

  persistSaveData() {
    try {
      window.localStorage?.setItem(SAVE_KEY, JSON.stringify(this.saveData));
    } catch (_) {}
  }

  cacheDom() {
    this.dom = {
      squadBadge: document.getElementById('squad-badge'),
      squadCount: document.getElementById('squad-count-text'),
      bossHud: document.getElementById('boss-hud'),
      bossTitle: document.getElementById('boss-title'),
      bossFill: document.getElementById('boss-bar-fill'),
      bossHpText: document.getElementById('boss-hp-text'),
      bossWarningBanner: document.getElementById('boss-warning-banner'),
      floatingTexts: document.getElementById('floating-texts'),
      stageLabel: document.getElementById('stage-label'),
      stageThemeBadge: document.getElementById('stage-theme-badge'),
      stageProgress: document.getElementById('stage-progress-fill'),
      weaponIcon: document.getElementById('weapon-icon'),
      weaponName: document.getElementById('weapon-name'),
      weaponBadge: document.getElementById('weapon-badge'),
      coinCount: document.getElementById('coin-count'),
      buffHud: document.getElementById('buff-hud'),
      shieldBadge: document.getElementById('shield-badge'),
      shieldTime: document.getElementById('shield-time'),
      frenzyBadge: document.getElementById('frenzy-badge'),
      frenzyTime: document.getElementById('frenzy-time'),
      droneBadge: document.getElementById('drone-badge'),
      droneTime: document.getElementById('drone-time'),
      fpsText: document.getElementById('fps-text'),
      renderCountText: document.getElementById('render-count-text'),
      stressBtn: document.getElementById('stress-btn'),
      pauseBtn: document.getElementById('pause-btn'),
      soundBtn: document.getElementById('sound-btn'),
      bannerToast: document.getElementById('banner-toast'),
      overlay: document.getElementById('overlay-screen'),
      modalBadge: document.getElementById('modal-badge'),
      modalTitle: document.getElementById('modal-title'),
      modalDesc: document.getElementById('modal-desc'),
      modalStats: document.getElementById('modal-stats'),
      modalTips: document.getElementById('modal-tips'),
      modalStagePreview: document.getElementById('modal-stage-preview'),
      stageSelect: document.getElementById('stage-select'),
      upgradeShop: document.getElementById('upgrade-shop'),
      upgradeSquadLv: document.getElementById('upgrade-squad-lv'),
      upgradeSquadEffect: document.getElementById('upgrade-squad-effect'),
      upgradeSquadBtn: document.getElementById('upgrade-squad-btn'),
      upgradeFirepowerLv: document.getElementById('upgrade-firepower-lv'),
      upgradeFirepowerEffect: document.getElementById('upgrade-firepower-effect'),
      upgradeFirepowerBtn: document.getElementById('upgrade-firepower-btn'),
      upgradeCoinLv: document.getElementById('upgrade-coin-lv'),
      upgradeCoinEffect: document.getElementById('upgrade-coin-effect'),
      upgradeCoinBtn: document.getElementById('upgrade-coin-btn'),
      resumeBtn: document.getElementById('resume-btn'),
      startBtn: document.getElementById('start-btn'),
      retryBtn: document.getElementById('retry-btn'),
    };
  }

  setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x0284c7, 0.95);
    this.scene.add(this.hemiLight);

    this.sunOffset = new THREE.Vector3(16, 32, 18);
    this.dirLight = new THREE.DirectionalLight(0xfffbeb, 1.25);
    this.dirLight.position.copy(this.sunOffset);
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

    this.rimLight = new THREE.DirectionalLight(0xbae6fd, 0.2);
    this.rimLight.position.set(-14, 16, -18);
    this.scene.add(this.rimLight);
    this.scene.add(this.rimLight.target);
  }

  setupEnvironment() {
    this.currentTheme = null;
    this._appliedTextureKey = null;
    this.waterScrollSpeed = 0.18;

    // 海洋平面（貼圖由 applyTheme 依關卡動態建置與釋放）
    this.waterTex = null;
    const waterGeo = new THREE.PlaneGeometry(360, 460);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMat = new THREE.MeshBasicMaterial();
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.y = -2.2;
    this.scene.add(this.waterMesh);

    // 跨海大橋主體
    this.bridgeGroup = new THREE.Group();
    this.roadTex = null;
    const bridgeLen = 560;

    const roadGeo = new THREE.BoxGeometry(10.2, 0.6, bridgeLen);
    this.roadMat = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const roadMesh = new THREE.Mesh(roadGeo, this.roadMat);
    roadMesh.position.set(0, -0.3, -bridgeLen / 2 + 30);
    roadMesh.receiveShadow = true;
    this.bridgeGroup.add(roadMesh);

    // 左右護欄
    const railGeo = new THREE.BoxGeometry(0.32, 0.55, bridgeLen);
    this.railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.4 });
    const leftRail = new THREE.Mesh(railGeo, this.railMat);
    leftRail.position.set(-5.05, 0.28, -bridgeLen / 2 + 30);
    const rightRail = new THREE.Mesh(railGeo, this.railMat);
    rightRail.position.set(5.05, 0.28, -bridgeLen / 2 + 30);
    this.bridgeGroup.add(leftRail, rightRail);

    // 護欄頂部警示條
    const capGeo = new THREE.BoxGeometry(0.36, 0.12, bridgeLen);
    this.capMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 });
    const leftCap = new THREE.Mesh(capGeo, this.capMat);
    leftCap.position.set(-5.05, 0.58, -bridgeLen / 2 + 30);
    const rightCap = new THREE.Mesh(capGeo, this.capMat);
    rightCap.position.set(5.05, 0.58, -bridgeLen / 2 + 30);
    this.bridgeGroup.add(leftCap, rightCap);

    // 橋墩批次渲染
    const pillarCount = 34;
    const pillarGeo = new THREE.CylinderGeometry(0.55, 0.65, 5.0, 10);
    this.pillarMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
    const pillars = new THREE.InstancedMesh(pillarGeo, this.pillarMat, pillarCount * 2);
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

    // 關卡主題橋側建築群組（永久掛載於 bridgeGroup 內，確保 scene.children.length 恆定）
    this.themePropsGroup = new THREE.Group();
    this.bridgeGroup.add(this.themePropsGroup);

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

  disposeThemeProps() {
    if (!this.themePropsGroup) return;
    disposeObject3D(this.themePropsGroup);
    this.themePropsGroup.clear();
  }

  buildThemeProps(theme, stageLength = 350) {
    this.disposeThemeProps();
    if (!this.themePropsGroup) return;

    const style = theme?.id || 'coastal';
    const maxDist = Math.max(300, stageLength + 24);

    if (style === 'industrial') {
      // 夕陽工業高架橋：鋼架桁架門柱（|x| >= 5.35）＋ 遠處水面工業煙囪／塔架
      const step = 48;
      const count = Math.floor(maxDist / step) + 1;
      const steelMat = new THREE.MeshStandardMaterial({ color: 0x44403c, metalness: 0.72, roughness: 0.35 });
      const rustMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, metalness: 0.45, roughness: 0.55 });
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

      const colGeo = new THREE.BoxGeometry(0.58, 9.8, 0.58);
      const braceGeo = new THREE.BoxGeometry(1.15, 0.32, 0.45);
      const beaconGeo = new THREE.SphereGeometry(0.24, 8, 6);
      const stackGeo = new THREE.CylinderGeometry(0.75, 1.05, 11.5, 10);

      const cols = new THREE.InstancedMesh(colGeo, steelMat, count * 2);
      const braces = new THREE.InstancedMesh(braceGeo, rustMat, count * 2);
      const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, count * 2);
      const stacks = new THREE.InstancedMesh(stackGeo, steelMat, count * 2);

      const dummy = new THREE.Object3D();
      let idx = 0;
      for (let i = 0; i < count; i++) {
        const pz = -18 - i * step;
        [-1, 1].forEach((side) => {
          dummy.position.set(side * 5.55, 2.7, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          cols.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(side * 5.05, 7.25, pz);
          dummy.rotation.set(0, 0, side * -0.22);
          dummy.updateMatrix();
          braces.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(side * 5.55, 7.85, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          beacons.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(side * (14.5 + (i % 2) * 3.5), 3.4, pz - 18);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          stacks.setMatrixAt(idx, dummy.matrix);

          idx++;
        });
      }
      this.themePropsGroup.add(cols, braces, beacons, stacks);
    } else if (style === 'neon') {
      // 暗夜霓虹要塞：黑曜石巨柱 + 霓虹光條 + 高空能量門拱（y >= 9.6，不遮擋視線）+ 水面方尖碑
      const step = 44;
      const count = Math.floor(maxDist / step) + 1;
      const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.25 });
      const magentaMat = new THREE.MeshBasicMaterial({ color: 0xe879f9 });
      const cyanMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });

      const pylonGeo = new THREE.BoxGeometry(0.66, 11.8, 0.72);
      const stripGeo = new THREE.BoxGeometry(0.14, 7.6, 0.78);
      const archGeo = new THREE.BoxGeometry(11.7, 0.28, 0.42);
      const obeliskGeo = new THREE.CylinderGeometry(0.45, 1.15, 13.5, 4);

      const pylons = new THREE.InstancedMesh(pylonGeo, darkMat, count * 2);
      const strips = new THREE.InstancedMesh(stripGeo, magentaMat, count * 2);
      const arches = new THREE.InstancedMesh(archGeo, cyanMat, count);
      const obelisks = new THREE.InstancedMesh(obeliskGeo, darkMat, count * 2);
      const obeliskTips = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.55, 0), cyanMat, count * 2);

      const dummy = new THREE.Object3D();
      let idx = 0;
      for (let i = 0; i < count; i++) {
        const pz = -18 - i * step;

        dummy.position.set(0, 9.6, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        arches.setMatrixAt(i, dummy.matrix);

        [-1, 1].forEach((side) => {
          dummy.position.set(side * 5.6, 3.7, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          pylons.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(side * 5.26, 4.2, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          strips.setMatrixAt(idx, dummy.matrix);

          const ox = side * (15.5 + (i % 2) * 4.0);
          const oz = pz - 16;
          dummy.position.set(ox, 4.3, oz);
          dummy.rotation.set(0, Math.PI / 4, 0);
          dummy.updateMatrix();
          obelisks.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(ox, 11.5, oz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          obeliskTips.setMatrixAt(idx, dummy.matrix);

          idx++;
        });
      }
      this.themePropsGroup.add(pylons, strips, arches, obelisks, obeliskTips);
    } else {
      // 海灣跨海大橋：潔白斜張橋塔柱與雙側斜拉索（無橫樑遮擋）
      const step = 54;
      const count = Math.floor(maxDist / step) + 1;
      const towerMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.2 });
      const cableMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      const towerGeo = new THREE.BoxGeometry(0.55, 9.8, 0.65);
      const cableGeo = new THREE.CylinderGeometry(0.045, 0.045, 15.2, 5);
      const beaconGeo = new THREE.SphereGeometry(0.22, 8, 6);

      const towers = new THREE.InstancedMesh(towerGeo, towerMat, count * 2);
      const cables = new THREE.InstancedMesh(cableGeo, cableMat, count * 4);
      const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, count * 2);

      const dummy = new THREE.Object3D();
      let idx = 0;
      let cIdx = 0;
      for (let i = 0; i < count; i++) {
        const pz = -20 - i * step;
        [-1, 1].forEach((side) => {
          dummy.position.set(side * 5.55, 2.7, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          towers.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(side * 5.55, 7.75, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          beacons.setMatrixAt(idx, dummy.matrix);

          dummy.position.set(side * 5.3, 4.0, pz - 6.8);
          dummy.rotation.set(1.12, 0, 0);
          dummy.updateMatrix();
          cables.setMatrixAt(cIdx++, dummy.matrix);

          dummy.position.set(side * 5.3, 4.0, pz + 6.8);
          dummy.rotation.set(-1.12, 0, 0);
          dummy.updateMatrix();
          cables.setMatrixAt(cIdx++, dummy.matrix);

          idx++;
        });
      }
      this.themePropsGroup.add(towers, cables, beacons);
    }
  }

  applyTheme(theme, stageLength = this.stageLength) {
    if (!theme) return;
    this.currentTheme = theme;

    this.scene.background.setHex(theme.skyColor);
    this.scene.fog.color.setHex(theme.fogColor);
    this.scene.fog.near = theme.fogNear;
    this.scene.fog.far = theme.fogFar;

    this.hemiLight.color.setHex(theme.hemiSky);
    this.hemiLight.groundColor.setHex(theme.hemiGround);
    this.hemiLight.intensity = theme.hemiIntensity ?? 0.95;

    this.dirLight.color.setHex(theme.sunColor);
    this.dirLight.intensity = theme.sunIntensity ?? 1.25;
    if (Array.isArray(theme.sunOffset) && theme.sunOffset.length === 3) {
      this.sunOffset.set(theme.sunOffset[0], theme.sunOffset[1], theme.sunOffset[2]);
    } else {
      this.sunOffset.set(16, 32, 18);
    }

    if (this.rimLight) {
      this.rimLight.color.setHex(theme.rimColor ?? 0xbae6fd);
      this.rimLight.intensity = theme.rimIntensity ?? 0.2;
    }

    this.railMat.color.setHex(theme.railColor);
    this.railMat.emissive.setHex(theme.railEmissive || 0x000000);
    this.railMat.emissiveIntensity = theme.railEmissive ? 0.35 : 0;

    this.capMat.color.setHex(theme.accentColor);
    this.capMat.emissive.setHex(theme.capEmissive ?? 0x000000);
    this.capMat.emissiveIntensity = theme.capEmissiveIntensity ?? 0;

    if (this.pillarMat) {
      this.pillarMat.color.setHex(theme.pillarColor ?? 0x94a3b8);
    }
    this.roadMat.roughness = theme.roadRoughness ?? 0.8;
    this.waterScrollSpeed = theme.waterScrollSpeed ?? 0.18;

    const texKey = theme.id || String(this.stageNum);
    if (this._appliedTextureKey !== texKey) {
      const prevRoadTex = this.roadTex;
      const nextRoadTex = createRoadTexture(theme);
      this.roadTex = nextRoadTex;
      this.roadMat.map = nextRoadTex;
      this.roadMat.needsUpdate = true;
      if (prevRoadTex) prevRoadTex.dispose();

      const prevWaterTex = this.waterTex;
      const nextWaterTex = createWaterTexture(theme);
      this.waterTex = nextWaterTex;
      this.waterMat.map = nextWaterTex;
      this.waterMat.needsUpdate = true;
      if (prevWaterTex) prevWaterTex.dispose();

      this._appliedTextureKey = texKey;
    }

    this.buildThemeProps(theme, stageLength);
  }

  bindEvents() {
    window.addEventListener('resize', () => this.onResize());

    window.addEventListener('keydown', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = true;
      if (
        !e.repeat &&
        (e.code === 'KeyP' || e.code === 'Escape') &&
        (this.state === 'playing' || this.state === 'paused')
      ) {
        if (this.state === 'playing') this.pauseGame();
        else this.resumeGame();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') this.keys.right = false;
    });

    // 滑鼠與觸控左右拖曳控制
    this.canvas.addEventListener('pointerdown', (e) => {
      sfx.init();
      if (this.state !== 'playing') return;
      if (this.activePointerId !== null) return;
      this.isPointerDown = true;
      this.activePointerId = e.pointerId;
      this.pointerStartX = e.clientX;
      this.crowdStartX = this.crowd.targetX;
      try {
        this.canvas.setPointerCapture?.(e.pointerId);
      } catch (_) {}
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.isPointerDown || this.state !== 'playing') return;
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      const deltaPx = e.clientX - this.pointerStartX;
      const sensitivity = 11.5 / Math.min(window.innerWidth, 560);
      this.crowd.targetX = THREE.MathUtils.clamp(
        this.crowdStartX + deltaPx * sensitivity,
        -BRIDGE_HALF_WIDTH,
        BRIDGE_HALF_WIDTH
      );
    });

    const onPointerEnd = (e) => {
      if (this.activePointerId !== null && e.pointerId !== this.activePointerId) return;
      this.isPointerDown = false;
      this.activePointerId = null;
    };
    window.addEventListener('pointerup', onPointerEnd);
    window.addEventListener('pointercancel', onPointerEnd);

    window.addEventListener('blur', () => this.resetInput());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetInput();
    });

    this.dom.soundBtn.addEventListener('click', () => {
      const on = sfx.toggle();
      this.saveData.muted = !on;
      this.persistSaveData();
      this.dom.soundBtn.textContent = on ? '🔊' : '🔇';
      if (on) sfx.uiClick();
    });

    this.dom.pauseBtn.addEventListener('click', () => {
      sfx.init();
      sfx.uiClick();
      if (this.state === 'playing') this.pauseGame();
      else if (this.state === 'paused') this.resumeGame();
    });

    this.dom.resumeBtn.addEventListener('click', () => {
      sfx.init();
      sfx.uiClick();
      this.resumeGame();
    });

    this.dom.retryBtn.addEventListener('click', () => {
      sfx.init();
      sfx.uiClick();
      this.loadStage(this.stageNum);
      this.startGame();
    });

    this.dom.stressBtn.addEventListener('click', () => {
      sfx.init();
      if (this.state === 'victory') {
        this.loadStage(Math.min(99, this.stageNum + 1));
      } else if (this.state === 'gameover') {
        this.loadStage(this.stageNum);
      }
      if (this.state === 'paused') {
        this.resumeGame();
      } else if (this.state !== 'playing') {
        this.startGame();
      }
      this.setSoldierCount(this.crowd.logicalCount + 500);
      sfx.passGoodGate();
      this.particles.burst(this.crowd.x, 1.3, this.crowd.z, 0x38bdf8, 22, 8);
      this.spawnFloatingText(this.crowd.x, 2.5, this.crowd.z, '+500 兵力實測！', 'big');
    });

    this.dom.startBtn.addEventListener('click', () => {
      sfx.init();
      sfx.uiClick();
      if (this.state === 'victory') {
        this.loadStage(Math.min(99, this.stageNum + 1));
      } else {
        this.loadStage(this.stageNum);
      }
      this.startGame();
    });

    this.dom.upgradeSquadBtn.addEventListener('click', () => this.buyUpgrade('startSquad'));
    this.dom.upgradeFirepowerBtn.addEventListener('click', () => this.buyUpgrade('baseFirepower'));
    this.dom.upgradeCoinBtn.addEventListener('click', () => this.buyUpgrade('coinBonus'));
  }

  buyUpgrade(key) {
    sfx.init();
    const def = UPGRADE_DEFS[key];
    if (!def) return;
    const lv = this.saveData.upgrades[key] || 0;
    if (lv >= def.maxLv) return;
    const cost = getUpgradeCost(key, lv);
    if (this.saveData.coins < cost) return;

    this.saveData.coins -= cost;
    this.saveData.upgrades[key] = lv + 1;
    this.persistSaveData();
    sfx.upgrade();

    if (this.state === 'menu') {
      this.loadStage(this.stageNum);
    } else {
      this.renderMetaUI();
    }
  }

  renderMetaUI() {
    this.dom.coinCount.textContent = `${this.saveData.coins}`;

    const squadLv = this.saveData.upgrades.startSquad;
    const fpLv = this.saveData.upgrades.baseFirepower;
    const coinLv = this.saveData.upgrades.coinBonus;

    const updateRow = (key, lv, lvEl, effEl, btnEl, effText) => {
      const def = UPGRADE_DEFS[key];
      const maxed = lv >= def.maxLv;
      const cost = getUpgradeCost(key, lv);
      lvEl.textContent = `Lv.${lv}`;
      effEl.textContent = effText;
      btnEl.textContent = maxed ? '已滿級' : `🪙 ${cost}`;
      btnEl.disabled = maxed || this.saveData.coins < cost;
    };

    updateRow(
      'startSquad',
      squadLv,
      this.dom.upgradeSquadLv,
      this.dom.upgradeSquadEffect,
      this.dom.upgradeSquadBtn,
      `開局 +${squadLv * 2} 名初始士兵（下一級 +2）`
    );
    updateRow(
      'baseFirepower',
      fpLv,
      this.dom.upgradeFirepowerLv,
      this.dom.upgradeFirepowerEffect,
      this.dom.upgradeFirepowerBtn,
      `全武器傷害 +${fpLv * 6}%（下一級 +6%）`
    );
    updateRow(
      'coinBonus',
      coinLv,
      this.dom.upgradeCoinLv,
      this.dom.upgradeCoinEffect,
      this.dom.upgradeCoinBtn,
      `金幣獲得 +${coinLv * 20}%（下一級 +20%）`
    );

    const maxVisibleStages = Math.min(99, Math.max(3, this.saveData.highestUnlockedStage + 1));
    const chips = [];
    for (let s = 1; s <= maxVisibleStages; s++) {
      const unlocked = s <= this.saveData.highestUnlockedStage;
      const active = s === this.stageNum;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `stage-chip${active ? ' active' : ''}`;
      btn.dataset.stage = String(s);
      btn.disabled = !unlocked;
      btn.textContent = unlocked ? `第 ${s} 關` : `🔒 第 ${s} 關`;
      btn.addEventListener('click', () => {
        if (!unlocked) return;
        sfx.init();
        sfx.uiClick();
        if (this.state === 'victory' || this.state === 'gameover') {
          this.state = 'menu';
          this.dom.modalBadge.textContent = '經典廣告玩法還原';
          this.dom.modalTitle.textContent = '絕地橋樑軍團';
          this.dom.modalDesc.innerHTML =
            '邊跑邊開火！用子彈把<strong>紅色負數門射成藍色正數門</strong>，<br />引爆 TNT、拾取無人機與護盾增益，迎戰強大關卡 Boss！';
          this.dom.modalStats.classList.add('hidden');
          this.dom.modalStats.innerHTML = '';
          this.dom.modalTips.classList.remove('hidden');
          this.dom.resumeBtn.classList.add('hidden');
          this.dom.startBtn.classList.remove('hidden');
          this.dom.retryBtn.classList.add('hidden');
        }
        this.saveData.selectedStage = s;
        this.persistSaveData();
        this.loadStage(s);
        this.dom.startBtn.textContent = `開始第 ${s} 關 ▶`;
      });
      chips.push(btn);
    }
    this.dom.stageSelect.replaceChildren(...chips);

    if (this.dom.modalStagePreview) {
      const theme = this.stageData?.theme;
      const previewText = `${theme?.badgeIcon || ''} ${this.stageData?.title || ''} ｜ Boss：${this.stageData?.boss?.name || ''}`.trim();
      this.dom.modalStagePreview.textContent = previewText;
      this.dom.modalStagePreview.classList.toggle('hidden', this.state !== 'menu');
    }
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 60 : 50;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  resetInput() {
    this.keys.left = false;
    this.keys.right = false;
    this.isPointerDown = false;
    this.activePointerId = null;
  }

  clearFloatingTexts() {
    this.activeFloatingTexts.forEach((entry) => {
      clearTimeout(entry.timer);
      entry.el.remove();
    });
    this.activeFloatingTexts.length = 0;
    this.dom.floatingTexts.replaceChildren();
  }

  clearBanner() {
    clearTimeout(this.bannerTimer);
    this.bannerTimer = null;
    this.dom.bannerToast.classList.add('hidden');
  }

  clearBossWarning() {
    clearTimeout(this.bossWarnTimer);
    this.bossWarnTimer = null;
    this.dom.bossWarningBanner.classList.add('hidden');
  }

  clearStageEntities() {
    this.gates.forEach((g) => g.destroy());
    this.gates = [];
    this.barrels.forEach((b) => b.destroy());
    this.barrels = [];
    this.barricades.forEach((b) => b.destroy());
    this.barricades = [];
    this.drones.forEach((d) => d.destroy());
    this.drones = [];
    if (this.boss) {
      this.boss.destroy();
      this.boss = null;
    }
    this.zombieManager.clear();
    this.bullets.clear();
    this.particles.clear();
    this.muzzleFlashes.clear();
    this.clearFloatingTexts();
    this.clearBanner();
    this.clearBossWarning();
  }

  resetBuffs() {
    this.buffs = { shield: 0, frenzy: 0, drone: 0, overdrive: 0 };
    this.drones.forEach((d) => d.destroy());
    this.drones = [];
    this.crowd.setBuffVisuals({ shieldActive: false, frenzyActive: false });
    this.updateBuffHud();
  }

  loadStage(stageNum) {
    this.clearStageEntities();
    this.stageNum = stageNum;
    const data = buildStageData(stageNum);
    this.stageData = data;
    this.stageLength = data.length;
    this.runSpeed = data.runSpeed ?? RUN_SPEED;
    this.applyTheme(data.theme, data.length);

    this.shootAccumulator = 0;
    this.shooterCursor = 0;
    this.cameraShake = 0;
    this.bossClashAccum = 0;
    this.runCoins = 0;
    this.coinRemainder = 0;
    this.bossWarningShown = false;
    this.lastDamagePopupAt = 0;
    this.pendingDamagePopup = 0;
    this.resetInput();
    clearTimeout(this.bumpTimer);
    this.bumpTimer = null;
    this.dom.squadBadge.classList.remove('bump');

    const startSoldiers = data.initialSoldiers + (this.saveData.upgrades.startSquad || 0) * 2;
    this.crowd.reset(startSoldiers);
    this.stageStartFrontZ = this.crowd.getFrontMinOz();
    this.peakSoldiers = startSoldiers;

    this.resetBuffs();
    this.equipWeapon('rifle', false, true);

    data.gates.forEach((g) => {
      const gate = new MathGate(this.scene, g);
      this.gates.push(gate);
    });

    data.barrels.forEach((b) => {
      this.barrels.push(new RollingBarrel(this.scene, b));
    });

    (data.barricades || []).forEach((bar) => {
      this.barricades.push(new RoadBarricade(this.scene, bar));
    });

    data.zombieWaves.forEach((w) => {
      this.zombieManager.spawnWave(w);
    });

    this.finishMesh.position.z = -(this.stageLength + 4);
    this.boss = new GiantBoss(this.scene, -this.stageLength, data.boss || data.bossHp);

    this.dom.stageLabel.textContent = `第 ${this.stageNum} 關`;
    if (this.dom.stageThemeBadge) {
      this.dom.stageThemeBadge.textContent = `${data.theme?.badgeIcon || ''} ${data.theme?.shortName || data.subtitle || ''}`.trim();
    }
    document.body.dataset.stageTheme = data.theme?.id || 'coastal';
    this.dom.stageProgress.style.width = '0%';
    this.dom.bossTitle.textContent = `☠️ ${this.boss.name}`;
    this.dom.bossHud.classList.add('hidden');
    this.dom.pauseBtn.classList.add('hidden');
    this.dom.pauseBtn.textContent = '⏸️';
    this.updateCamera(0.016, true);
    this.crowd.update(0.016, 0, BRIDGE_HALF_WIDTH);
    this.updateHud();
    this.renderMetaUI();
  }

  startGame() {
    this.state = 'playing';
    this.dom.overlay.classList.add('hidden');
    this.dom.squadBadge.classList.remove('hidden');
    this.dom.pauseBtn.classList.remove('hidden');
    this.dom.pauseBtn.textContent = '⏸️';
    this.dom.retryBtn.classList.add('hidden');
    this.dom.resumeBtn.classList.add('hidden');
    this.dom.startBtn.classList.remove('hidden');
    this.dom.stageSelect.classList.remove('hidden');
    this.dom.upgradeShop.classList.remove('hidden');
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.resetInput();
    this.dom.pauseBtn.textContent = '▶';
    this.dom.squadBadge.classList.add('hidden');
    this.dom.modalBadge.textContent = 'PAUSED';
    this.dom.modalTitle.textContent = '⏸️ 遊戲暫停';
    this.dom.modalDesc.textContent = `目前進度：第 ${this.stageNum} 關（存活兵力 ${this.crowd.logicalCount} 人）`;
    this.dom.modalStats.classList.add('hidden');
    this.dom.modalTips.classList.add('hidden');
    this.dom.modalStagePreview?.classList.add('hidden');
    this.dom.stageSelect.classList.add('hidden');
    this.dom.upgradeShop.classList.add('hidden');
    this.dom.resumeBtn.classList.remove('hidden');
    this.dom.startBtn.classList.add('hidden');
    this.dom.retryBtn.classList.remove('hidden');
    this.dom.overlay.classList.remove('hidden');
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.clock.getDelta();
    this.dom.pauseBtn.textContent = '⏸️';
    this.dom.overlay.classList.add('hidden');
    this.dom.squadBadge.classList.remove('hidden');
  }

  equipWeapon(weaponKey, showToast = true, force = false) {
    const nextW = WEAPONS[weaponKey];
    if (!nextW) return false;
    const curW = WEAPONS[this.currentWeapon];

    if (!force && curW && nextW.tier <= curW.tier) {
      const bonus = nextW.tier === curW.tier ? 12 : 10;
      this.setSoldierCount(this.crowd.logicalCount + bonus);
      this.activateBuff('overdrive', 3.0);
      if (showToast) {
        this.showBanner(
          nextW.tier === curW.tier
            ? `🔥 武器共鳴！+${bonus} 士兵`
            : `🛡️ 保留高階武器！+${bonus} 士兵`
        );
      }
      return false;
    }

    this.currentWeapon = weaponKey;
    this.crowd.setWeaponTint(weaponKey);
    this.dom.weaponIcon.textContent = nextW.icon;
    this.dom.weaponName.textContent = nextW.name;
    this.dom.weaponBadge.textContent = `T${nextW.tier}`;

    if (showToast) {
      this.showBanner(`${nextW.icon} 升級武器：${nextW.name}！`);
    }
    return true;
  }

  activateBuff(buffType, duration = null) {
    if (buffType === 'shield') {
      this.buffs.shield = Math.max(this.buffs.shield, duration ?? 8.0);
      this.showBanner('🛡️ 獲得護盾防護！');
    } else if (buffType === 'frenzy') {
      this.buffs.frenzy = Math.max(this.buffs.frenzy, duration ?? 7.0);
      this.showBanner('⚡ 狂暴射速 2× 啟動！');
    } else if (buffType === 'drone') {
      this.buffs.drone = Math.max(this.buffs.drone, duration ?? 12.0);
      if (this.drones.length === 0) {
        const droneDmg = 2.6 * (1 + (this.saveData.upgrades.baseFirepower || 0) * 0.06);
        this.drones.push(new SupportDrone(this.scene, { x: this.crowd.x, z: this.crowd.z - 1.2, damage: droneDmg }));
      }
      this.showBanner('🛸 支援無人機出動！');
    } else if (buffType === 'overdrive') {
      this.buffs.overdrive = Math.max(this.buffs.overdrive, duration ?? 3.0);
    }

    this.crowd.setBuffVisuals({
      shieldActive: this.buffs.shield > 0,
      frenzyActive: this.buffs.frenzy > 0 || this.buffs.overdrive > 0,
    });
    this.updateBuffHud();
  }

  updateBuffHud() {
    const hasShield = this.buffs.shield > 0;
    const hasFrenzy = this.buffs.frenzy > 0 || this.buffs.overdrive > 0;
    const hasDrone = this.buffs.drone > 0;

    this.dom.shieldBadge.classList.toggle('hidden', !hasShield);
    this.dom.frenzyBadge.classList.toggle('hidden', !hasFrenzy);
    this.dom.droneBadge.classList.toggle('hidden', !hasDrone);
    this.dom.buffHud.classList.toggle('hidden', !(hasShield || hasFrenzy || hasDrone));

    if (hasShield) this.dom.shieldTime.textContent = `${Math.ceil(this.buffs.shield)}s`;
    if (hasFrenzy) {
      const rem = Math.max(this.buffs.frenzy, this.buffs.overdrive);
      this.dom.frenzyTime.textContent = `${Math.ceil(rem)}s`;
    }
    if (hasDrone) this.dom.droneTime.textContent = `${Math.ceil(this.buffs.drone)}s`;
  }

  addCoins(baseAmount) {
    if (baseAmount <= 0) return 0;
    const bonusMult = 1 + (this.saveData.upgrades.coinBonus || 0) * 0.2;
    const raw = baseAmount * bonusMult + this.coinRemainder;
    const gained = Math.floor(raw);
    this.coinRemainder = raw - gained;
    if (gained > 0) {
      this.runCoins += gained;
      this.saveData.coins += gained;
      this.dom.coinCount.textContent = `${this.saveData.coins}`;
      this.persistSaveData();
    }
    return gained;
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

  showBossWarning(text = '⚠️ 警告：終點 Boss 接近中！') {
    const el = this.dom.bossWarningBanner;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this.bossWarnTimer);
    this.bossWarnTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  spawnFloatingText(worldX, worldY, worldZ, text, styleClass = 'pos') {
    if (this.activeFloatingTexts.length >= MAX_ACTIVE_FLOAT_TEXTS) {
      const oldest = this.activeFloatingTexts.shift();
      if (oldest) {
        clearTimeout(oldest.timer);
        oldest.el.remove();
      }
    }
    const screen = this.projectToScreen(worldX, worldY, worldZ);
    if (!screen.visible) return;
    const div = document.createElement('div');
    div.className = `float-pop ${styleClass}`;
    div.textContent = text;
    div.style.left = `${screen.x}px`;
    div.style.top = `${screen.y}px`;
    this.dom.floatingTexts.appendChild(div);
    const entry = { el: div, timer: null };
    entry.timer = setTimeout(() => {
      div.remove();
      const idx = this.activeFloatingTexts.indexOf(entry);
      if (idx !== -1) this.activeFloatingTexts.splice(idx, 1);
    }, 860);
    this.activeFloatingTexts.push(entry);
  }

  spawnThrottledDamagePopup(worldX, worldY, worldZ, dmg) {
    this.pendingDamagePopup += dmg;
    const now = performance.now();
    if (now - this.lastDamagePopupAt >= 110) {
      const total = Math.max(1, Math.round(this.pendingDamagePopup));
      this.pendingDamagePopup = 0;
      this.lastDamagePopupAt = now;
      this.spawnFloatingText(worldX, worldY, worldZ, `-${total}`, 'dmg');
    }
  }

  bumpSquadBadge() {
    this.dom.squadBadge.classList.add('bump');
    clearTimeout(this.bumpTimer);
    this.bumpTimer = setTimeout(() => this.dom.squadBadge.classList.remove('bump'), 110);
  }

  setSoldierCount(newCount) {
    if (this.state !== 'playing') return;
    this.crowd.logicalCount = Math.max(0, Math.min(99999, Math.round(newCount)));
    this.peakSoldiers = Math.max(this.peakSoldiers, this.crowd.logicalCount);
    this.crowd.updateEliteState(this.elapsed);
    this.bumpSquadBadge();

    if (this.crowd.logicalCount <= 0 && this.state === 'playing') {
      this.onDefeat();
    }
  }

  applySquadDamage(loss, hitX, hitZ) {
    if (this.state !== 'playing') return false;
    if (this.buffs.shield > 0) {
      sfx.buff();
      this.particles.burst(hitX, 1.1, hitZ, 0x38bdf8, 12, 6);
      this.spawnFloatingText(hitX, 2.0, hitZ, '🛡️ 護盾吸收', 'pos');
      return false;
    }
    this.cameraShake = Math.max(this.cameraShake, 0.32);
    this.spawnFloatingText(hitX, 2.0, hitZ, `-${loss}`, 'neg');
    this.setSoldierCount(this.crowd.logicalCount - loss);
    return true;
  }

  onVictory() {
    if (this.state !== 'playing') return;
    this.state = 'victory';
    this.resetInput();
    this.clearBanner();
    this.clearBossWarning();
    this.bullets.clear();
    sfx.victory();

    const clearBonus = this.addCoins(35 + this.stageNum * 20);
    const nextStage = Math.min(99, this.stageNum + 1);
    if (nextStage > this.saveData.highestUnlockedStage) {
      this.saveData.highestUnlockedStage = nextStage;
    }
    this.saveData.selectedStage = nextStage;
    this.persistSaveData();

    const bossTitle = this.stageData?.boss?.name || '終點裝甲暴君';
    this.dom.squadBadge.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.dom.pauseBtn.classList.add('hidden');
    this.dom.stageProgress.style.width = '100%';
    this.dom.modalBadge.textContent = `STAGE ${this.stageNum} CLEAR`;
    this.dom.modalTitle.textContent = '🎉 大獲全勝！';
    this.dom.modalDesc.textContent = `你的軍團成功轟碎了第 ${this.stageNum} 關的【${bossTitle}】！準備好迎接更猛烈的下一關嗎？`;
    this.dom.modalStats.classList.remove('hidden');
    this.dom.modalStats.innerHTML = `最高兵力規模：${this.peakSoldiers} 人<br>存活兵力：${this.crowd.logicalCount} 人<br>本局獲得金幣：🪙 +${this.runCoins}（通關獎勵 +${clearBonus}）`;
    this.dom.modalTips.classList.add('hidden');
    this.dom.stageSelect.classList.remove('hidden');
    this.dom.upgradeShop.classList.remove('hidden');
    this.dom.resumeBtn.classList.add('hidden');
    this.dom.startBtn.classList.remove('hidden');
    this.dom.startBtn.textContent = this.stageNum >= 99 ? '再戰第 99 關 ▶' : `前往第 ${nextStage} 關 ▶`;
    this.dom.retryBtn.classList.remove('hidden');
    this.renderMetaUI();
    this.dom.overlay.classList.remove('hidden');
  }

  onDefeat() {
    if (this.state !== 'playing') return;
    this.state = 'gameover';
    this.resetInput();
    this.clearBanner();
    this.clearBossWarning();
    this.bullets.clear();
    sfx.defeat();

    this.dom.squadCount.textContent = '0';
    this.dom.squadBadge.classList.add('hidden');
    this.dom.bossHud.classList.add('hidden');
    this.dom.pauseBtn.classList.add('hidden');
    this.dom.modalBadge.textContent = 'MISSION FAILED';
    this.dom.modalTitle.textContent = '💥 全軍覆沒';
    this.dom.modalDesc.textContent = '別灰心！利用金幣在戰前商店強化起始兵力或基礎火力，並善用 TNT 與護盾突破防線！';
    this.dom.modalStats.classList.remove('hidden');
    this.dom.modalStats.innerHTML = `本局最高兵力：${this.peakSoldiers} 人<br>本局累積金幣：🪙 +${this.runCoins}`;
    this.dom.modalTips.classList.add('hidden');
    this.dom.stageSelect.classList.remove('hidden');
    this.dom.upgradeShop.classList.remove('hidden');
    this.dom.resumeBtn.classList.add('hidden');
    this.dom.startBtn.classList.remove('hidden');
    this.dom.startBtn.textContent = '重新挑戰本關 ↻';
    this.dom.retryBtn.classList.add('hidden');
    this.renderMetaUI();
    this.dom.overlay.classList.remove('hidden');
  }

  handleShooting(dt) {
    if (this.crowd.logicalCount <= 0) return;

    const w = WEAPONS[this.currentWeapon];
    const muzzles = this.crowd.getMuzzlePoints(16);
    if (muzzles.length === 0) return;

    const shooterStreams = muzzles.length;
    const squadN = this.crowd.logicalCount;
    const armyPower =
      squadN <= 220
        ? Math.pow(squadN, 0.78)
        : Math.pow(220, 0.78) + Math.pow(squadN - 220, 0.45) * 1.1;
    const firepowerMult = 1 + (this.saveData.upgrades.baseFirepower || 0) * 0.06;
    const singleBulletDmg = ((w.damage * (armyPower / shooterStreams)) / w.pellets) * firepowerMult;

    const rateMult = (this.buffs.frenzy > 0 ? 2.0 : 1.0) * (this.buffs.overdrive > 0 ? 1.35 : 1.0);
    const shotsPerSec = (shooterStreams / w.fireInterval) * rateMult;
    this.shootAccumulator += shotsPerSec * dt;

    let firedAny = false;
    let flashBudget = 3;
    while (this.shootAccumulator >= 1) {
      this.shootAccumulator -= 1;
      const m = muzzles[this.shooterCursor % muzzles.length];
      this.shooterCursor++;

      for (let p = 0; p < w.pellets; p++) {
        const angleOffset =
          w.pellets === 1
            ? (Math.random() - 0.5) * w.spread
            : (p / (w.pellets - 1) - 0.5) * w.spread * 2 + (Math.random() - 0.5) * 0.03;
        const vx = Math.sin(angleOffset) * w.bulletSpeed;
        const vz = -Math.cos(angleOffset) * w.bulletSpeed;
        this.bullets.spawn(m.x, m.y, m.z, vx, vz, singleBulletDmg, this.currentWeapon);
      }
      if (flashBudget > 0) {
        this.muzzleFlashes.spawn(m.x, m.y + 0.04, m.z - 0.18, w.color);
        flashBudget--;
      }
      firedAny = true;
    }

    if (firedAny) {
      this.crowd.triggerRecoil();
      sfx.shoot(this.currentWeapon);
    }
  }

  segmentHitsBox(b, targetX, halfW, minZ, maxZ) {
    return segmentHitsBox(b, targetX, halfW, minZ, maxZ);
  }

  handleBulletCollisions() {
    if (this.state !== 'playing') return;
    const bulletArr = this.bullets.bullets;
    const now = performance.now();
    const zombies = this.zombieManager.zombies;

    for (let i = bulletArr.length - 1; i >= 0; i--) {
      const b = bulletArr[i];
      let bestHit = null;

      // 1. 掃描數字計算門
      for (let gIdx = 0; gIdx < this.gates.length; gIdx++) {
        const g = this.gates[gIdx];
        if (g.consumed) continue;
        const t = this.segmentHitsBox(b, g.x, g.width * 0.48, g.z - 0.55, g.z + 0.55);
        if (t !== null && (!bestHit || t < bestHit.t)) {
          bestHit = { kind: 'gate', t, target: g, index: gIdx };
        }
      }

      // 2. 掃描滾動木桶
      for (let bIdx = this.barrels.length - 1; bIdx >= 0; bIdx--) {
        const brl = this.barrels[bIdx];
        if (brl.dead) continue;
        const t = this.segmentHitsBox(b, brl.x, 1.15, brl.z - 0.95, brl.z + 0.95);
        if (t !== null && (!bestHit || t < bestHit.t)) {
          bestHit = { kind: 'barrel', t, target: brl, index: bIdx };
        }
      }

      // 3. 掃描路障
      for (let barIdx = this.barricades.length - 1; barIdx >= 0; barIdx--) {
        const bar = this.barricades[barIdx];
        if (bar.dead) continue;
        const t = this.segmentHitsBox(
          b,
          bar.x,
          bar.width * 0.5,
          bar.z - bar.depth * 0.5 - 0.15,
          bar.z + bar.depth * 0.5 + 0.15
        );
        if (t !== null && (!bestHit || t < bestHit.t)) {
          bestHit = { kind: 'barricade', t, target: bar, index: barIdx };
        }
      }

      // 4. 掃描殭屍群
      for (let zIdx = zombies.length - 1; zIdx >= 0; zIdx--) {
        const zmb = zombies[zIdx];
        const hr = zmb.hitRadius || 0.55;
        const t = this.segmentHitsBox(b, zmb.x, hr, zmb.z - hr, zmb.z + hr);
        if (t !== null && (!bestHit || t < bestHit.t)) {
          bestHit = { kind: 'zombie', t, target: zmb, index: zIdx };
        }
      }

      // 5. 掃描終點 Boss
      if (this.boss && !this.boss.dead) {
        const halfW = 2.15 * (this.boss.scale || 1);
        const t = this.segmentHitsBox(b, this.boss.x, halfW, this.boss.z - 1.2, this.boss.z + 1.35);
        if (t !== null && (!bestHit || t < bestHit.t)) {
          bestHit = { kind: 'boss', t, target: this.boss, index: -1 };
        }
      }

      if (!bestHit) continue;

      if (bestHit.kind === 'gate') {
        const g = bestHit.target;
        if (g.shootable) {
          const res = g.onBulletHit(b.damage);
          if (res.flippedPositive) {
            sfx.gateFlipPositive();
            this.particles.burst(g.x, 1.6, g.z, 0x38bdf8, 16, 8);
            this.spawnFloatingText(g.x, 2.8, g.z, '轉正！', 'big');
          } else if (res.upgradedMul) {
            sfx.gateFlipPositive();
            this.particles.burst(g.x, 1.6, g.z, 0xfacc15, 16, 8);
            this.spawnFloatingText(g.x, 2.8, g.z, `×${g.value}!`, 'big');
          } else if (res.changed && now - g.lastFxAt > 65) {
            g.lastFxAt = now;
            sfx.hitGate(g.value);
            this.particles.burst(b.x, b.y, g.z, g.isGood() ? 0x38bdf8 : 0xf87171, 2, 3.5);
          }
        } else {
          this.particles.burst(b.x, b.y, g.z, 0xcbd5e1, 1, 2.5);
        }
      } else if (bestHit.kind === 'barrel') {
        const brl = bestHit.target;
        sfx.hitTarget();
        this.particles.burst(b.x, b.y, brl.z + 0.4, brl.baseColorHex || 0xd97706, 2, 4);
        if (brl.onHit(b.damage)) {
          this.onBarrelDestroyed(brl, bestHit.index);
          if (this.state !== 'playing') return;
        }
      } else if (bestHit.kind === 'barricade') {
        const bar = bestHit.target;
        sfx.hitTarget();
        this.particles.burst(b.x, b.y, bar.z + 0.3, 0x94a3b8, 2, 4);
        this.spawnThrottledDamagePopup(bar.x, 1.6, bar.z, b.damage);
        if (bar.onHit(b.damage)) {
          sfx.barrelBreak();
          this.particles.burst(bar.x, 0.9, bar.z, 0xfacc15, 16, 7);
          this.addCoins(8);
          this.spawnFloatingText(bar.x, 1.9, bar.z, '+8 🪙', 'pos');
          bar.destroy();
          this.barricades.splice(bestHit.index, 1);
        }
      } else if (bestHit.kind === 'zombie') {
        const zmb = bestHit.target;
        zmb.hp -= b.damage;
        zmb.flash = 1.0;
        zmb.z -= zmb.type === 'brute' ? 0.05 : 0.16;
        sfx.hitTarget();
        this.spawnThrottledDamagePopup(zmb.x, 1.35, zmb.z, b.damage);
        if (zmb.hp <= 0) {
          this.particles.burst(zmb.x, 0.75, zmb.z, zmb.colorHex || 0x4ade80, zmb.type === 'brute' ? 14 : 7, 5.5);
          this.addCoins(zmb.coins || 1);
          zombies.splice(bestHit.index, 1);
        }
      } else if (bestHit.kind === 'boss') {
        sfx.hitTarget();
        this.particles.burst(b.x, 1.5 + Math.random() * 1.6, this.boss.z + 0.8, 0xfacc15, 3, 5);
        this.spawnThrottledDamagePopup(b.x, 2.5, this.boss.z + 0.9, b.damage);
        if (this.boss.onHit(b.damage)) {
          sfx.explosion();
          this.particles.burst(this.boss.x, 2.4, this.boss.z, 0xfacc15, 45, 12);
          this.particles.burst(this.boss.x, 2.0, this.boss.z, 0xef4444, 35, 10);
          this.cameraShake = 0.55;
          this.boss.destroy();
          bulletArr.splice(i, 1);
          this.onVictory();
          return;
        }
      }

      bulletArr.splice(i, 1);
    }
  }

  onBarrelDestroyed(brl, index = -1) {
    if (!brl || brl._detonating) return;
    brl._detonating = true;

    const bx = brl.x;
    const bz = brl.z;
    const rewardType = brl.rewardType;
    const rewardValue = brl.rewardValue;
    const weaponId = brl.weaponId || rewardValue;
    const soldiers = brl.soldiers ?? rewardValue;
    const buffType = brl.buffType || rewardValue;
    const blastRadius = brl.blastRadius || 8.5;

    const curIdx = this.barrels.indexOf(brl);
    if (curIdx !== -1) {
      this.barrels.splice(curIdx, 1);
    }
    brl.destroy();

    this.addCoins(5);

    if (rewardType === 'tnt') {
      sfx.explosion();
      this.cameraShake = 0.48;
      this.particles.burst(bx, 1.2, bz, 0xef4444, 28, 11);
      this.particles.burst(bx, 1.4, bz, 0xfacc15, 22, 9);
      this.spawnFloatingText(bx, 2.4, bz, '💥 BOOM!', 'big');

      const rSq = blastRadius * blastRadius;
      const zombies = this.zombieManager.zombies;
      for (let zIdx = zombies.length - 1; zIdx >= 0; zIdx--) {
        const zmb = zombies[zIdx];
        const dx = zmb.x - bx;
        const dz = zmb.z - bz;
        if (dx * dx + dz * dz <= rSq) {
          zmb.hp -= 65;
          zmb.flash = 1.0;
          if (zmb.hp <= 0) {
            this.particles.burst(zmb.x, 0.75, zmb.z, zmb.colorHex || 0x4ade80, 6, 5);
            this.addCoins(zmb.coins || 1);
            zombies.splice(zIdx, 1);
          }
        }
      }

      for (const bar of [...this.barricades]) {
        if (!bar || bar.dead) continue;
        const dx = bar.x - bx;
        const dz = bar.z - bz;
        if (dx * dx + dz * dz <= rSq && bar.onHit(90)) {
          this.particles.burst(bar.x, 0.9, bar.z, 0xfacc15, 14, 7);
          this.addCoins(8);
          bar.destroy();
          const barIdx = this.barricades.indexOf(bar);
          if (barIdx !== -1) {
            this.barricades.splice(barIdx, 1);
          }
        }
      }

      for (const other of [...this.barrels]) {
        if (!other || other.dead || other._detonating) continue;
        const dx = other.x - bx;
        const dz = other.z - bz;
        if (dx * dx + dz * dz <= rSq) {
          this.onBarrelDestroyed(other);
          if (this.state !== 'playing') return;
        }
      }

      if (this.boss && !this.boss.dead) {
        const dx = this.boss.x - bx;
        const dz = this.boss.z - bz;
        if (dx * dx + dz * dz <= (blastRadius + 2.0) * (blastRadius + 2.0)) {
          if (this.boss.onHit(75)) {
            this.boss.destroy();
            this.onVictory();
            return;
          }
        }
      }
      return;
    }

    sfx.barrelBreak();
    this.cameraShake = 0.22;
    this.particles.burst(bx, 1.0, bz, 0xf59e0b, 20, 8);

    if (rewardType === 'weapon') {
      const upgraded = this.equipWeapon(weaponId, true);
      if (upgraded) {
        const w = WEAPONS[weaponId];
        this.spawnFloatingText(bx, 2.2, bz, `${w.icon} ${w.name}`, 'big');
      } else {
        this.spawnFloatingText(bx, 2.2, bz, '🔥 援軍強化！', 'pos');
      }
    } else if (rewardType === 'buff') {
      sfx.buff();
      this.activateBuff(buffType);
      const label = buffType === 'shield' ? '🛡️ 護盾' : buffType === 'frenzy' ? '⚡ 狂暴' : '🛸 無人機';
      this.spawnFloatingText(bx, 2.2, bz, label, 'big');
    } else {
      this.setSoldierCount(this.crowd.logicalCount + soldiers);
      this.spawnFloatingText(bx, 2.2, bz, `+${soldiers} 士兵`, 'pos');
    }
  }

  handleSquadCollisions() {
    if (this.state !== 'playing') return;
    const px = this.crowd.x;
    const pz = this.crowd.z;
    const squadRad = this.crowd.getFormationRadius();
    const widthExtent = this.crowd.getWidthExtent();

    // 1. 通過數字計算門（保留雙門兄妹互斥選擇；單獨移動門僅在橫向重疊時觸發）
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      if (g.consumed) continue;

      const sibling = this.gates.find((other) => other !== g && !other.consumed && Math.abs(other.z - g.z) < 0.8);

      if (sibling) {
        if (pz <= g.z + 0.45 && pz >= g.z - 1.5) {
          let chosen = g;
          let unchosen = sibling;
          if (Math.abs(px - sibling.x) < Math.abs(px - g.x)) {
            chosen = sibling;
            unchosen = g;
          }
          chosen.consumed = true;
          unchosen.consumed = true;
          unchosen.destroy();

          if (Math.abs(px - chosen.x) < chosen.width * 0.55 + squadRad * 0.35) {
            this.applyGateEffect(chosen, px, pz);
          }
          chosen.destroy();
          if (this.state !== 'playing') return;
        }
      } else {
        if (pz <= g.z + 0.45 && pz >= g.z - 1.2) {
          if (Math.abs(px - g.x) < g.width * 0.5 + squadRad * 0.35) {
            g.consumed = true;
            this.applyGateEffect(g, px, pz);
            g.destroy();
            if (this.state !== 'playing') return;
          }
        } else if (pz < g.z - 1.2) {
          g.consumed = true;
          g.destroy();
        }
      }
    }

    // 2. 未打破的木桶撞上軍團
    for (const brl of [...this.barrels]) {
      if (!brl || brl.dead || brl._detonating) continue;
      const distX = Math.abs(px - brl.x);
      const distZ = Math.abs(pz - brl.z);
      if (distZ < 1.1 + squadRad * 0.35 && distX < 1.05 + squadRad * 0.55) {
        if (brl.rewardType === 'tnt') {
          const loss = Math.max(4, Math.ceil(this.crowd.logicalCount * 0.18));
          this.onBarrelDestroyed(brl);
          if (this.state !== 'playing') return;
          this.applySquadDamage(loss, px, pz);
          if (this.state !== 'playing') return;
        } else {
          const rawLoss = Math.max(2, Math.ceil(brl.hp * 0.35));
          const loss = Math.min(rawLoss, Math.max(3, Math.ceil(this.crowd.logicalCount * 0.3)));
          this.particles.burst(brl.x, 1.0, brl.z, 0xef4444, 18, 8);
          brl.destroy();
          const idx = this.barrels.indexOf(brl);
          if (idx !== -1) {
            this.barrels.splice(idx, 1);
          }
          if (this.applySquadDamage(loss, px, pz)) {
            sfx.passBadGate();
          }
          if (this.state !== 'playing') return;
        }
      } else if (brl.z > pz + 10) {
        brl.destroy();
        const idx = this.barrels.indexOf(brl);
        if (idx !== -1) {
          this.barrels.splice(idx, 1);
        }
      }
    }

    // 3. 道路障礙物碰撞
    for (const bar of [...this.barricades]) {
      if (!bar || bar.dead) continue;
      const distZ = Math.abs(pz - bar.z);
      const distX = Math.abs(px - bar.x);
      if (distZ < 0.95 + squadRad * 0.35 && distX < bar.width * 0.5 + widthExtent * 0.45) {
        const loss = bar.getCollisionDamage();
        this.particles.burst(bar.x, 0.9, bar.z, 0xef4444, 16, 7);
        bar.destroy();
        const idx = this.barricades.indexOf(bar);
        if (idx !== -1) {
          this.barricades.splice(idx, 1);
        }
        if (this.applySquadDamage(loss, px, pz)) {
          sfx.passBadGate();
        }
        if (this.state !== 'playing') return;
      } else if (bar.z > pz + 12) {
        bar.destroy();
        const idx = this.barricades.indexOf(bar);
        if (idx !== -1) {
          this.barricades.splice(idx, 1);
        }
      }
    }

    // 4. 殭屍衝進軍團肉搏互消
    const zombies = this.zombieManager.zombies;
    for (let i = zombies.length - 1; i >= 0; i--) {
      const zmb = zombies[i];
      const dx = px - zmb.x;
      const dz = pz - zmb.z;
      const hitRad = squadRad * 0.65 + (zmb.hitRadius || 0.55);
      if (dx * dx + dz * dz < hitRad * hitRad) {
        this.particles.burst(zmb.x, 0.8, zmb.z, 0xef4444, 10, 6);
        this.particles.burst(zmb.x, 0.8, zmb.z, 0x2563eb, 6, 5);
        sfx.hitTarget();
        const dmg = zmb.clashDamage || 1;
        zombies.splice(i, 1);
        this.applySquadDamage(dmg, zmb.x, zmb.z);
        if (this.state !== 'playing') return;
      }
    }

    // 5. Boss 預警衝擊波投射物碰撞
    if (this.boss && !this.boss.dead && this.boss.hazards.length > 0) {
      const hazardHitPad = Math.min(0.65, squadRad * 0.25);
      for (let i = 0; i < this.boss.hazards.length; i++) {
        const h = this.boss.hazards[i];
        if (h.resolved || h.state !== 'active') continue;
        if (Math.abs(pz - h.z) < 0.85 + squadRad * 0.45 && Math.abs(px - h.x) < h.halfW + hazardHitPad) {
          h.resolved = true;
          const loss = Math.max(h.minDmg || 3, Math.ceil(this.crowd.logicalCount * (h.damageRatio || 0.14)));
          sfx.explosion();
          this.particles.burst(px, 1.2, h.z, 0xef4444, 18, 8);
          this.applySquadDamage(loss, px, h.z);
          if (this.state !== 'playing') return;
        }
      }
    }

    // 6. Boss 終點前線死鬥（只鎖定 Z 前線不可穿過，保留玩家左右閃避預警車道的自由！）
    if (this.boss && !this.boss.dead) {
      const clashFrontZ = this.boss.z + this.boss.frontPadding;
      if (this.crowd.getFrontZ() <= clashFrontZ + 0.15) {
        this.crowd.clampFrontZ(clashFrontZ);

        const lateralOverlap =
          Math.abs(this.crowd.x - this.boss.x) < (this.boss.clashHalfWidth || 2.2) + widthExtent * 0.55;

        if (lateralOverlap) {
          this.bossClashAccum += this._lastDt || 0.016;
          const clashInterval = 0.085;
          while (
            this.bossClashAccum >= clashInterval &&
            this.crowd.logicalCount > 0 &&
            !this.boss.dead &&
            this.state === 'playing'
          ) {
            this.bossClashAccum -= clashInterval;

            const clashDamagePerSoldier = 14;
            const neededToKill = Math.max(1, Math.ceil(this.boss.hp / clashDamagePerSoldier));
            const waveSacrifice = Math.max(1, Math.ceil(this.crowd.logicalCount * 0.065));
            const actualSacrifice = Math.min(this.crowd.logicalCount, waveSacrifice, neededToKill);
            const totalClashDmg = actualSacrifice * clashDamagePerSoldier;

            this.cameraShake = 0.28;
            this.particles.burst(this.boss.x + (Math.random() - 0.5) * 1.6, 1.3, this.boss.z + 1.1, 0xef4444, 8, 7.5);
            this.particles.burst(this.crowd.x + (Math.random() - 0.5) * 1.4, 1.0, this.crowd.z - 0.5, 0x38bdf8, 6, 6.5);
            this.spawnFloatingText(
              this.crowd.x + (Math.random() - 0.5) * 0.8,
              2.2,
              this.crowd.z,
              `-${actualSacrifice}`,
              'neg'
            );
            sfx.passBadGate();

            const bossDied = this.boss.onHit(totalClashDmg);
            if (bossDied) {
              this.setSoldierCount(Math.max(1, this.crowd.logicalCount - actualSacrifice));
              sfx.explosion();
              this.particles.burst(this.boss.x, 2.4, this.boss.z, 0xfacc15, 50, 13);
              this.particles.burst(this.boss.x, 2.0, this.boss.z, 0xef4444, 40, 11);
              this.cameraShake = 0.6;
              this.boss.destroy();
              this.onVictory();
              return;
            } else {
              this.setSoldierCount(this.crowd.logicalCount - actualSacrifice);
              if (this.state !== 'playing') return;
            }
          }
        } else {
          this.bossClashAccum = 0;
        }
      } else {
        this.bossClashAccum = 0;
      }
    }
  }

  applyGateEffect(gate, px, pz) {
    const before = this.crowd.logicalCount;
    const after = gate.applyToCount(before);
    const good = after >= before;

    if (good) {
      sfx.passGoodGate();
      this.particles.burst(px, 1.2, gate.z, 0x38bdf8, 18, 7);
    } else {
      sfx.passBadGate();
      this.cameraShake = 0.25;
      this.particles.burst(px, 1.2, gate.z, 0xef4444, 18, 7);
    }

    this.spawnFloatingText(
      px,
      2.3,
      pz,
      gate.getPopupText(),
      gate.op === 'mul' ? 'big' : good ? 'pos' : 'neg'
    );
    this.setSoldierCount(after);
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

    this.dirLight.position.set(this.sunOffset.x, this.sunOffset.y, this.crowd.z + this.sunOffset.z);
    this.dirLight.target.position.set(0, 0, this.crowd.z - 16);
    if (this.rimLight) {
      this.rimLight.position.set(
        -this.sunOffset.x * 0.85,
        Math.max(10, this.sunOffset.y * 0.55),
        this.crowd.z - this.sunOffset.z * 0.9
      );
      this.rimLight.target.position.set(0, 1.5, this.crowd.z - 8);
    }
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

    let progress = 100;
    if (this.state !== 'victory' && this.boss && !this.boss.dead) {
      const targetFrontZ = this.boss.z + this.boss.frontPadding;
      const totalSpan = Math.max(1, this.stageStartFrontZ - targetFrontZ);
      const traveled = Math.max(0, this.stageStartFrontZ - this.crowd.getFrontZ());
      progress = THREE.MathUtils.clamp((traveled / totalSpan) * 100, 0, 100);
    }
    this.dom.stageProgress.style.width = `${progress.toFixed(1)}%`;

    if (this.boss && !this.boss.dead && this.boss.engaged && this.state === 'playing') {
      this.dom.bossHud.classList.remove('hidden');
      this.dom.bossTitle.textContent = `☠️ ${this.boss.name}${this.boss.enraged ? '（狂暴）' : ''}`;
      const pct = (this.boss.hp / this.boss.maxHp) * 100;
      this.dom.bossFill.style.width = `${pct.toFixed(1)}%`;
      this.dom.bossHpText.textContent = `${Math.ceil(this.boss.hp)} / ${this.boss.maxHp}`;
    } else {
      this.dom.bossHud.classList.add('hidden');
    }

    this.updateBuffHud();
  }

  animate() {
    requestAnimationFrame(this.animate);

    const dt = Math.min(0.05, this.clock.getDelta());
    this._lastDt = dt;

    // FPS 計算
    this.fpsFrames++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.5) {
      const fps = Math.round(this.fpsFrames / this.fpsTimer);
      this.dom.fpsText.textContent = `${fps}`;
      this.fpsFrames = 0;
      this.fpsTimer = 0;
    }

    if (this.state === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    this.elapsed += dt;

    // 海浪滾動動畫
    if (this.waterTex) {
      this.waterTex.offset.y -= dt * (this.waterScrollSpeed || 0.18);
      this.waterTex.offset.x = Math.sin(this.elapsed * 0.4) * 0.08;
    }

    if (this.state === 'playing') {
      // 更新限時增益（僅在 playing 狀態倒數，暫停時凍結）
      this.buffs.shield = Math.max(0, this.buffs.shield - dt);
      this.buffs.frenzy = Math.max(0, this.buffs.frenzy - dt);
      this.buffs.drone = Math.max(0, this.buffs.drone - dt);
      this.buffs.overdrive = Math.max(0, this.buffs.overdrive - dt);

      this.crowd.setBuffVisuals({
        shieldActive: this.buffs.shield > 0,
        frenzyActive: this.buffs.frenzy > 0 || this.buffs.overdrive > 0,
      });

      if (this.buffs.drone <= 0 && this.drones.length > 0) {
        this.drones.forEach((d) => d.destroy());
        this.drones = [];
      }

      // 鍵盤左右移動支援
      const keyDir = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
      if (keyDir !== 0) {
        this.crowd.targetX = THREE.MathUtils.clamp(
          this.crowd.targetX + keyDir * 9.5 * dt,
          -BRIDGE_HALF_WIDTH,
          BRIDGE_HALF_WIDTH
        );
      }

      this.crowd.z -= this.runSpeed * dt;

      this.gates.forEach((g) => g.update(dt));
      this.barrels.forEach((b) => b.update(dt, this.elapsed, this.crowd.z));
      this.barricades.forEach((bar) => bar.update(dt, this.elapsed));
      this.zombieManager.update(dt, this.elapsed, this.crowd.z, this.crowd.x);

      if (this.boss && !this.boss.dead) {
        if (!this.bossWarningShown && this.crowd.getFrontZ() < this.boss.z + 76) {
          this.bossWarningShown = true;
          this.showBossWarning(`⚠️ 警告：${this.boss.name} 接近中！`);
          sfx.bossWarning();
        }

        const minionHp = Math.max(6, Math.round(6 + this.stageNum * 4));
        this.boss.update(dt, this.elapsed, this.crowd.getFrontZ(), this.crowd.x, {
          onTelegraph: () => {
            sfx.bossWarning();
          },
          onAttackFire: () => {
            sfx.bossAttack();
          },
          onSummon: (bx, bz, cnt) => {
            this.zombieManager.spawnMinions(bx, bz, cnt, minionHp, {
              runnerRatio: 0.45,
              bruteRatio: this.stageNum >= 2 ? 0.15 : 0,
            });
            this.showBanner(`💀 ${this.boss.name} 召喚增援！`);
          },
        });

        if (this.boss._justEngaged) {
          this.boss._justEngaged = false;
          this.showBanner(`☠️ Boss 戰：${this.boss.name}！`);
          sfx.bossWarning();
        }
        if (this.boss._justEnraged) {
          this.boss._justEnraged = false;
          this.cameraShake = 0.42;
          this.showBanner(`🔥 ${this.boss.name} 進入狂暴階段！`);
          sfx.bossWarning();
        }

        this.crowd.clampFrontZ(this.boss.z + this.boss.frontPadding);
      }

      this.crowd.update(dt, this.elapsed, BRIDGE_HALF_WIDTH);
      this.handleShooting(dt);

      if (this.drones.length > 0) {
        const droneTargets = {
          zombies: this.zombieManager.zombies,
          barricades: this.barricades,
          barrels: this.barrels,
          boss: this.boss,
        };
        for (let i = 0; i < this.drones.length; i++) {
          this.drones[i].update(dt, this.elapsed, this.crowd.x, this.crowd.z, droneTargets, this.bullets);
        }
      }

      this.bullets.update(dt);
      this.handleBulletCollisions();
      if (this.state === 'playing') {
        this.handleSquadCollisions();
      }
      this.particles.update(dt);
      this.muzzleFlashes.update(dt);
      this.updateCamera(dt);
      if (this.state === 'playing') {
        this.updateHud();
      }
    } else {
      this.crowd.update(dt, this.elapsed * 0.45, BRIDGE_HALF_WIDTH);
      this.particles.update(dt);
      this.muzzleFlashes.update(dt);
      this.updateCamera(dt);
    }

    this.renderer.render(this.scene, this.camera);
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window.addEventListener('DOMContentLoaded', () => {
    window.__game = new BridgeRunnerGame();
  });
}
