import { GAME_W, GAME_H, COLORS, DIFFICULTIES, DEFAULT_SETTINGS } from '../config.js';
import { updateSettings, resetStats } from '../ui/storage.js';
import { sfxClick, setSfxEnabled } from '../ui/sfx.js';

export class MenuScene extends Phaser.Scene {
  constructor() { super('Menu'); }

  create() {
    const w = GAME_W;
    const h = GAME_H;
    const app = this.registry.get('app');
    this.settings = { ...(app?.settings || DEFAULT_SETTINGS) };
    this.stats = app?.stats || { games: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0 };

    // Background
    this._drawBackground(w, h);

    // Title
    this.add.text(w / 2, 150, 'ДУРАК', {
      fontFamily: 'Georgia, "Times New Roman", serif',
      fontSize: '96px',
      color: '#fff8e7',
      stroke: '#0b2f18',
      strokeThickness: 8,
    }).setOrigin(0.5);

    this.add.text(w / 2, 225, 'Карточная классика', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '28px',
      color: '#d6ecd9',
    }).setOrigin(0.5);

    // Decorative cards
    this._decorCards(w, h);

    // Stats panel
    this._drawStats(w);

    // Buttons
    const btnY = 620;
    this._makeButton(w / 2, btnY, 'btn_primary', 'Играть', () => this._startGame(), { fontSize: '38px', color: '#3a2500' });
    this._makeButton(w / 2, btnY + 100, 'btn_secondary', 'Как играть', () => this._showRules(), { fontSize: '28px', color: '#f3fff6' });

    // Difficulty selector
    this._drawDifficulty(w, 860);

    // Toggles
    this._drawToggles(w, 980);

    // Footer
    this.add.text(w / 2, h - 60, 'Быстрые партии • Офлайн • Подходит для мини-приложений', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '20px',
      color: '#b9d8c2',
      align: 'center',
      wordWrap: { width: w - 80 },
    }).setOrigin(0.5);

    this.add.text(w / 2, h - 28, 'v1.0.0', {
      fontFamily: 'Arial',
      fontSize: '16px',
      color: '#8fb89a',
    }).setOrigin(0.5);

    // Modal container
    this.modal = this.add.container(0, 0).setDepth(100).setVisible(false);
  }

  _drawBackground(w, h) {
    const g = this.add.graphics();
    g.fillStyle(COLORS.feltDark, 1);
    g.fillRect(0, 0, w, h);
    // felt oval
    g.fillStyle(COLORS.felt, 1);
    g.fillEllipse(w / 2, h * 0.52, w * 0.95, h * 0.72);
    g.lineStyle(6, 0xc9961a, 0.6);
    g.strokeEllipse(w / 2, h * 0.52, w * 0.92, h * 0.70);
    g.lineStyle(2, 0xf2c14e, 0.25);
    g.strokeEllipse(w / 2, h * 0.52, w * 0.86, h * 0.66);

    // subtle sparkles
    for (let i = 0; i < 18; i++) {
      const x = 60 + Math.random() * (w - 120);
      const y = 60 + Math.random() * (h - 120);
      const dot = this.add.circle(x, y, 2 + Math.random() * 2, 0xfff3c0, 0.15 + Math.random() * 0.2);
      this.tweens.add({ targets: dot, alpha: 0.02, duration: 1200 + Math.random() * 1200, yoyo: true, repeat: -1, delay: Math.random() * 800 });
    }
  }

  _decorCards(w, h) {
    const cards = [
      { key: 'card_A_♠', x: w * 0.18, y: 360, rot: -18 },
      { key: 'card_K_♥', x: w * 0.32, y: 335, rot: -6 },
      { key: 'card_6_♦', x: w * 0.68, y: 335, rot: 8 },
      { key: 'card_10_♣', x: w * 0.82, y: 365, rot: 20 },
    ];
    cards.forEach((c, i) => {
      const img = this.add.image(c.x, c.y, c.key).setScale(0.95).setAngle(c.rot);
      img.setAlpha(0.95);
      this.tweens.add({ targets: img, y: c.y - 8, duration: 1400 + i * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: i * 120 });
    });
  }

  _drawStats(w) {
    const s = this.stats;
    const y = 470;
    const panel = this.add.image(w / 2, y, 'panel').setDisplaySize(w - 120, 140).setAlpha(0.85);
    this.add.text(w / 2, y - 42, 'Ваша статистика', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '22px', color: '#cfead7'
    }).setOrigin(0.5);

    const cols = [
      { label: 'Побед', value: s.wins || 0, color: '#f2c14e' },
      { label: 'Поражений', value: s.losses || 0, color: '#f3a39a' },
      { label: 'Серия', value: s.streak || 0, color: '#aee8c0' },
      { label: 'Лучшая', value: s.bestStreak || 0, color: '#aee8c0' },
    ];
    const startX = w / 2 - 210;
    cols.forEach((c, i) => {
      const x = startX + i * 140;
      this.add.text(x, y + 2, String(c.value), {
        fontFamily: 'Georgia, serif', fontSize: '42px', color: c.color
      }).setOrigin(0.5);
      this.add.text(x, y + 38, c.label, {
        fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '18px', color: '#d6ecd9'
      }).setOrigin(0.5);
    });
  }

  _drawDifficulty(w, y) {
    this.add.text(w / 2, y - 38, 'Сложность', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '24px', color: '#d6ecd9'
    }).setOrigin(0.5);

    const keys = ['easy', 'normal', 'hard'];
    const labels = { easy: 'Лёгкий', normal: 'Средний', hard: 'Сложный' };
    const totalW = 480;
    const btnW = 150;
    const startX = w / 2 - totalW / 2 + btnW / 2;
    this.diffButtons = {};
    keys.forEach((k, i) => {
      const x = startX + i * (totalW - btnW) / (keys.length - 1);
      const container = this.add.container(x, y);
      const bg = this.add.graphics();
      container.add(bg);
      const txt = this.add.text(0, 0, labels[k], {
        fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '24px', color: '#f3fff6'
      }).setOrigin(0.5);
      container.add(txt);
      container.setSize(btnW, 48);
      container.setInteractive(new Phaser.Geom.Rectangle(-btnW / 2, -24, btnW, 48), Phaser.Geom.Rectangle.Contains);
      container.on('pointerdown', () => {
        this.settings.difficulty = k;
        this._persistSettings();
        this._refreshDifficulty();
        sfxClick();
      });
      this.diffButtons[k] = { container, bg, txt, w: btnW, h: 48 };
    });
    this._refreshDifficulty();
  }

  _refreshDifficulty() {
    for (const [k, b] of Object.entries(this.diffButtons)) {
      const active = this.settings.difficulty === k;
      b.bg.clear();
      b.bg.fillStyle(active ? 0xf2c14e : 0x1f5a33, active ? 1 : 0.6);
      b.bg.fillRoundedRect(-b.w / 2, -b.h / 2, b.w, b.h, 14);
      b.bg.lineStyle(2, active ? 0xffe08a : 0x7fbf95, 1);
      b.bg.strokeRoundedRect(-b.w / 2, -b.h / 2, b.w, b.h, 14);
      b.txt.setColor(active ? '#3a2500' : '#e6f5ea');
    }
  }

  _drawToggles(w, y) {
    this._makeToggle(w / 2 - 140, y, 'Звук', this.settings.sound, (v) => {
      this.settings.sound = v;
      setSfxEnabled(v);
      this._persistSettings();
    });
    this._makeToggle(w / 2 + 140, y, 'Вибрация', this.settings.vibration, (v) => {
      this.settings.vibration = v;
      this._persistSettings();
    });
    this._makeToggle(w / 2 + 90, y + 68, 'Сортировка карт', this.settings.sortHand !== false, (v) => {
      this.settings.sortHand = v;
      this._persistSettings();
    });
    this.add.text(w / 2, y + 108, 'По возрастанию: слева младшие, справа козыри', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '18px',
      color: '#b9d8c2',
    }).setOrigin(0.5);
  }

  _makeToggle(x, y, label, initial, onChange) {
    let value = !!initial;
    const txt = this.add.text(x - 20, y, label, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '24px', color: '#e6f5ea'
    }).setOrigin(1, 0.5);
    const box = this.add.graphics();
    const draw = () => {
      box.clear();
      box.fillStyle(value ? 0x4caf6a : 0x445a4a, 1);
      box.fillRoundedRect(x - 10, y - 16, 64, 32, 16);
      box.fillStyle(0xffffff, 1);
      box.fillCircle(value ? x + 38 : x + 6, y, 12);
    };
    draw();
    const hit = this.add.rectangle(x + 22, y, 100, 44, 0x000000, 0).setInteractive({ useHandCursor: true });
    hit.on('pointerdown', () => { value = !value; draw(); sfxClick(); onChange(value); });
    // also make label clickable
    txt.setInteractive({ useHandCursor: true }).on('pointerdown', () => { value = !value; draw(); sfxClick(); onChange(value); });
  }

  _makeButton(x, y, texture, label, onClick, style = {}) {
    const img = this.add.image(x, y, texture).setInteractive({ useHandCursor: true });
    const txt = this.add.text(x, y, label, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: style.fontSize || '30px',
      color: style.color || '#ffffff',
      stroke: style.stroke || '#000000',
      strokeThickness: style.strokeThickness || 0,
    }).setOrigin(0.5);
    img.on('pointerover', () => { img.setScale(1.03); txt.setScale(1.03); });
    img.on('pointerout', () => { img.setScale(1); txt.setScale(1); });
    img.on('pointerdown', () => { sfxClick(); onClick(); });
    return { img, txt };
  }

  _persistSettings() {
    this.settings = updateSettings(this.settings);
    const app = this.registry.get('app');
    if (app) app.settings = this.settings;
    this.registry.set('sfxEnabled', this.settings.sound);
    this.registry.set('vibEnabled', this.settings.vibration);
  }

  _startGame() {
    this._persistSettings();
    this.scene.start('Game', { settings: { ...this.settings } });
  }

  _showRules() {
    const w = GAME_W;
    const h = GAME_H;
    this.modal.removeAll(true);
    this.modal.setVisible(true);

    const overlay = this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.6).setInteractive();
    const panel = this.add.graphics();
    const pw = w - 100;
    const ph = 760;
    const px = (w - pw) / 2;
    const py = (h - ph) / 2;
    panel.fillStyle(0x103d20, 0.98);
    panel.fillRoundedRect(px, py, pw, ph, 24);
    panel.lineStyle(3, 0xf2c14e, 0.9);
    panel.strokeRoundedRect(px, py, pw, ph, 24);

    const title = this.add.text(w / 2, py + 50, 'Как играть в «Дурака»', {
      fontFamily: 'Georgia, serif', fontSize: '40px', color: '#fff3cc'
    }).setOrigin(0.5);

    const rules = [
      'Цель: избавиться от всех карт. Тот, у кого карты остались последним — «дурак».',
      '',
      '• Каждому раздаётся по 6 карт. Нижняя карта колоды — козырь.',
      '• Атакующий кладёт карту. Защитник должен побить её: картой той же масти старше или козырем.',
      '• Козырь бьёт любую некозырную карту. Козыря бьёт только старший козырь.',
      '• Атакующий может подкидывать карты того достоинства, которые уже есть на столе (если защитник может отбить).',
      '• Если защитник отбил все карты — нажмите «Бито». Карты уходят в сброс, защитник ходит следующим.',
      '• Если отбиться нечем — нажмите «Беру». Защитник забирает все карты со стола, ход остаётся у атакующего.',
      '• После каждого раунда игроки добирают карты из колоды до 6 (сначала атакующий).',
      '• Когда колода закончилась, побеждает тот, кто первым остался без карт.'
    ].join('\n');

    const body = this.add.text(w / 2, py + 110, rules, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: '24px',
      color: '#eef8f0',
      lineSpacing: 8,
      wordWrap: { width: pw - 70 },
      align: 'left',
    }).setOrigin(0.5, 0);

    const closeBtn = this.add.image(w / 2, py + ph - 60, 'btn_small').setInteractive({ useHandCursor: true });
    const closeTxt = this.add.text(w / 2, py + ph - 60, 'Понятно', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '26px', color: '#f3fff6'
    }).setOrigin(0.5);
    const close = () => { this.modal.setVisible(false); this.modal.removeAll(true); sfxClick(); };
    closeBtn.on('pointerdown', close);
    overlay.on('pointerdown', close);

    this.modal.add([overlay, panel, title, body, closeBtn, closeTxt]);
  }
}
