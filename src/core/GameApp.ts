import { INK_PALETTE } from '../config/InkPalette';
import { EventBus, SceneId } from './EventBus';
import { PixelAssetRegistry } from './PixelAssetRegistry';
import { TimeController } from './TimeController';
import { AltarWallet } from '../domain/AltarWallet';
import { AltarGameScene } from '../scenes/AltarGameScene';
import { BaseScene } from '../scenes/BaseScene';
import { DeskHubScene } from '../scenes/DeskHubScene';
import { JuiceSystem } from '../systems/JuiceSystem';
import { RetroAudioSynth } from '../systems/RetroAudioSynth';

/**
 * Top-level OOP Pixel-Art Game Application (`GameApp`).
 * Enforces crisp `imageSmoothingEnabled = false` rendering, manages scene transitions
 * between `DeskHubScene` and `AltarGameScene`, and coordinates audio/juice/time subsystems.
 */
export class GameApp {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly events = new EventBus();
  private readonly assets = new PixelAssetRegistry();
  private readonly timeCtrl = new TimeController();
  private readonly wallet = new AltarWallet();
  private readonly juice: JuiceSystem;
  private readonly audio: RetroAudioSynth;

  private readonly scenes = new Map<SceneId, BaseScene>();
  private activeSceneId: SceneId = 'desk_hub';
  private transitionAlpha = 0;

  private viewportW = window.innerWidth;
  private viewportH = window.innerHeight;
  private lastTs = 0;
  private ready = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.ctx.imageSmoothingEnabled = false;

    this.juice = new JuiceSystem(this.events);
    this.audio = new RetroAudioSynth(this.events);

    this.scenes.set('desk_hub', new DeskHubScene(this.wallet, this.events));
    this.scenes.set(
      'altar_game',
      new AltarGameScene(this.wallet, this.timeCtrl, this.juice, this.events)
    );

    this.events.on('scene:switch', ({ to }) => {
      if (this.activeSceneId === to) return;
      this.activeSceneId = to;
      this.transitionAlpha = 0.55;
      this.getActiveScene().layout(this.viewportW, this.viewportH);
    });

    this.bindInputs();
    this.handleResize();
  }

  private getActiveScene(): BaseScene {
    return this.scenes.get(this.activeSceneId)!;
  }

  public async start(): Promise<void> {
    this.renderPixelBootLoader();
    await this.assets.loadAll();
    this.ready = true;
    this.getActiveScene().layout(this.viewportW, this.viewportH);

    this.lastTs = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  private loop(ts: number): void {
    const rawDt = Math.max(0.001, (ts - this.lastTs) / 1000);
    this.lastTs = ts;

    const { simDt, realDt } = this.timeCtrl.tick(rawDt);

    this.juice.update(realDt, simDt);
    this.getActiveScene().update(realDt, simDt);

    if (this.transitionAlpha > 0) {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - realDt * 3.2);
    }

    if (this.ready) {
      this.getActiveScene().render(this.ctx, this.assets);
      if (this.transitionAlpha > 0.01) {
        this.ctx.fillStyle = `rgba(11, 11, 14, ${this.transitionAlpha})`;
        this.ctx.fillRect(0, 0, this.viewportW, this.viewportH);
      }
    } else {
      this.renderPixelBootLoader();
    }

    requestAnimationFrame((next) => this.loop(next));
  }

  private bindInputs(): void {
    window.addEventListener('resize', () => this.handleResize());
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('pointermove', (e) => {
      this.getActiveScene().onPointerMove(e.clientX, e.clientY);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.getActiveScene().onPointerDown(e.clientX, e.clientY, e.button);
    });

    window.addEventListener('pointerup', (e) => {
      this.getActiveScene().onPointerUp(e.clientX, e.clientY);
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') e.preventDefault();
      this.audio.unlock();
      this.getActiveScene().onKeyDown(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.getActiveScene().onKeyUp(e.code);
    });
  }

  private handleResize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewportW = window.innerWidth;
    this.viewportH = window.innerHeight;
    this.canvas.width = Math.floor(this.viewportW * dpr);
    this.canvas.height = Math.floor(this.viewportH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    for (const scene of this.scenes.values()) {
      scene.layout(this.viewportW, this.viewportH);
    }
  }

  private renderPixelBootLoader(): void {
    this.ctx.fillStyle = INK_PALETTE.VOID_INK;
    this.ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    const bw = 180;
    const bx = Math.round((this.viewportW - bw) * 0.5);
    const by = Math.round(this.viewportH * 0.5);

    this.ctx.strokeStyle = '#3A3A46';
    this.ctx.lineWidth = 3;
    this.ctx.strokeRect(bx, by, bw, 18);

    this.ctx.fillStyle = INK_PALETTE.SPIRIT_CYAN;
    this.ctx.fillRect(bx + 4, by + 4, Math.round((bw - 8) * this.assets.getProgress()), 10);
  }
}
