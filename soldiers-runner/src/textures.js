import * as THREE from 'three';

export function createRoadTexture(theme = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const style = theme?.roadStyle || theme?.id || 'coastal';
  const roadBase = theme?.roadBase || '#334155';
  const roadShoulder = theme?.roadShoulder || '#64748b';
  const roadEdge = theme?.roadEdge || '#f8fafc';
  const roadCenter = theme?.roadCenter || '#facc15';

  // 橋面底色
  ctx.fillStyle = roadBase;
  ctx.fillRect(0, 0, 512, 512);

  // 細微顆粒雜訊
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 3, 3);
  }

  if (style === 'industrial') {
    // 工業高架鋼板伸縮縫與螺栓細節（每 128px 無縫重複）
    for (let y = 0; y < 512; y += 128) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.fillRect(26, y, 460, 6);
      ctx.fillStyle = 'rgba(251, 146, 60, 0.16)';
      ctx.fillRect(26, y + 6, 460, 3);
    }

    // 兩側黑黃/琥珀斜紋警示路肩（64px 週期無縫）
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);
    ctx.fillStyle = '#f59e0b';
    for (let y = -64; y < 576; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(26, y + 24);
      ctx.lineTo(26, y + 52);
      ctx.lineTo(0, y + 28);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(486, y + 24);
      ctx.lineTo(512, y);
      ctx.lineTo(512, y + 28);
      ctx.lineTo(486, y + 52);
      ctx.closePath();
      ctx.fill();
    }

    // 工業橙金邊線與中央雙虛線
    ctx.fillStyle = roadEdge;
    ctx.fillRect(32, 0, 8, 512);
    ctx.fillRect(472, 0, 8, 512);

    ctx.fillStyle = roadCenter;
    for (let y = 16; y < 512; y += 128) {
      ctx.fillRect(247, y, 6, 76);
      ctx.fillRect(259, y, 6, 76);
    }

    ctx.fillStyle = 'rgba(251, 146, 60, 0.2)';
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(140, y + 28, 6, 56);
      ctx.fillRect(366, y + 28, 6, 56);
    }
  } else if (style === 'neon') {
    // 暗夜霓虹科技網格線（64px 週期無縫）
    ctx.strokeStyle = 'rgba(99, 102, 241, 0.26)';
    ctx.lineWidth = 2;
    for (let g = 64; g < 512; g += 64) {
      ctx.beginPath();
      ctx.moveTo(26, g);
      ctx.lineTo(486, g);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
    }

    // 兩側暗紫路肩與品紅發光邊緣
    ctx.fillStyle = roadShoulder;
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);
    ctx.fillStyle = '#e879f9';
    ctx.fillRect(22, 0, 4, 512);
    ctx.fillRect(486, 0, 4, 512);

    // 青色霓虹主邊線
    ctx.fillStyle = roadEdge;
    ctx.fillRect(32, 0, 8, 512);
    ctx.fillRect(472, 0, 8, 512);

    // 品紅霓虹中央虛線
    ctx.fillStyle = roadCenter;
    for (let y = 16; y < 512; y += 128) {
      ctx.fillRect(250, y, 12, 80);
    }

    // 淡青色車道引導光帶
    ctx.fillStyle = 'rgba(34, 211, 238, 0.26)';
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(140, y + 24, 5, 64);
      ctx.fillRect(367, y + 24, 5, 64);
    }
  } else {
    // 經典海灣水泥路肩與白色邊線
    ctx.fillStyle = roadShoulder;
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);

    ctx.fillStyle = roadEdge;
    ctx.fillRect(32, 0, 8, 512);
    ctx.fillRect(472, 0, 8, 512);

    // 中央黃色雙虛線
    ctx.fillStyle = roadCenter;
    for (let y = 20; y < 512; y += 128) {
      ctx.fillRect(251, y, 10, 72);
    }

    // 左右車道輔助淡線
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    for (let y = 0; y < 512; y += 128) {
      ctx.fillRect(140, y + 30, 5, 55);
      ctx.fillRect(367, y + 30, 5, 55);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWaterTexture(theme = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const style = theme?.roadStyle || theme?.id || 'coastal';
  const waterBase = theme?.waterBase || '#0284c7';
  const waveA = theme?.waterWaveA || 'rgba(125, 211, 252, 0.34)';
  const waveB = theme?.waterWaveB || 'rgba(56, 189, 248, 0.25)';

  // 無縫平鋪水域底色
  ctx.fillStyle = waterBase;
  ctx.fillRect(0, 0, 256, 256);

  // 週期連續正弦水波紋（左右上下完全無接縫）
  for (let row = 0; row < 8; row++) {
    const baseY = row * 32 + 16;
    ctx.strokeStyle = row % 2 === 0 ? waveA : waveB;
    ctx.lineWidth = style === 'neon' ? 3 : 4;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const phase = (x / 256) * Math.PI * 4 + (row % 2) * Math.PI;
      const wy = baseY + Math.sin(phase) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  if (style === 'neon') {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.14)';
    ctx.lineWidth = 1.5;
    for (let g = 0; g < 256; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 256);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 38);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBarricadeTexture(kind = 'concrete') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (kind === 'spikes') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#dc2626';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.lineTo(x + 24, 128);
      ctx.lineTo(x + 64, 0);
      ctx.lineTo(x + 40, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, 256, 14);
  } else {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 26, 256, 52);
    ctx.fillStyle = '#facc15';
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 78);
      ctx.lineTo(x + 24, 78);
      ctx.lineTo(x + 48, 26);
      ctx.lineTo(x + 24, 26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, 0, 256, 12);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GatePanelTexture {
  constructor(op, value, shootable, step) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 280;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.lastKey = '';
    this.draw(op, value, shootable, step);
  }

  isPositive(op, value) {
    if (op === 'mul') return value >= 1;
    if (op === 'div') return false;
    return value >= 0;
  }

  formatLabel(op, value) {
    if (op === 'mul') {
      const v = Number.isInteger(value) ? value : Number(value.toFixed(1));
      return `×${v}`;
    }
    if (op === 'div') return `÷${value}`;
    const v = Math.round(value);
    return v >= 0 ? `+${v}` : `${v}`;
  }

  draw(op, value, shootable, step) {
    const valKey = op === 'mul' ? Number(value.toFixed(2)) : Math.round(value);
    const key = `${op}:${valKey}:${shootable}:${step}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const good = this.isPositive(op, value);

    // 玻璃門漸層底色
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    if (good) {
      grad.addColorStop(0, 'rgba(56, 189, 248, 0.86)');
      grad.addColorStop(1, 'rgba(29, 78, 216, 0.88)');
    } else {
      grad.addColorStop(0, 'rgba(248, 113, 113, 0.86)');
      grad.addColorStop(1, 'rgba(185, 28, 28, 0.88)');
    }

    roundRect(ctx, 8, 8, w - 16, h - 16, 22);
    ctx.fillStyle = grad;
    ctx.fill();

    // 玻璃斜向反光條
    ctx.save();
    roundRect(ctx, 8, 8, w - 16, h - 16, 22);
    ctx.clip();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(95, 0);
    ctx.lineTo(25, h);
    ctx.lineTo(-50, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 外框發光線
    roundRect(ctx, 8, 8, w - 16, h - 16, 22);
    ctx.lineWidth = 7;
    ctx.strokeStyle = good ? '#bae6fd' : '#fecaca';
    ctx.stroke();

    // 頂部屬性標籤（可射擊成長 vs 鎖定倍數）
    roundRect(ctx, 28, 22, w - 56, 44, 22);
    if (shootable) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = '900 22px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(op === 'mul' ? `🎯 射擊 ×+${step}` : `🎯 射擊 +${step}`, w / 2, 45);
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#cbd5e1';
      ctx.stroke();
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '900 21px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔒 固定計算', w / 2, 45);
    }

    // 中央大數字
    const label = this.formatLabel(op, value);
    ctx.font = '900 88px "Arial Black", "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 12;
    ctx.strokeStyle = good ? '#0c4a6e' : '#450a0a';
    ctx.strokeText(label, w / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, w / 2, 168);

    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}

export class BarrelLabelTexture {
  constructor(hp, rewardLabel, rewardColor = '#facc15') {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 256;
    this.canvas.height = 160;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.rewardLabel = rewardLabel;
    this.rewardColor = rewardColor;
    this.lastHp = null;
    this.update(hp);
  }

  update(hp) {
    const dispHp = Math.max(1, Math.ceil(hp));
    if (dispHp === this.lastHp) return;
    this.lastHp = dispHp;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (this.rewardLabel) {
      roundRect(ctx, 18, 8, w - 36, 46, 23);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = this.rewardColor;
      ctx.stroke();

      ctx.fillStyle = this.rewardColor;
      ctx.font = '900 22px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.rewardLabel, w / 2, 32);
    }

    // HP 大字
    ctx.font = '900 66px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 11;
    ctx.strokeStyle = '#1e293b';
    ctx.strokeText(`${dispHp}`, w / 2, 112);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${dispHp}`, w / 2, 112);

    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
