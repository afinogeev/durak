import { GAME_W, GAME_H, COLORS, UI } from '../config.js';
import {
  createGame, playAttack, playDefend, attackerDone, defenderTake,
  legalAttacks, legalDefenses, currentDefendTarget, allBeaten, unbeatenPairs,
  canAttackWith, canDefendWith, availableActions, tableAllCards, other
} from '../game/engine.js';
import { chooseBotAction } from '../game/ai.js';
import { sortHand } from '../game/cards.js';
import { recordResult, saveState } from '../ui/storage.js';
import { sfxCard, sfxPlace, sfxBeat, sfxTake, sfxWin, sfxLose, sfxClick, sfxError, vibrate, setSfxEnabled } from '../ui/sfx.js';

// Move-hint bobbing: gentle, slow oscillation of playable cards in hand.
const HINT_LIFT_PX = 4;         // upward amplitude from base position (was 10)
const HINT_HALF_CYCLE_MS = 900; // duration of one half-cycle (was 350)

export class GameScene extends Phaser.Scene {
  constructor() { super('Game'); }

  init(data) {
    this.settings = data.settings || this.registry.get('app')?.settings || { difficulty: 'normal', sound: true, vibration: true, showHints: true, sortHand: true };
  }

  create() {
    const w = GAME_W;
    const h = GAME_H;
    this.w = w; this.h = h;
    this.busy = false;
    this.gameStartMs = Date.now();
    this.resultRecorded = false;

    setSfxEnabled(this.settings.sound);

    this._drawBackground();
    this._createZones();
    this._createHUD();
    this._createActionButtons();
    this._createModal();

    this.startNewGame();

    // Handle resize/orientation just in case
    this.scale.on('resize', () => this._layoutAll());
  }

  // ---------- Background & layout ----------
  _drawBackground() {
    const { w, h } = this;
    const g = this.add.graphics();
    g.fillStyle(0x124d25, 1);
    g.fillRect(0, 0, w, h);
    // felt
    g.fillStyle(0x1a6b34, 1);
    g.fillRoundedRect(20, 90, w - 40, h - 180, 36);
    g.lineStyle(5, 0xc9961a, 0.55);
    g.strokeRoundedRect(20, 90, w - 40, h - 180, 36);
    g.lineStyle(2, 0xf2c14e, 0.2);
    g.strokeRoundedRect(30, 100, w - 60, h - 200, 30);
    // center emblem
    g.lineStyle(2, 0xf2c14e, 0.12);
    g.strokeCircle(w / 2, h / 2 - 20, 90);
    g.strokeCircle(w / 2, h / 2 - 20, 50);
    this.add.text(w / 2, h / 2 - 20, '♠ ♥ ♦ ♣', {
      fontFamily: 'Arial', fontSize: '22px', color: '#f2c14e'
    }).setOrigin(0.5).setAlpha(0.15);
  }

  _createZones() {
    const w = this.w, h = this.h;
    // Layout zones (portrait)
    this.layout = {
      topBarY: 40,
      botHandY: 175,
      tableY: h / 2 - 30,
      playerHandY: h - 175,
      deckX: w - 90,
      deckY: h / 2 - 30,
      turnLabelY: h - 305,
    };
    // Containers
    this.tableContainer = this.add.container(0, 0);
    this.playerHandContainer = this.add.container(0, 0);
    this.botHandContainer = this.add.container(0, 0);
    this.deckContainer = this.add.container(0, 0);
    this.fxContainer = this.add.container(0, 0);
  }

  _createHUD() {
    const w = this.w;
    // Top bar
    this.add.rectangle(w / 2, 40, w - 40, 56, 0x0e3320, 0.75).setStrokeStyle(2, 0x5fb87a, 0.8);
    this.titleText = this.add.text(30, 40, 'ДУРАК', {
      fontFamily: 'Georgia, serif', fontSize: '30px', color: '#fff3cc'
    }).setOrigin(0, 0.5);

    // Trump indicator
    this.trumpText = this.add.text(w / 2, 40, 'Козырь: —', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '26px', color: '#f2c14e'
    }).setOrigin(0.5);

    // Menu button
    this._makeSmallTopButton(w - 70, 40, '☰', () => this._confirmToMenu());

    // Counters
    this.deckCountText = this.add.text(w - 90, this.layout.deckY + 95, '', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '22px', color: '#eaf6ee'
    }).setOrigin(0.5);

    this.botCountBadge = this._makeCountBadge(w - 70, 120, 'Бот: 6');
    this.playerCountBadge = this._makeCountBadge(w - 70, this.h - 310, 'Вы: 6');

    // Turn / status label
    this.statusText = this.add.text(w / 2, this.layout.turnLabelY, '', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '28px', color: '#fff8e7',
      align: 'center', wordWrap: { width: w - 120 }
    }).setOrigin(0.5);

    this.hintText = this.add.text(w / 2, this.layout.turnLabelY + 36, '', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '20px', color: '#cfe6d6',
      align: 'center', wordWrap: { width: w - 120 }
    }).setOrigin(0.5);

    // Discard label
    this.discardText = this.add.text(70, this.layout.deckY + 95, '', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '20px', color: '#c9dccf'
    }).setOrigin(0.5);
  }

  _makeCountBadge(x, y, text) {
    const bg = this.add.image(x, y, 'pill').setDisplaySize(130, 40);
    const t = this.add.text(x, y, text, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '22px', color: '#eef8f0'
    }).setOrigin(0.5);
    return { bg, t };
  }

  _makeSmallTopButton(x, y, label, onClick) {
    const r = this.add.rectangle(x, y, 48, 44, 0x2a7a46, 1).setStrokeStyle(2, 0x7fd3a0, 1)
      .setInteractive({ useHandCursor: true });
    const t = this.add.text(x, y, label, { fontSize: '28px', color: '#f3fff6' }).setOrigin(0.5);
    r.on('pointerdown', () => { sfxClick(); onClick(); });
    r.on('pointerover', () => r.setFillStyle(0x3a9460, 1));
    r.on('pointerout', () => r.setFillStyle(0x2a7a46, 1));
    return { r, t };
  }

  _createActionButtons() {
    const w = this.w;
    const y = this.h - 70;
    this.btnTake = this._makeActionButton(w / 2 - 140, y, 'btn_danger', 'Беру', () => this._onTake(), '#fff0ee');
    this.btnDone = this._makeActionButton(w / 2 + 140, y, 'btn_small', 'Бито', () => this._onDone(), '#f3fff6');
    this._setActionButtons(false, false);
  }

  _makeActionButton(x, y, texture, label, onClick, color) {
    const img = this.add.image(x, y, texture).setInteractive({ useHandCursor: true });
    const txt = this.add.text(x, y, label, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '30px', color: color || '#fff'
    }).setOrigin(0.5);
    img.on('pointerover', () => { if (img.input.enabled) img.setScale(1.04); });
    img.on('pointerout', () => img.setScale(1));
    img.on('pointerdown', () => { if (!img.input.enabled) return; sfxClick(); onClick(); });
    return { img, txt, setVisible(v) { img.setVisible(v); txt.setVisible(v); img.input && (img.input.enabled = v); } , setEnabled(v) { img.setAlpha(v ? 1 : 0.45); if (img.input) img.input.enabled = v; else img.setInteractive({ useHandCursor: true }); } };
  }

  _setActionButtons(showTake, showDone) {
    // Always show both but enable/disable for stable layout
    this.btnTake.img.setVisible(true); this.btnTake.txt.setVisible(true);
    this.btnDone.img.setVisible(true); this.btnDone.txt.setVisible(true);
    this.btnTake.img.setAlpha(showTake ? 1 : 0.35);
    this.btnDone.img.setAlpha(showDone ? 1 : 0.35);
    this.btnTake.img.input.enabled = !!showTake;
    this.btnDone.img.input.enabled = !!showDone;
  }

  _createModal() {
    this.modal = this.add.container(0, 0).setDepth(500).setVisible(false);
  }

  _layoutAll() {
    // For simplicity we rely on FIT scale; nothing dynamic needed.
  }

  // ---------- Game lifecycle ----------
  startNewGame() {
    this._clearTweens();
    this.engine = createGame();
    this.gameStartMs = Date.now();
    this.resultRecorded = false;
    this.busy = false;
    this._syncAll(true);
    this._maybeBotTurn();
  }

  _clearTweens() {
    this.tweens.killAll();
  }

  // ---------- Rendering ----------
  _syncAll(instant = false) {
    this._renderTrumpAndDeck();
    this._renderHands(instant);
    this._renderTable(instant);
    this._renderHUD();
    this._renderActionButtons();
    this._checkEnd();
  }

  _renderHUD() {
    const e = this.engine;
    const trump = e.trumpCard;
    const suitColor = (trump.suit === '♥' || trump.suit === '♦') ? '#ff8a80' : '#fff3cc';
    this.trumpText.setText(`Козырь: ${trump.rank}${trump.suit}`);
    this.trumpText.setColor(suitColor);

    this.deckCountText.setText(e.deck.length > 0 ? `${e.deck.length}` : '0');
    this.discardText.setText(e.discardPile.length ? `Бито: ${e.discardPile.length}` : '');
    this.botCountBadge.t.setText(`Бот: ${e.hands.bot.length}`);
    this.playerCountBadge.t.setText(`Вы: ${e.hands.player.length}`);

    if (e.phase === 'gameOver') {
      this.statusText.setText(this._resultMessage());
      this.hintText.setText('Нажмите «Новая игра» или откройте меню.');
      return;
    }

    const isPlayerTurn = e.turn === 'player';
    if (isPlayerTurn) {
      if (e.attacker === 'player') {
        if (e.table.length === 0) {
          this.statusText.setText('Ваш ход — подкиньте карту');
          this.hintText.setText('Выберите карту, чтобы атаковать.');
        } else if (allBeaten(e)) {
          this.statusText.setText('Все отбито! Подкинете ещё?');
          this.hintText.setText('Можно подкинуть карту того же достоинства или нажать «Бито».');
        } else {
          this.statusText.setText('Ваш ход');
          this.hintText.setText('');
        }
      } else {
        // player defends
        const target = currentDefendTarget(e);
        this.statusText.setText('Отбивайтесь!');
        this.hintText.setText(target ? `Нужно побить ${target.rank}${target.suit} или взять карты.` : 'Выберите действие.');
      }
    } else {
      // bot turn
      if (e.attacker === 'bot') {
        this.statusText.setText('Ход бота…');
        this.hintText.setText(e.table.length > 0 && !allBeaten(e) ? 'Бот атакует.' : 'Подождите немного.');
      } else {
        this.statusText.setText('Бот отбивается…');
        this.hintText.setText('');
      }
    }
  }

  _resultMessage() {
    const e = this.engine;
    if (e.winner === 'draw') return '🤝 Ничья!';
    if (e.winner === 'player') return '🎉 Вы победили!';
    return '😅 Вы проиграли — в этот раз дурак вы.';
  }

  _renderActionButtons() {
    const e = this.engine;
    if (e.phase !== 'playing' || e.turn !== 'player') {
      this._setActionButtons(false, false);
      // Show "New game" when over
      if (e.phase === 'gameOver') this._showEndOverlay();
      return;
    }
    this._hideEndOverlay();
    const showTake = e.attacker === 'bot' && e.table.length > 0 && unbeatenPairs(e).length > 0;
    const showDone = e.attacker === 'player' && e.table.length > 0 && allBeaten(e);
    this._setActionButtons(showTake, showDone);
  }

  _renderTrumpAndDeck() {
    this.deckContainer.removeAll(true);
    const e = this.engine;
    const x = this.layout.deckX;
    const y = this.layout.deckY;

    // Discard pile (left side)
    if (e.discardPile.length > 0) {
      const discardX = 90;
      for (let i = 0; i < Math.min(3, Math.ceil(e.discardPile.length / 8)); i++) {
        const c = this.add.image(discardX + i * 3, y + i * 2, 'card_back').setScale(0.75).setAlpha(0.7);
        c.setAngle(-90);
        this.deckContainer.add(c);
      }
    }

    if (e.deck.length === 0) {
      // no deck, just show trump suit indicator
      const t = this.add.text(x, y, e.trumpCard.suit, {
        fontFamily: 'Arial', fontSize: '64px', color: (e.trumpCard.suit === '♥' || e.trumpCard.suit === '♦') ? '#ff8a80' : '#fff3cc'
      }).setOrigin(0.5).setAlpha(0.5);
      this.deckContainer.add(t);
      return;
    }

    // Trump card underneath (rotated)
    const trumpKey = this._cardKey(e.trumpCard);
    const trumpImg = this.add.image(x - 28, y, trumpKey).setScale(0.72).setAngle(90);
    this.deckContainer.add(trumpImg);

    // Deck stack on top
    const layers = Math.min(5, Math.ceil(e.deck.length / 6));
    for (let i = 0; i < layers; i++) {
      const back = this.add.image(x + i * 1.5, y - i * 1.5, 'card_back').setScale(0.72);
      this.deckContainer.add(back);
    }
  }

  _cardKey(card) {
    return `card_${card.rank}_${card.suit}`;
  }

  _renderHands(instant = false) {
    this._renderPlayerHand(instant);
    this._renderBotHand(instant);
  }

  _renderPlayerHand(instant = false) {
    this.playerHandContainer.removeAll(true);
    const e = this.engine;
    // Always sort on render so refills from deck and taken cards stay ordered too.
    // Non-trumps grouped by suit in ascending rank, trumps last in ascending rank.
    const hand = this.settings.sortHand !== false ? sortHand(e.hands.player, e.trumpSuit) : e.hands.player;
    const y = this.layout.playerHandY;
    const w = this.w;
    const maxW = w - 80;
    const cardW = 110;
    const scale = hand.length > 7 ? 0.82 : 0.95;
    const step = Math.min(cardW * scale + 8, (maxW - cardW * scale) / Math.max(1, hand.length - 1));
    const totalW = (hand.length - 1) * step + cardW * scale;
    const startX = w / 2 - totalW / 2 + (cardW * scale) / 2;

    const isPlayerTurn = e.turn === 'player' && e.phase === 'playing';
    const legal = new Set();
    if (isPlayerTurn) {
      if (e.attacker === 'player') {
        for (const c of hand) if (canAttackWith(e, 'player', c)) legal.add(c.id);
      } else {
        for (const c of hand) if (canDefendWith(e, 'player', c)) legal.add(c.id);
      }
    }

    hand.forEach((card, i) => {
      const x = startX + i * step;
      const key = this._cardKey(card);
      const img = this.add.image(x, y, key).setScale(scale);
      img.setData('cardId', card.id);
      img.setData('baseY', y);
      img.setData('baseScale', scale);

      const canPlay = legal.has(card.id);
      if (isPlayerTurn) {
        img.setInteractive({ useHandCursor: canPlay });
        if (canPlay) {
          img.setTint(0xffffff);
          // lift hint
          const lift = this.add.rectangle(x, y - cardHScaled(scale) / 2 - 10, 34, 6, 0xf2c14e, 0.9);
          lift.setData('isHint', true);
          this.playerHandContainer.add(lift);
          // glow: soft slow bobbing hint on playable cards
          this._startHintTween(img, y, i * 30);
        } else {
          img.setTint(0xb0bdb3);
          img.setAlpha(0.85);
        }
      }

      img.on('pointerover', () => {
        if (!legal.has(card.id) || this.busy) return;
        this.tweens.killTweensOf(img);
        img.setY(y - 22);
        img.setScale(scale * 1.06);
        img.setDepth(50);
      });
      img.on('pointerout', () => {
        if (!img.active) return;
        img.setScale(scale);
        img.setDepth(0);
        if (legal.has(card.id)) {
          this._startHintTween(img, y);
        } else {
          img.setY(y);
        }
      });
      img.on('pointerdown', () => this._onPlayerCardClick(card.id));

      this.playerHandContainer.add(img);
    });
  }

  _startHintTween(img, baseY, delay = 0) {
    this.tweens.killTweensOf(img);
    img.setY(baseY);
    this.tweens.add({
      targets: img,
      y: baseY - HINT_LIFT_PX,
      duration: HINT_HALF_CYCLE_MS,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      delay
    });
  }

  _renderBotHand(instant = false) {
    this.botHandContainer.removeAll(true);
    const e = this.engine;
    const hand = e.hands.bot;
    const y = this.layout.botHandY;
    const w = this.w;
    const maxW = w - 120;
    const cardW = 110;
    const scale = hand.length > 8 ? 0.58 : 0.72;
    const step = Math.min(cardW * scale + 6, (maxW - cardW * scale) / Math.max(1, hand.length - 1));
    const totalW = (hand.length - 1) * step + cardW * scale;
    const startX = w / 2 - totalW / 2 + (cardW * scale) / 2;

    hand.forEach((card, i) => {
      const x = startX + i * step;
      const img = this.add.image(x, y, 'card_back').setScale(scale);
      img.setRotation(0.02 * (i - (hand.length - 1) / 2));
      this.botHandContainer.add(img);
    });
  }

  _renderTable(instant = false) {
    this.tableContainer.removeAll(true);
    const e = this.engine;
    const pairs = e.table;
    if (pairs.length === 0) return;

    const w = this.w;
    const centerY = this.layout.tableY;
    const maxW = w - 200;
    const pairW = 130;
    const scale = pairs.length > 4 ? 0.72 : 0.86;
    const step = Math.min(pairW * scale + 20, (maxW - pairW * scale) / Math.max(1, pairs.length - 1));
    const totalW = (pairs.length - 1) * step;
    const startX = w / 2 - totalW / 2 - 30; // shift left to leave room for deck

    const targetId = (e.turn === 'player' && e.attacker === 'bot') ? (currentDefendTarget(e)?.id ?? null) : null;

    pairs.forEach((pair, i) => {
      const x = startX + i * step;
      const ay = centerY + 20;
      const attackImg = this.add.image(x, ay, this._cardKey(pair.attack)).setScale(scale);
      attackImg.setAngle(-4 + (i % 2) * 4);
      this.tableContainer.add(attackImg);

      if (pair.defend) {
        const defImg = this.add.image(x + 22, ay - 28, this._cardKey(pair.defend)).setScale(scale);
        defImg.setAngle(8 + (i % 2) * 3);
        this.tableContainer.add(defImg);
      } else if (targetId && pair.attack.id === targetId) {
        // highlight target for defense
        const glow = this.add.rectangle(x, ay, 110 * scale + 14, 154 * scale + 14, 0xf2c14e, 0.15)
          .setStrokeStyle(3, 0xf2c14e, 0.9);
        this.tableContainer.add(glow);
        this.tableContainer.sendToBack(glow);
        this.tweens.add({ targets: glow, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
        // re-add attack on top
        attackImg.destroy();
        const a2 = this.add.image(x, ay, this._cardKey(pair.attack)).setScale(scale);
        a2.setAngle(-4 + (i % 2) * 4);
        this.tableContainer.add(a2);
      }
    });
  }

  // ---------- Player actions ----------
  _onPlayerCardClick(cardId) {
    if (this.busy) return;
    const e = this.engine;
    if (e.phase !== 'playing' || e.turn !== 'player') return;

    if (e.attacker === 'player') {
      const card = e.hands.player.find(c => c.id === cardId);
      if (!card || !canAttackWith(e, 'player', card)) { this._shakeHint(); return; }
      this._doPlayerAttack(cardId);
    } else {
      const card = e.hands.player.find(c => c.id === cardId);
      if (!card || !canDefendWith(e, 'player', card)) { this._shakeHint(); return; }
      this._doPlayerDefend(cardId);
    }
  }

  _doPlayerAttack(cardId) {
    const res = playAttack(this.engine, 'player', cardId);
    if (!res.ok) { this._toast(res.error); return; }
    sfxPlace();
    this._vib(10);
    this._syncAll();
    this._maybeBotTurn();
  }

  _doPlayerDefend(cardId) {
    const res = playDefend(this.engine, 'player', cardId);
    if (!res.ok) { this._toast(res.error); return; }
    sfxBeat();
    this._vib(12);
    if (res.autoEnd === 'defended') {
      // Bot attacked and player beat it but bot has nothing more to throw; auto-end bout
      this._syncAll();
      this.time.delayedCall(450, () => {
        if (this.engine.phase !== 'playing') { this._syncAll(); return; }
        const r = attackerDone(this.engine, 'bot'); // bot is attacker
        // But turn might be attacker (bot) and we need to auto-finish as bot "done"
        // Actually after defend when all beaten, turn becomes attacker (bot). bot will decide.
        // If bot can't throw in, our autoEnd flag came; but we didn't end bout in engine. So handle here.
        this._resolveAutoEndDefense();
      });
      return;
    }
    this._syncAll();
    this._maybeBotTurn();
  }

  _resolveAutoEndDefense() {
    // Kept for safety; engine now auto-ends defended bouts.
    const e = this.engine;
    if (!e || e.phase !== 'playing') { this._syncAll(); return; }
    if (allBeaten(e) && e.turn === e.attacker) {
      const attacks = legalAttacks(e, e.attacker);
      if (attacks.length === 0) {
        attackerDone(e, e.attacker);
        sfxCard();
      }
    }
    this._syncAll();
    this._maybeBotTurn();
  }

  _onTake() {
    if (this.busy) return;
    const e = this.engine;
    if (e.phase !== 'playing' || e.turn !== 'player' || e.attacker !== 'bot') return;
    const res = defenderTake(e, 'player');
    if (!res.ok) { this._toast(res.error); sfxError(); return; }
    sfxTake();
    this._vib([15, 30, 15]);
    // After player takes, bot (attacker) may throw in more cards? In podkidnoy, attacker can throw in
    // extra cards matching ranks on table, up to defender's original hand size. But our engine already
    // moved table to hand and ended bout. Simplified: we don't support throw-in after take (keeps UX simple).
    this._syncAll();
    this._maybeBotTurn();
  }

  _onDone() {
    if (this.busy) return;
    const e = this.engine;
    if (e.phase !== 'playing' || e.turn !== 'player' || e.attacker !== 'player') return;
    const res = attackerDone(e, 'player');
    if (!res.ok) { this._toast(res.error); sfxError(); return; }
    sfxCard();
    this._vib(8);
    this._syncAll();
    this._maybeBotTurn();
  }

  // ---------- Bot turn ----------
  _maybeBotTurn() {
    const e = this.engine;
    if (!e || e.phase !== 'playing') return;
    if (e.turn !== 'bot') return;
    if (this.busy) return;

    this.busy = true;
    this._renderActionButtons();
    const delay = { easy: 650, normal: 500, hard: 350 }[this.settings.difficulty] ?? 500;
    this.time.delayedCall(delay + Math.random() * 250, () => {
      this._executeBotAction();
    });
  }

  _executeBotAction() {
    const e = this.engine;
    if (!e || e.phase !== 'playing' || e.turn !== 'bot') { this.busy = false; return; }

    const action = chooseBotAction(e, this.settings.difficulty || 'normal');
    if (!action) {
      // Fallback: if bot is attacker and all beaten, done; if defender and can't defend, take
      if (e.attacker === 'bot' && allBeaten(e) && e.table.length > 0) {
        attackerDone(e, 'bot');
        sfxCard();
      } else if (e.attacker === 'player' && unbeatenPairs(e).length > 0) {
        defenderTake(e, 'bot');
        sfxTake();
      } else {
        // stuck safety: try to end bout
        if (e.attacker === 'bot' && e.table.length > 0 && allBeaten(e)) attackerDone(e, 'bot');
      }
      this.busy = false;
      this._syncAll();
      if (e.phase === 'playing' && e.turn === 'bot') this._maybeBotTurn();
      return;
    }

    if (action.type === 'attack') {
      const res = playAttack(e, 'bot', action.cardId);
      if (res.ok) { sfxPlace(); }
    } else if (action.type === 'defend') {
      const res = playDefend(e, 'bot', action.cardId);
      if (res.ok) {
        sfxBeat();
        // If player attacked and bot beat and player has no more throws, auto-end
        if (res.autoEnd === 'defended') {
          // need to close bout as defended (attacker is player)
          this.busy = false;
          this._syncAll();
          this.time.delayedCall(400, () => {
            if (e.phase !== 'playing') return;
            if (allBeaten(e) && e.turn === 'player') {
              // player can throw more or press Бито; but if no legal attacks, auto-done
              if (legalAttacks(e, 'player').length === 0) {
                attackerDone(e, 'player');
                sfxCard();
                this._syncAll();
                this._maybeBotTurn();
              } else {
                this._syncAll(); // let player decide
              }
            } else {
              this._syncAll();
              this._maybeBotTurn();
            }
          });
          return;
        }
      }
    } else if (action.type === 'done') {
      if (allBeaten(e)) { attackerDone(e, 'bot'); sfxCard(); }
    } else if (action.type === 'take') {
      defenderTake(e, 'bot');
      sfxTake();
    }

    this.busy = false;
    this._syncAll();

    // Chain bot actions (e.g. bot defends then player throws? no, turn switches)
    if (e.phase === 'playing' && e.turn === 'bot') {
      // Bot may need to continue (e.g. after defending it becomes attacker's turn? no)
      // Or after throwing in and player took (simplified) etc.
      this._maybeBotTurn();
    }
  }

  // ---------- End game ----------
  _checkEnd() {
    const e = this.engine;
    if (!e || e.phase !== 'gameOver' || this.resultRecorded) return;
    this.resultRecorded = true;
    const durationSec = Math.max(1, Math.round((Date.now() - this.gameStartMs) / 1000));
    const result = e.winner === 'player' ? 'win' : e.winner === 'bot' ? 'loss' : 'draw';
    const stats = recordResult(result, durationSec);
    const app = this.registry.get('app');
    if (app) { app.stats = stats; app.lastResult = { result, durationSec, at: Date.now() }; }

    this.time.delayedCall(350, () => {
      if (result === 'win') { sfxWin(); this._burst(this.w / 2, this.h / 2, 0xf2c14e); }
      else if (result === 'loss') { sfxLose(); }
      else { sfxCard(); }
      this._vib(result === 'win' ? [20, 40, 30] : [30]);
      this._showEndOverlay();
    });
  }

  _showEndOverlay() {
    if (this.endOverlay) return;
    const e = this.engine;
    if (e.phase !== 'gameOver') return;

    const w = this.w, h = this.h;
    const cont = this.add.container(0, 0).setDepth(400);
    const overlay = this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.55).setInteractive();
    const panel = this.add.graphics();
    const pw = w - 120, ph = 420;
    const px = (w - pw) / 2, py = (h - ph) / 2 - 20;
    panel.fillStyle(0x103d20, 0.97);
    panel.fillRoundedRect(px, py, pw, ph, 26);
    panel.lineStyle(3, e.winner === 'player' ? 0xf2c14e : 0x9fb8a6, 1);
    panel.strokeRoundedRect(px, py, pw, ph, 26);

    const title = this.add.text(w / 2, py + 70, this._resultMessage(), {
      fontFamily: 'Georgia, serif', fontSize: '44px', color: '#fff3cc', align: 'center',
      wordWrap: { width: pw - 60 }
    }).setOrigin(0.5);

    const durationSec = Math.max(1, Math.round((Date.now() - this.gameStartMs) / 1000));
    const statsLine = e.winner === 'player'
      ? `Время: ${durationSec} сек.  •  Карт побито: ${e.stats.cardsBeatenByPlayer}`
      : e.winner === 'bot'
        ? `Бот оставил вас с ${e.hands.player.length} карт(ой).`
        : `Оба вышли без карт. Редкий случай!`;

    const sub = this.add.text(w / 2, py + 150, statsLine, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '24px', color: '#d8ebdc',
      align: 'center', wordWrap: { width: pw - 60 }
    }).setOrigin(0.5);

    const app = this.registry.get('app');
    const st = app?.stats || {};
    const score = this.add.text(w / 2, py + 210, `Счёт: ${st.wins || 0} побед / ${st.losses || 0} поражений`, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '24px', color: '#f2c14e'
    }).setOrigin(0.5);

    // Buttons
    const again = this._makeModalButton(w / 2, py + 290, 'btn_primary', 'Ещё партия', () => {
      this._hideEndOverlay();
      this.startNewGame();
    }, { fontSize: '34px', color: '#3a2500' });
    const menu = this._makeModalButton(w / 2, py + 365, 'btn_secondary', 'В меню', () => {
      this.scene.start('Menu');
    }, { fontSize: '26px', color: '#f3fff6' });

    cont.add([overlay, panel, title, sub, score, again.img, again.txt, menu.img, menu.txt]);
    this.endOverlay = cont;
  }

  _makeModalButton(x, y, texture, label, onClick, style) {
    const img = this.add.image(x, y, texture).setInteractive({ useHandCursor: true });
    const txt = this.add.text(x, y, label, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif',
      fontSize: style.fontSize || '28px',
      color: style.color || '#fff',
    }).setOrigin(0.5);
    img.on('pointerdown', () => { sfxClick(); onClick(); });
    img.on('pointerover', () => img.setScale(1.03));
    img.on('pointerout', () => img.setScale(1));
    return { img, txt };
  }

  _hideEndOverlay() {
    if (this.endOverlay) { this.endOverlay.destroy(true); this.endOverlay = null; }
  }

  // ---------- Misc UX ----------
  _toast(msg) {
    if (!msg) return;
    const t = this.add.text(this.w / 2, this.h / 2 + 180, msg, {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '24px', color: '#fff8e7',
      backgroundColor: '#8a2a20', padding: { x: 16, y: 10 }, align: 'center',
      wordWrap: { width: this.w - 140 }
    }).setOrigin(0.5).setDepth(600).setAlpha(0);
    this.tweens.add({
      targets: t, alpha: 1, duration: 120, yoyo: true, hold: 1200, onComplete: () => t.destroy()
    });
  }

  _shakeHint() {
    sfxError();
    this._vib(10);
    this.cameras.main.shake(120, 0.003);
  }

  _vib(pattern) {
    if (!this.settings.vibration) return;
    vibrate(pattern);
  }

  _burst(x, y, color) {
    for (let i = 0; i < 18; i++) {
      const p = this.add.image(x, y, 'particle').setTint(color).setScale(0.6 + Math.random() * 0.6).setDepth(450);
      const ang = Math.random() * Math.PI * 2;
      const dist = 60 + Math.random() * 180;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist - 60,
        alpha: 0,
        duration: 700 + Math.random() * 400,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy()
      });
    }
  }

  _confirmToMenu() {
    if (this.engine?.phase === 'gameOver') { this.scene.start('Menu'); return; }
    // quick confirm
    const w = this.w, h = this.h;
    this.modal.removeAll(true);
    this.modal.setVisible(true).setDepth(500);
    const overlay = this.add.rectangle(w / 2, h / 2, w, h, 0x000000, 0.55).setInteractive();
    const panel = this.add.graphics();
    panel.fillStyle(0x103d20, 0.98);
    panel.fillRoundedRect(110, h / 2 - 140, w - 220, 280, 22);
    panel.lineStyle(2, 0xf2c14e, 0.9);
    panel.strokeRoundedRect(110, h / 2 - 140, w - 220, 280, 22);
    const title = this.add.text(w / 2, h / 2 - 70, 'Выйти в меню?', {
      fontFamily: 'Georgia, serif', fontSize: '40px', color: '#fff3cc'
    }).setOrigin(0.5);
    const sub = this.add.text(w / 2, h / 2 - 20, 'Текущая партия будет потеряна.', {
      fontFamily: 'Trebuchet MS, Arial, sans-serif', fontSize: '22px', color: '#d8ebdc'
    }).setOrigin(0.5);

    const yes = this._makeModalButton(w / 2 - 110, h / 2 + 70, 'btn_small', 'Выйти', () => {
      this.modal.setVisible(false); this.modal.removeAll(true);
      this.scene.start('Menu');
    }, { fontSize: '24px', color: '#fff0ee' });
    yes.img.setTexture('btn_danger');
    const no = this._makeModalButton(w / 2 + 110, h / 2 + 70, 'btn_small', 'Остаться', () => {
      this.modal.setVisible(false); this.modal.removeAll(true);
    }, { fontSize: '24px', color: '#f3fff6' });

    this.modal.add([overlay, panel, title, sub, yes.img, yes.txt, no.img, no.txt]);
  }
}

function cardHScaled(scale) { return 154 * scale; }
