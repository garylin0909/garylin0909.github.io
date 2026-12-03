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
  },
  shotgun: {
    id: 'shotgun',
    name: '重裝散彈槍',
    icon: '💥',
    fireInterval: 0.28,
    damage: 0.95,
    pellets: 3,
    spread: 0.16,
    bulletSpeed: 48,
    color: 0xf97316,
    scale: [0.22, 0.22, 0.55],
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
  },
};

// 產生關卡配置：結合精心設計的前三關與無限動態關卡
export function buildStageData(stageNum) {
  if (stageNum === 1) {
    return {
      stage: 1,
      initialSoldiers: 4,
      length: 290,
      bossHp: 1150,
      gates: [
        // 第一組：經典假廣告抉擇 — 右側紅門射幾發就會翻正且更高！
        { z: -38, lane: 'left', op: 'add', value: 5, shootable: true, step: 1 },
        { z: -38, lane: 'right', op: 'add', value: -6, shootable: true, step: 2 },

        // 第二組：固定倍數 vs 可射擊門
        { z: -102, lane: 'left', op: 'mul', value: 2, shootable: false, step: 0 },
        { z: -102, lane: 'right', op: 'add', value: -10, shootable: true, step: 2 },

        // 第三組：高成長負數門 vs 保守正數門
        { z: -172, lane: 'left', op: 'add', value: -18, shootable: true, step: 3 },
        { z: -172, lane: 'right', op: 'add', value: 12, shootable: true, step: 1 },

        // 終點前衝刺倍數門
        { z: -236, lane: 'left', op: 'div', value: 2, shootable: false, step: 0 },
        { z: -236, lane: 'right', op: 'mul', value: 2, shootable: false, step: 0 },
      ],
      barrels: [
        { z: -68, x: -2.2, hp: 22, rewardType: 'weapon', rewardValue: 'shotgun', speed: 2.2 },
        { z: -72, x: 2.3, hp: 18, rewardType: 'soldiers', rewardValue: 10, speed: 2.2 },

        { z: -138, x: 2.1, hp: 58, rewardType: 'weapon', rewardValue: 'gatling', speed: 2.6 },
        { z: -142, x: -2.3, hp: 36, rewardType: 'soldiers', rewardValue: 16, speed: 2.6 },

        { z: -206, x: 0.0, hp: 95, rewardType: 'weapon', rewardValue: 'plasma', speed: 2.8 },
      ],
      zombieWaves: [
        { z: -86, count: 10, hp: 4, spreadX: 3.6, centerX: 0 },
        { z: -154, count: 18, hp: 6, spreadX: 4.2, centerX: 0 },
        { z: -218, count: 26, hp: 8, spreadX: 4.4, centerX: 0 },
      ],
    };
  }

  if (stageNum === 2) {
    return {
      stage: 2,
      initialSoldiers: 5,
      length: 330,
      bossHp: 2800,
      gates: [
        { z: -38, lane: 'left', op: 'add', value: -12, shootable: true, step: 2 },
        { z: -38, lane: 'right', op: 'add', value: 6, shootable: true, step: 1 },

        { z: -98, lane: 'left', op: 'add', value: -20, shootable: true, step: 3 },
        { z: -98, lane: 'right', op: 'mul', value: 2, shootable: false, step: 0 },

        { z: -162, lane: 'left', op: 'mul', value: 3, shootable: false, step: 0 },
        { z: -162, lane: 'right', op: 'div', value: 2, shootable: false, step: 0 },

        { z: -222, lane: 'left', op: 'add', value: 15, shootable: true, step: 2 },
        { z: -222, lane: 'right', op: 'add', value: -28, shootable: true, step: 4 },

        { z: -278, lane: 'left', op: 'mul', value: 2, shootable: false, step: 0 },
        { z: -278, lane: 'right', op: 'div', value: 2, shootable: false, step: 0 },
      ],
      barrels: [
        { z: -66, x: 2.3, hp: 32, rewardType: 'weapon', rewardValue: 'shotgun', speed: 2.8 },
        { z: -70, x: -2.2, hp: 28, rewardType: 'soldiers', rewardValue: 15, speed: 2.8 },

        { z: -130, x: -2.2, hp: 85, rewardType: 'weapon', rewardValue: 'gatling', speed: 3.1 },
        { z: -192, x: 2.2, hp: 165, rewardType: 'weapon', rewardValue: 'plasma', speed: 3.2 },
        { z: -196, x: -2.2, hp: 110, rewardType: 'soldiers', rewardValue: 35, speed: 3.2 },
      ],
      zombieWaves: [
        { z: -82, count: 16, hp: 6, spreadX: 4.0, centerX: 0 },
        { z: -146, count: 28, hp: 9, spreadX: 4.3, centerX: 0 },
        { z: -250, count: 42, hp: 12, spreadX: 4.5, centerX: 0 },
      ],
    };
  }

  // 第 3 關起：千人軍團規模動態關卡（展示大量數字成長與 InstancedMesh 高效能）
  const scale = 1 + (stageNum - 2) * 0.55;
  const length = 350;
  const gates = [];
  const barrels = [];
  const zombieWaves = [];

  const gateZList = [-38, -96, -156, -218, -280];
  gateZList.forEach((z, idx) => {
    if (idx === 2 || idx === 4) {
      const mulVal = idx === 2 ? 3 : 2;
      const leftGood = (stageNum + idx) % 2 === 0;
      gates.push({
        z,
        lane: 'left',
        op: leftGood ? 'mul' : 'div',
        value: leftGood ? mulVal : 2,
        shootable: false,
        step: 0,
      });
      gates.push({
        z,
        lane: 'right',
        op: leftGood ? 'add' : 'mul',
        value: leftGood ? -Math.round(22 * scale) : mulVal,
        shootable: leftGood,
        step: Math.max(2, Math.round(3 * scale)),
      });
    } else {
      gates.push({
        z,
        lane: 'left',
        op: 'add',
        value: -Math.round((14 + idx * 8) * scale),
        shootable: true,
        step: Math.max(2, Math.round((2 + idx) * scale * 0.8)),
      });
      gates.push({
        z,
        lane: 'right',
        op: 'add',
        value: Math.round((8 + idx * 5) * scale),
        shootable: true,
        step: Math.max(1, Math.round(1.5 * scale)),
      });
    }
  });

  barrels.push(
    { z: -66, x: -2.2, hp: Math.round(38 * scale), rewardType: 'weapon', rewardValue: 'shotgun', speed: 3.2 },
    { z: -126, x: 2.2, hp: Math.round(105 * scale), rewardType: 'weapon', rewardValue: 'gatling', speed: 3.4 },
    { z: -188, x: -2.1, hp: Math.round(210 * scale), rewardType: 'weapon', rewardValue: 'plasma', speed: 3.6 },
    { z: -248, x: 2.1, hp: Math.round(170 * scale), rewardType: 'soldiers', rewardValue: Math.round(45 * scale), speed: 3.6 }
  );

  zombieWaves.push(
    { z: -80, count: 22, hp: Math.round(8 * scale), spreadX: 4.2, centerX: 0 },
    { z: -142, count: 35, hp: Math.round(12 * scale), spreadX: 4.4, centerX: 0 },
    { z: -262, count: 55, hp: Math.round(16 * scale), spreadX: 4.5, centerX: 0 }
  );

  return {
    stage: stageNum,
    initialSoldiers: 6,
    length,
    bossHp: Math.round(4200 * scale),
    gates,
    barrels,
    zombieWaves,
  };
}
