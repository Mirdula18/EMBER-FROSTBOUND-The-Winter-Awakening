import Phaser from 'phaser';
import { HudScene } from './scenes/HudScene';
import { PreloadScene } from './scenes/PreloadScene';
import { SleighScene } from './scenes/SleighScene';
import { TrailScene } from './scenes/TrailScene';

export function makeGameConfig(parent: HTMLElement): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    width: 960,
    height: 540,
    backgroundColor: '#07101d',
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 900 },
        debug: import.meta.env.DEV && window.location.search.includes('debug'),
      },
    },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 960,
      height: 540,
    },
    render: { antialias: true },
    scene: [PreloadScene, TrailScene, SleighScene, HudScene],
  };
}
