import { GameApp } from './core/GameApp';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Missing #game-canvas');
}

const app = new GameApp(canvas);
void app.start();
