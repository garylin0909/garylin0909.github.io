import * as THREE from 'three';

export function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 0, 26, 512);
  ctx.fillRect(486, 0, 26, 512);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(32, 0, 8, 512);
  ctx.fillRect(472, 0, 8, 512);

  ctx.fillStyle = '#facc15';
  for (let y = 20; y < 512; y += 128) {
    ctx.fillRect(251, y, 10, 72);
  }

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let y = 0; y < 512; y += 128) {
    ctx.fillRect(140, y + 30, 5, 55);
    ctx.fillRect(367, y + 30, 5, 55);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 28);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWaterTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 256, 256);

  for (let row = 0; row < 8; row++) {
    const baseY = row * 32 + 16;
    ctx.strokeStyle = row % 2 === 0 ? 'rgba(125, 211, 252, 0.32)' : 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const phase = (x / 256) * Math.PI * 4 + (row % 2) * Math.PI;
      const wy = baseY + Math.sin(phase) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 38);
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
    if (op === 'mul') return `×${value}`;
    if (op === 'div') return `÷${value}`;
    const v = Math.round(value);
    return v >= 0 ? `+${v}` : `${v}`;
  }

  draw(op, value, shootable, step) {
    const key = `${op}:${Math.round(value)}:${shootable}:${step}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const good = this.isPositive(op, value);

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

    roundRect(ctx, 8, 8, w - 16, h - 16, 22);
    ctx.lineWidth = 7;
    ctx.strokeStyle = good ? '#bae6fd' : '#fecaca';
    ctx.stroke();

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
      ctx.fillText(`🎯 射擊 +${step}`, w / 2, 45);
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
      roundRect(ctx, 22, 8, w - 44, 46, 23);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = this.rewardColor;
      ctx.stroke();

      ctx.fillStyle = this.rewardColor;
      ctx.font = '900 24px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.rewardLabel, w / 2, 32);
    }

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
