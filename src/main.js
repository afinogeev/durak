import { GAME_W, GAME_H } from './config.js';
import { BootScene } from './scenes/BootScene.js';
import { MenuScene } from './scenes/MenuScene.js';
import { GameScene } from './scenes/GameScene.js';
import { loadState } from './ui/storage.js';

// Register service worker for PWA/offline in browsers (skip inside native Capacitor WebView where assets are bundled)
const isNativeApp = typeof window.Capacitor !== 'undefined' && window.Capacitor?.isNativePlatform?.();
if (!isNativeApp && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    const swUrl = new URL('../sw.js', import.meta.url);
    navigator.serviceWorker.register(swUrl).catch(() => {});
  });
}

const appState = loadState();

const config = {
  type: Phaser.AUTO,
  parent: 'game-root',
  backgroundColor: '#145226',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_W,
    height: GAME_H,
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
  },
  dom: { createContainer: false },
  scene: [BootScene, MenuScene, GameScene],
};

const game = new Phaser.Game(config);
game.registry.set('app', appState);
game.registry.set('sfxEnabled', appState.settings.sound);
game.registry.set('vibEnabled', appState.settings.vibration);

// Expose for debugging / mini-app bridges
window.__durak = { game, version: '1.0.0' };
