import { GAME_W, GAME_H, COLORS } from '../config.js';
import { sfxCard } from '../ui/sfx.js';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    // No external images needed; we draw cards procedurally.
    this._drawLoading();
  }

  create() {
    this._buildTextures();
    // Unlock audio on first gesture (mobile browsers)
    this.input.once('pointerdown', () => {
      const app = this.registry.get('app');
      if (app?.settings?.sound) sfxCard();
    });
    document.getElementById('loading')?.remove();
    this.scene.start('Menu');
  }

  _drawLoading() {
    const w = this.scale.width;
    const h = this.scale.height;
    const t = this.add.text(w / 2, h / 2, 'Тасуем карты…', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '28px',
      color: '#fff8e7',
    }).setOrigin(0.5);
    this.tweens.add({ targets: t, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 });
  }

  _buildTextures() {
    this._makeCardBack();
    this._makeCardFronts();
    this._makeUITextures();
    this._makeParticle();
  }

  _makeCardBack() {
    const W = 110, H = 154, R = 10;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    // shadow/border
    g.fillStyle(0xd8c9a0, 1);
    g.fillRoundedRect(0, 0, W, H, R);
    g.fillStyle(0x1e5fa8, 1);
    g.fillRoundedRect(4, 4, W - 8, H - 8, R - 3);
    // inner pattern
    g.lineStyle(1, 0x6faee0, 0.5);
    for (let x = -H; x < W + H; x += 12) {
      g.lineBetween(x, 4, x + H, H - 4);
      g.lineBetween(x, H - 4, x + H, 4);
    }
    g.lineStyle(2, 0xf2c14e, 0.9);
    g.strokeRoundedRect(7, 7, W - 14, H - 14, R - 4);
    // center emblem
    g.fillStyle(0xf2c14e, 1);
    g.fillCircle(W / 2, H / 2, 18);
    g.fillStyle(0x1e5fa8, 1);
    g.fillCircle(W / 2, H / 2, 12);
    g.fillStyle(0xf2c14e, 1);
    g.fillCircle(W / 2, H / 2, 5);
    g.generateTexture('card_back', W, H);
    g.destroy();
  }

  _makeCardFronts() {
    const suits = ['♠', '♥', '♦', '♣'];
    const ranks = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
    const W = 110, H = 154, R = 10;

    const drawRR = (ctx, x, y, w, h, r) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    };

    for (const suit of suits) {
      for (const rank of ranks) {
        const key = `card_${rank}_${suit}`;
        if (this.textures.exists(key)) this.textures.remove(key);
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // Card body
        ctx.fillStyle = '#f8f2e2';
        drawRR(ctx, 1, 1, W - 2, H - 2, R);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#cfc3a5';
        ctx.stroke();

        // Inner subtle frame
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(200, 185, 150, 0.5)';
        drawRR(ctx, 5, 5, W - 10, H - 10, R - 4);
        ctx.stroke();

        const isRed = (suit === '♥' || suit === '♦');
        const color = isRed ? '#cf2e24' : '#1a1a1a';
        ctx.fillStyle = color;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';

        // Corner rank
        const rSize = rank === '10' ? 20 : 24;
        ctx.font = `bold ${rSize}px Georgia, "Times New Roman", serif`;
        ctx.fillText(rank, 8, 7);

        // Corner suit under rank
        ctx.font = '18px Arial, sans-serif';
        ctx.fillText(suit, 10, 33);

        // Bottom-right mirrored corner (draw rotated 180 deg)
        ctx.save();
        ctx.translate(W, H);
        ctx.rotate(Math.PI);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.font = `bold ${rSize}px Georgia, "Times New Roman", serif`;
        ctx.fillText(rank, 8, 7);
        ctx.font = '18px Arial, sans-serif';
        ctx.fillText(suit, 10, 33);
        ctx.restore();

        // Center emblem
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '50px Arial, sans-serif';
        ctx.fillText(suit, W / 2, H / 2 + 4);

        // For J/Q/K add small crown/court accent under center? Keep clean & legible.
        this.textures.addCanvas(key, canvas);
      }
    }
  }

  _makeUITextures() {
    // Button
    const mkBtn = (key, w, h, fill, stroke) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(fill, 1);
      g.fillRoundedRect(0, 0, w, h, 16);
      g.lineStyle(3, stroke, 1);
      g.strokeRoundedRect(1.5, 1.5, w - 3, h - 3, 15);
      g.fillStyle(0xffffff, 0.12);
      g.fillRoundedRect(6, 5, w - 12, h / 2 - 4, 10);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    mkBtn('btn_primary', 360, 72, 0xf2c14e, 0xc9961a);
    mkBtn('btn_secondary', 360, 64, 0x2a7a46, 0x7fd3a0);
    mkBtn('btn_small', 160, 56, 0x2a7a46, 0x7fd3a0);
    mkBtn('btn_danger', 200, 56, 0xc44a3a, 0xf08a7a);

    // Panel
    const p = this.make.graphics({ x: 0, y: 0, add: false });
    p.fillStyle(0x0f3f1f, 0.92);
    p.fillRoundedRect(0, 0, 520, 220, 20);
    p.lineStyle(2, 0x7fd3a0, 0.7);
    p.strokeRoundedRect(1, 1, 518, 218, 19);
    p.generateTexture('panel', 520, 220);
    p.destroy();

    // Badge/pill
    const b = this.make.graphics({ x: 0, y: 0, add: false });
    b.fillStyle(0x0e3320, 0.95);
    b.fillRoundedRect(0, 0, 200, 44, 22);
    b.lineStyle(2, 0x5fb87a, 1);
    b.strokeRoundedRect(1, 1, 198, 42, 21);
    b.generateTexture('pill', 200, 44);
    b.destroy();
  }

  _makeParticle() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 8);
    g.generateTexture('particle', 16, 16);
    g.destroy();
  }
}
