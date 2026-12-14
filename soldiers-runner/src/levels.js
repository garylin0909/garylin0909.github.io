export const WEAPONS = {
  rifle: {
    id: 'rifle',
    name: '制式步槍',
    icon: '🔫',
    fireInterval: 0.17,
    damage: 1.0,
    pellets: 1,
    spread: 0.03,
    bulletSpeed: 54,
    color: 0xfacc15,
    scale: [0.16, 0.16, 0.65],
    tier: 1,
  },
  shotgun: {
    id: 'shotgun',
    name: '重裝散彈槍',
    icon: '💥',
    fireInterval: 0.28,
    damage: 2.35,
    pellets: 3,
    spread: 0.16,
    bulletSpeed: 48,
    color: 0xf97316,
    scale: [0.22, 0.22, 0.55],
    tier: 2,
  },
  gatling: {
    id: 'gatling',
    name: '狂暴格林機槍',
    icon: '⚡',
    fireInterval: 0.075,
    damage: 0.85,
    pellets: 1,
    spread: 0.065,
    bulletSpeed: 64,
    color: 0x38bdf8,
    scale: [0.15, 0.15, 0.82],
    tier: 3,
  },
  plasma: {
    id: 'plasma',
    name: '超載電漿重砲',
    icon: '🚀',
    fireInterval: 0.11,
    damage: 1.85,
    pellets: 2,
    spread: 0.08,
    bulletSpeed: 68,
    color: 0xe879f9,
    scale: [0.28, 0.28, 0.9],
    tier: 4,
  },
};

// 產生關卡配置：結合精心設計的前三關與無限動態關卡
export function buildStageData(stageNum) {
  if (stageNum === 1) {
    return {
      stage: 1,
      stageNum: 1,
      title: '第 1 關：海灣跨海大橋',
      subtitle: 'Daylight Coastal Bridge',
      initialSoldiers: 5,
      length: 285,
      runSpeed: 10.0,
      bossHp: 4200,
      theme: {
        id: 'coastal',
        shortName: '海灣跨海大橋',
        badgeIcon: '🌊',
        skyColor: 0x38bdf8,
        fogColor: 0x7dd3fc,
        fogNear: 68,
        fogFar: 155,
        waterColor: 0x0284c7,
        roadColor: 0x334155,
        railColor: 0xe2e8f0,
        railEmissive: 0x000000,
        accentColor: 0x0ea5e9,
        sunColor: 0xfffbeb,
        hemiSky: 0xffffff,
        hemiGround: 0x0284c7,
        pillarColor: 0x94a3b8,
        roadBase: '#334155',
        roadShoulder: '#64748b',
        roadEdge: '#f8fafc',
        roadCenter: '#facc15',
        roadRoughness: 0.8,
        roadStyle: 'coastal',
        waterBase: '#0284c7',
        waterWaveA: 'rgba(125, 211, 252, 0.34)',
        waterWaveB: 'rgba(56, 189, 248, 0.25)',
        waterScrollSpeed: 0.18,
        hemiIntensity: 0.95,
        sunIntensity: 1.25,
        sunOffset: [16, 32, 18],
        rimColor: 0xbae6fd,
        rimIntensity: 0.2,
        capEmissive: 0x000000,
        capEmissiveIntensity: 0,
      },
      gates: [
        // 第一組：經典抉擇 — 右側紅門射擊即可翻正且收益更高
        { z: -38, lane: 'left', op: 'add', value: 5, shootable: true, step: 1, chargeThreshold: 8, maxValue: 22 },
        { z: -38, lane: 'right', op: 'add', value: -6, shootable: true, step: 2, chargeThreshold: 7, maxValue: 26 },

        // 第二組：固定倍數 vs 可射擊紅門
        { z: -100, lane: 'left', op: 'mul', value: 2, shootable: false, step: 0 },
        { z: -100, lane: 'right', op: 'add', value: -10, shootable: true, step: 2, chargeThreshold: 14, maxValue: 38 },

        // 第三組：高成長負數門 vs 保守正數門
        { z: -168, lane: 'left', op: 'add', value: -16, shootable: true, step: 3, chargeThreshold: 22, maxValue: 48 },
        { z: -168, lane: 'right', op: 'add', value: 12, shootable: true, step: 1, chargeThreshold: 22, maxValue: 42 },

        // 終點前衝刺倍數門（第 1 關無移動門與射擊倍率門，且於 Boss 接戰前結算）
        { z: -222, lane: 'left', op: 'div', value: 2, shootable: false, step: 0 },
        { z: -222, lane: 'right', op: 'mul', value: 2, shootable: false, step: 0 },
      ],
      barrels: [
        { z: -68, x: -2.2, hp: 20, rewardType: 'weapon', rewardValue: 'shotgun', weaponId: 'shotgun', speed: 2.1, moveX: 0 },
        { z: -72, x: 2.3, hp: 18, rewardType: 'soldiers', rewardValue: 10, soldiers: 10, speed: 2.1, moveX: 0 },

        { z: -116, x: 2.1, hp: 20, rewardType: 'buff', rewardValue: 'shield', buffType: 'shield', speed: 2.0, moveX: 0 },
        { z: -136, x: 2.1, hp: 55, rewardType: 'weapon', rewardValue: 'gatling', weaponId: 'gatling', speed: 2.4, moveX: 0 },
        { z: -140, x: -2.3, hp: 34, rewardType: 'soldiers', rewardValue: 18, soldiers: 18, speed: 2.4, moveX: 0 },
        { z: -148, x: -2.0, hp: 14, rewardType: 'tnt', rewardValue: 1, radius: 8.5, speed: 1.8, moveX: 0 },

        { z: -182, x: -2.1, hp: 26, rewardType: 'buff', rewardValue: 'drone', buffType: 'drone', speed: 2.1, moveX: 0 },
        { z: -204, x: 0.0, hp: 115, rewardType: 'weapon', rewardValue: 'plasma', weaponId: 'plasma', speed: 2.5, moveX: 0 },
        { z: -210, x: 2.1, hp: 30, rewardType: 'buff', rewardValue: 'frenzy', buffType: 'frenzy', speed: 2.1, moveX: 0 },
      ],
      barricades: [
        { z: -124, x: -2.1, width: 2.6, hp: 26, kind: 'concrete' },
        { z: -190, x: 2.1, width: 2.6, hp: 32, kind: 'concrete' },
      ],
      zombieWaves: [
        { z: -84, triggerZ: -26, spawnZ: -84, count: 10, hp: 4, speed: 2.8, spreadX: 3.6, centerX: 0, eliteMix: { runnerRatio: 0, bruteRatio: 0 } },
        { z: -152, triggerZ: -94, spawnZ: -152, count: 18, hp: 6, speed: 3.0, spreadX: 4.1, centerX: 0, eliteMix: { runnerRatio: 0.15, bruteRatio: 0 } },
        { z: -214, triggerZ: -158, spawnZ: -214, count: 24, hp: 8, speed: 3.1, spreadX: 4.3, centerX: 0, eliteMix: { runnerRatio: 0.2, bruteRatio: 0.05 } },
      ],
      boss: {
        name: '裝甲暴君',
        subtitle: 'Armored Tyrant',
        hp: 4200,
        color: 0x991b1b,
        accentColor: 0xfef08a,
        enrageColor: 0xdc2626,
        scale: 1.0,
        attackInterval: 3.5,
        summonCount: 3,
        enrageThreshold: 0.5,
        pattern: 'shockwave',
      },
    };
  }

  if (stageNum === 2) {
    return {
      stage: 2,
      stageNum: 2,
      title: '第 2 關：夕陽工業高架橋',
      subtitle: 'Sunset Industrial Viaduct',
      initialSoldiers: 6,
      length: 335,
      runSpeed: 11.4,
      bossHp: 7800,
      theme: {
        id: 'industrial',
        shortName: '夕陽工業高架橋',
        badgeIcon: '🌅',
        skyColor: 0xf97316,
        fogColor: 0xfb923c,
        fogNear: 62,
        fogFar: 148,
        waterColor: 0x9a3412,
        roadColor: 0x3f3f46,
        railColor: 0xfdba74,
        railEmissive: 0x431407,
        accentColor: 0xf59e0b,
        sunColor: 0xfed7aa,
        hemiSky: 0xffedd5,
        hemiGround: 0x7c2d12,
        pillarColor: 0x57534e,
        roadBase: '#2d3138',
        roadShoulder: '#78350f',
        roadEdge: '#f59e0b',
        roadCenter: '#fb923c',
        roadRoughness: 0.62,
        roadStyle: 'industrial',
        waterBase: '#7c2d12',
        waterWaveA: 'rgba(251, 146, 60, 0.36)',
        waterWaveB: 'rgba(253, 224, 71, 0.22)',
        waterScrollSpeed: 0.24,
        hemiIntensity: 0.92,
        sunIntensity: 1.35,
        sunOffset: [-22, 18, 14],
        rimColor: 0xf97316,
        rimIntensity: 0.45,
        capEmissive: 0x7c2d12,
        capEmissiveIntensity: 0.3,
      },
      gates: [
        { z: -36, lane: 'left', op: 'add', value: -12, shootable: true, step: 2, chargeThreshold: 9, maxValue: 26 },
        { z: -36, lane: 'right', op: 'add', value: 6, shootable: true, step: 1, chargeThreshold: 10, maxValue: 24 },

        { z: -94, lane: 'left', op: 'add', value: -20, shootable: true, step: 3, chargeThreshold: 18, maxValue: 42 },
        { z: -94, lane: 'right', op: 'mul', value: 2, shootable: false, step: 0 },

        // 第一座左右擺盪移動閘門
        { z: -132, lane: 'center', x: 0, width: 3.4, op: 'add', value: 20, shootable: true, step: 2, chargeThreshold: 24, maxValue: 52, moveSpeed: 1.8, moveRange: 2.3, movePhase: 0 },

        // 可射擊倍率門 vs 固定 ÷3 懲罰門
        { z: -170, lane: 'left', op: 'mul', value: 1, shootable: true, step: 1, chargeThreshold: 85, maxValue: 3 },
        { z: -170, lane: 'right', op: 'div', value: 3, shootable: false, step: 0 },

        // 第二座反相擺盪移動門
        { z: -226, lane: 'center', x: 0, width: 3.2, op: 'add', value: -10, shootable: true, step: 3, chargeThreshold: 30, maxValue: 60, moveSpeed: 2.1, moveRange: 2.3, movePhase: Math.PI },

        { z: -270, lane: 'left', op: 'mul', value: 2, shootable: false, step: 0 },
        { z: -270, lane: 'right', op: 'div', value: 2, shootable: false, step: 0 },
      ],
      barrels: [
        { z: -64, x: 2.1, hp: 16, rewardType: 'weapon', rewardValue: 'shotgun', weaponId: 'shotgun', speed: 2.8, moveX: 0.55, moveSpeed: 1.7 },
        { z: -68, x: -2.2, hp: 28, rewardType: 'soldiers', rewardValue: 16, soldiers: 16, speed: 2.8 },

        { z: -108, x: 2.0, hp: 34, rewardType: 'buff', rewardValue: 'frenzy', buffType: 'frenzy', speed: 2.6 },
        { z: -136, x: -1.8, hp: 58, rewardType: 'weapon', rewardValue: 'gatling', weaponId: 'gatling', speed: 3.0, moveX: 1.0, moveSpeed: 1.9 },
        { z: -152, x: 1.9, hp: 18, rewardType: 'tnt', rewardValue: 1, radius: 9.5, speed: 2.2 },

        { z: -196, x: 1.9, hp: 128, rewardType: 'weapon', rewardValue: 'plasma', weaponId: 'plasma', speed: 3.1, moveX: 1.15, moveSpeed: 2.0 },
        { z: -200, x: -2.1, hp: 105, rewardType: 'soldiers', rewardValue: 36, soldiers: 36, speed: 3.1 },
        { z: -238, x: -2.0, hp: 44, rewardType: 'buff', rewardValue: 'shield', buffType: 'shield', speed: 2.6 },
        { z: -244, x: 1.8, hp: 20, rewardType: 'tnt', rewardValue: 1, radius: 9.5, speed: 2.4 },
      ],
      barricades: [
        { z: -114, x: -2.1, width: 2.7, hp: 48, kind: 'concrete' },
        { z: -158, x: 2.1, width: 2.6, hp: 52, kind: 'spikes' },
        { z: -180, x: -2.1, width: 2.7, hp: 56, kind: 'concrete' },
        { z: -246, x: 2.0, width: 2.8, hp: 62, kind: 'spikes' },
      ],
      zombieWaves: [
        { z: -80, triggerZ: -24, spawnZ: -80, count: 16, hp: 6, speed: 3.6, spreadX: 4.0, centerX: 0, eliteMix: { runnerRatio: 0.25, bruteRatio: 0.06 } },
        { z: -146, triggerZ: -88, spawnZ: -146, count: 24, hp: 9, speed: 3.8, spreadX: 4.2, centerX: 0, eliteMix: { runnerRatio: 0.30, bruteRatio: 0.12 } },
        // 雙翼夾擊屍潮
        { z: -192, triggerZ: -138, spawnZ: -192, count: 14, hp: 9, speed: 4.0, spreadX: 1.7, centerX: -2.2, eliteMix: { runnerRatio: 0.35, bruteRatio: 0.10 } },
        { z: -194, triggerZ: -138, spawnZ: -194, count: 14, hp: 9, speed: 4.0, spreadX: 1.7, centerX: 2.2, eliteMix: { runnerRatio: 0.35, bruteRatio: 0.10 } },
        { z: -252, triggerZ: -196, spawnZ: -252, count: 38, hp: 12, speed: 4.1, spreadX: 4.4, centerX: 0, eliteMix: { runnerRatio: 0.32, bruteRatio: 0.16 } },
      ],
      boss: {
        name: '爆破重錘領主',
        subtitle: 'Siege Crusher',
        hp: 7800,
        color: 0xb45309,
        accentColor: 0xf97316,
        enrageColor: 0xea580c,
        scale: 1.15,
        attackInterval: 3.0,
        summonCount: 6,
        enrageThreshold: 0.5,
        pattern: 'slam_summon',
      },
    };
  }

  // 第 3 關起：暗夜霓虹要塞動態關卡（含第 4 關起變體輪替與指數匹配平衡）
  const sIdx = Math.max(0, stageNum - 3);
  const variant = stageNum % 3;
  const variantTag = variant === 1 ? '極速突圍' : variant === 2 ? '重裝圍城' : '電漿超載';

  const enemyScale = Math.pow(1.26, sIdx);
  const barrelHpScale = Math.pow(1.16, sIdx);
  const gateScale = Math.pow(1.22, sIdx);

  const length = 375 + Math.min(45, sIdx * 10);
  const runSpeed = Number((12.4 + Math.min(2.0, sIdx * 0.35) + (stageNum >= 4 && variant === 1 ? 0.45 : 0)).toFixed(2));
  const initialSoldiers = 7 + Math.min(8, sIdx);

  const gates = [];
  const p0 = stageNum % 2 === 0;
  gates.push(
    { z: -36, lane: 'left', op: 'add', value: p0 ? Math.round(9 * gateScale) : -Math.round(16 * gateScale), shootable: true, step: p0 ? Math.max(1, Math.round(2 * gateScale)) : Math.max(2, Math.round(3 * gateScale)), chargeThreshold: Math.round(10 * gateScale), maxValue: Math.round(28 * gateScale) },
    { z: -36, lane: 'right', op: 'add', value: p0 ? -Math.round(16 * gateScale) : Math.round(9 * gateScale), shootable: true, step: p0 ? Math.max(2, Math.round(3 * gateScale)) : Math.max(1, Math.round(2 * gateScale)), chargeThreshold: Math.round(10 * gateScale), maxValue: Math.round(28 * gateScale) }
  );

  const p1 = (stageNum + 1) % 2 === 0;
  gates.push(
    { z: -96, lane: 'left', op: p1 ? 'mul' : 'add', value: p1 ? 2 : -Math.round(24 * gateScale), shootable: !p1, step: p1 ? 0 : Math.max(3, Math.round(4 * gateScale)), chargeThreshold: p1 ? undefined : Math.round(20 * gateScale), maxValue: p1 ? undefined : Math.round(45 * gateScale) },
    { z: -96, lane: 'right', op: p1 ? 'add' : 'mul', value: p1 ? -Math.round(24 * gateScale) : 2, shootable: p1, step: p1 ? Math.max(3, Math.round(4 * gateScale)) : 0, chargeThreshold: p1 ? Math.round(20 * gateScale) : undefined, maxValue: p1 ? Math.round(45 * gateScale) : undefined }
  );

  // 高速移動計算門
  gates.push({
    z: -124,
    lane: 'center',
    x: 0,
    width: 3.25,
    op: 'add',
    value: Math.round(26 * gateScale),
    shootable: true,
    step: Math.max(2, Math.round(2 * gateScale)),
    chargeThreshold: Math.round(26 * gateScale),
    maxValue: Math.round(56 * gateScale),
    moveSpeed: 2.3 + Math.min(0.5, sIdx * 0.1),
    moveRange: 2.3,
    movePhase: (stageNum % 2) * Math.PI * 0.5,
  });

  // 高上限可射擊倍率門 vs 固定除法門
  const p2 = (stageNum + 2) % 2 === 0;
  const mulCharge1 = Math.round(101 * Math.pow(1.16, sIdx));
  gates.push(
    {
      z: -160,
      lane: 'left',
      op: p2 ? 'mul' : 'div',
      value: p2 ? 1 : 2,
      shootable: p2,
      step: p2 ? 1 : 0,
      chargeThreshold: p2 ? mulCharge1 : undefined,
      maxValue: 3,
    },
    {
      z: -160,
      lane: 'right',
      op: p2 ? 'div' : 'mul',
      value: p2 ? 2 : 1,
      shootable: !p2,
      step: !p2 ? 1 : 0,
      chargeThreshold: !p2 ? mulCharge1 : undefined,
      maxValue: 3,
    }
  );

  // 第 4 關起追加高速反相移動門（與路障 #3 z=-196 及電漿桶 z=-192 保持清晰間距）
  if (stageNum >= 4) {
    gates.push({
      z: -212,
      lane: 'center',
      x: 0,
      width: 3.15,
      op: 'add',
      value: -Math.round(12 * gateScale),
      shootable: true,
      step: Math.max(3, Math.round(3 * gateScale)),
      chargeThreshold: Math.round(32 * gateScale),
      maxValue: Math.round(62 * gateScale),
      moveSpeed: 2.6 + Math.min(0.4, sIdx * 0.08),
      moveRange: 2.4,
      movePhase: Math.PI,
    });
  }

  const p3 = (stageNum + 3) % 2 === 0;
  gates.push(
    { z: -224, lane: 'left', op: 'add', value: p3 ? Math.round(22 * gateScale) : -Math.round(30 * gateScale), shootable: true, step: p3 ? Math.max(2, Math.round(2 * gateScale)) : Math.max(3, Math.round(5 * gateScale)), chargeThreshold: Math.round(38 * gateScale), maxValue: Math.round(68 * gateScale) },
    { z: -224, lane: 'right', op: 'add', value: p3 ? -Math.round(30 * gateScale) : Math.round(22 * gateScale), shootable: true, step: p3 ? Math.max(3, Math.round(5 * gateScale)) : Math.max(2, Math.round(2 * gateScale)), chargeThreshold: Math.round(38 * gateScale), maxValue: Math.round(68 * gateScale) }
  );

  // 第二座可射擊倍率門 vs ÷3 懲罰門
  const p4 = (stageNum + 4) % 2 === 0;
  const mulCharge2 = Math.round(140 * Math.pow(1.16, sIdx));
  gates.push(
    {
      z: -296,
      lane: 'left',
      op: p4 ? 'mul' : 'div',
      value: p4 ? 1 : 3,
      shootable: p4,
      step: p4 ? 1 : 0,
      chargeThreshold: p4 ? mulCharge2 : undefined,
      maxValue: 3,
    },
    {
      z: -296,
      lane: 'right',
      op: p4 ? 'div' : 'mul',
      value: p4 ? 3 : 1,
      shootable: !p4,
      step: !p4 ? 1 : 0,
      chargeThreshold: !p4 ? mulCharge2 : undefined,
      maxValue: 3,
    }
  );

  const barrels = [
    { z: -64, x: -1.9, hp: Math.round(36 * barrelHpScale), rewardType: 'weapon', rewardValue: 'shotgun', weaponId: 'shotgun', speed: 3.1, moveX: 1.5, moveSpeed: 2.1 },
    { z: -72, x: 2.1, hp: Math.round(28 * barrelHpScale), rewardType: 'buff', rewardValue: 'drone', buffType: 'drone', speed: 2.8 },
    { z: -128, x: 1.9, hp: Math.round(105 * barrelHpScale), rewardType: 'weapon', rewardValue: 'gatling', weaponId: 'gatling', speed: 3.4, moveX: 1.6, moveSpeed: 2.3 },
    { z: -140, x: -2.0, hp: Math.round(20 * barrelHpScale), rewardType: 'tnt', rewardValue: 1, radius: 10.0, speed: 2.4 },
    { z: -178, x: 2.1, hp: Math.round(48 * barrelHpScale), rewardType: 'buff', rewardValue: 'frenzy', buffType: 'frenzy', speed: 3.0 },
    { z: -192, x: -1.8, hp: Math.round(215 * barrelHpScale), rewardType: 'weapon', rewardValue: 'plasma', weaponId: 'plasma', speed: 3.5, moveX: 1.7, moveSpeed: 2.4 },
    { z: -236, x: -1.9, hp: Math.round(58 * barrelHpScale), rewardType: 'buff', rewardValue: 'shield', buffType: 'shield', speed: 3.0 },
    { z: -250, x: 2.0, hp: Math.round(170 * barrelHpScale), rewardType: 'soldiers', rewardValue: Math.round(55 * gateScale), soldiers: Math.round(55 * gateScale), speed: 3.5 },
    { z: -260, x: -2.1, hp: Math.round(24 * barrelHpScale), rewardType: 'tnt', rewardValue: 1, radius: 10.0, speed: 2.6 },
  ];

  // 蛇形交錯路障陣列
  const barricades = [
    { z: -108, x: -2.1, width: 2.7, hp: Math.round(55 * barrelHpScale), kind: 'concrete' },
    { z: -172, x: 2.1, width: 2.7, hp: Math.round(64 * barrelHpScale), kind: 'spikes' },
    { z: -196, x: -2.0, width: 2.7, hp: Math.round(68 * barrelHpScale), kind: 'concrete' },
    { z: -242, x: 2.1, width: 2.8, hp: Math.round(75 * barrelHpScale), kind: 'spikes' },
    { z: -264, x: -2.0, width: 2.8, hp: Math.round(82 * barrelHpScale), kind: 'spikes' },
  ];

  const zombieWaves = [
    { z: -82, triggerZ: -20, spawnZ: -82, count: 20, hp: Math.round(8 * enemyScale), speed: 4.1, spreadX: 4.2, centerX: 0, eliteMix: { runnerRatio: 0.30, bruteRatio: 0.12 } },
    // 重裝巨獸方陣
    { z: -144, triggerZ: -84, spawnZ: -144, count: 20, hp: Math.round(11 * enemyScale), speed: 4.2, spreadX: 4.0, centerX: 0, eliteMix: { runnerRatio: 0.15, bruteRatio: stageNum >= 4 && variant === 2 ? 0.38 : 0.30 } },
    // 疾行喪屍狂潮
    { z: -205, triggerZ: -146, spawnZ: -205, count: 34, hp: Math.round(10 * enemyScale), speed: 4.6, spreadX: 4.4, centerX: 0, eliteMix: { runnerRatio: stageNum >= 4 && variant === 1 ? 0.68 : 0.60, bruteRatio: 0.08 } },
    // 雙翼鉗形圍攻
    { z: -238, triggerZ: -182, spawnZ: -238, count: 14, hp: Math.round(13 * enemyScale), speed: 4.4, spreadX: 1.7, centerX: -2.2, eliteMix: { runnerRatio: 0.40, bruteRatio: 0.18 } },
    { z: -240, triggerZ: -182, spawnZ: -240, count: 14, hp: Math.round(13 * enemyScale), speed: 4.4, spreadX: 1.7, centerX: 2.2, eliteMix: { runnerRatio: 0.40, bruteRatio: 0.18 } },
    // 終點禁衛軍團
    { z: -274, triggerZ: -216, spawnZ: -274, count: 44, hp: Math.round(15 * enemyScale), speed: 4.7, spreadX: 4.5, centerX: 0, eliteMix: { runnerRatio: 0.35, bruteRatio: 0.25 } },
  ];

  const bossHp = Math.round(14000 * Math.pow(1.26, sIdx));
  return {
    stage: stageNum,
    stageNum,
    title: stageNum === 3 ? '第 3 關：暗夜霓虹要塞' : `第 ${stageNum} 關：暗夜霓虹要塞（${variantTag}）`,
    subtitle: 'Midnight Neon Fortress',
    initialSoldiers,
    length,
    runSpeed,
    bossHp,
    theme: {
      id: 'neon',
      shortName: stageNum === 3 ? '暗夜霓虹要塞' : `暗夜霓虹要塞·${variantTag}`,
      badgeIcon: '🌃',
      skyColor: 0x0f172a,
      fogColor: 0x312e81,
      fogNear: 56,
      fogFar: 142,
      waterColor: 0x1e1b4b,
      roadColor: 0x1e293b,
      railColor: 0xa855f7,
      railEmissive: 0xd946ef,
      accentColor: 0xe879f9,
      sunColor: 0xe0e7ff,
      hemiSky: 0x818cf8,
      hemiGround: 0x1e1b4b,
      pillarColor: 0x1e1b4b,
      roadBase: '#0f172a',
      roadShoulder: '#312e81',
      roadEdge: '#22d3ee',
      roadCenter: '#e879f9',
      roadRoughness: 0.42,
      roadStyle: 'neon',
      waterBase: '#090d24',
      waterWaveA: 'rgba(232, 121, 249, 0.35)',
      waterWaveB: 'rgba(56, 189, 248, 0.28)',
      waterScrollSpeed: 0.32,
      hemiIntensity: 0.85,
      sunIntensity: 1.05,
      sunOffset: [12, 26, 20],
      rimColor: 0xe879f9,
      rimIntensity: 0.85,
      capEmissive: 0xd946ef,
      capEmissiveIntensity: 0.65,
    },
    gates,
    barrels,
    barricades,
    zombieWaves,
    boss: {
      name: '深淵電漿魔神',
      subtitle: 'Abyssal Overlord',
      hp: bossHp,
      color: 0x6b21a8,
      accentColor: 0xe879f9,
      enrageColor: 0xa21caf,
      scale: 1.28,
      attackInterval: stageNum >= 4 && variant === 1 ? 2.35 : 2.5,
      summonCount: stageNum >= 4 && variant === 2 ? 9 : 8,
      enrageThreshold: stageNum >= 4 && variant === 0 ? 0.55 : 0.5,
      pattern: 'barrage_enrage',
    },
  };
}
