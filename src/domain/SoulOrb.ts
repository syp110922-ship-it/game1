import { INK_PALETTE } from '../config/InkPalette';
import { PixelAssetRegistry } from '../core/PixelAssetRegistry';

export type OrbElement = 'spirit' | 'fire' | 'clone';

interface TrailNode {
  x: number;
  y: number;
}

/**
 * Heavy Spirit-Iron Pinball Sphere (`SoulOrb`).
 * Bounces elastically off Altar walls, Pegs, and Yokai monsters!
 * Gains velocity, combo multiplier, and elemental infusions (Vermilion Fire / Phantom Clone) on Peg hits.
 */
export class SoulOrb {
  public radius = 15;
  public combo = 0;
  public element: OrbElement = 'spirit';
  public fireTimer = 0;
  public isPhantomClone = false;
  public remainingLifeSec = 999; // Phantom clones last ~6.5s so screen doesn't lag forever
  public baseDamage = 12;

  private readonly trail: TrailNode[] = [];
  private trailAccum = 0;

  constructor(
    public x: number,
    public y: number,
    public vx: number,
    public vy: number,
    isClone = false
  ) {
    this.isPhantomClone = isClone;
    if (isClone) {
      this.element = 'clone';
      this.radius = 12;
      this.remainingLifeSec = 6.5;
      this.baseDamage = 9;
    }
  }

  public igniteFire(duration = 5.5): void {
    this.fireTimer = Math.max(this.fireTimer, duration);
    this.element = 'fire';
  }

  public getEffectiveDamage(): number {
    const comboMult = 1 + Math.min(3.5, this.combo * 0.14);
    const fireMult = this.fireTimer > 0 ? 1.55 : 1.0;
    return Math.round(this.baseDamage * comboMult * fireMult);
  }

  public update(simDt: number, bounds: { left: number; right: number; top: number; bottom: number }): boolean {
    if (this.isPhantomClone) {
      this.remainingLifeSec -= simDt;
      if (this.remainingLifeSec <= 0) return false;
    }

    if (this.fireTimer > 0) {
      this.fireTimer = Math.max(0, this.fireTimer - simDt);
      if (this.fireTimer <= 0) {
        this.element = this.isPhantomClone ? 'clone' : 'spirit';
      }
    }

    // Subtle pinball gravity + minimum lively speed floor so orbs NEVER feel sluggish!
    this.vy += 95 * simDt;

    const spd = Math.hypot(this.vx, this.vy);
    const minSpd = 250;
    const maxSpd = 680;
    if (spd > 1 && spd < minSpd) {
      const scale = minSpd / spd;
      this.vx *= scale;
      this.vy *= scale;
    } else if (spd > maxSpd) {
      const scale = maxSpd / spd;
      this.vx *= scale;
      this.vy *= scale;
    }

    this.x += this.vx * simDt;
    this.y += this.vy * simDt;

    // Crisp wall bounces inside the Altar stone frame
    if (this.x - this.radius < bounds.left) {
      this.x = bounds.left + this.radius;
      this.vx = Math.abs(this.vx);
    } else if (this.x + this.radius > bounds.right) {
      this.x = bounds.right - this.radius;
      this.vx = -Math.abs(this.vx);
    }

    if (this.y - this.radius < bounds.top) {
      this.y = bounds.top + this.radius;
      this.vy = Math.abs(this.vy);
    } else if (this.y + this.radius > bounds.bottom) {
      // Bottom altar rebound rail bounces it back into the fray (and resets combo slightly)
      this.y = bounds.bottom - this.radius;
      this.vy = -Math.max(330, Math.abs(this.vy) * 0.96);
      this.vx += (Math.random() - 0.5) * 70;
      this.combo = Math.floor(this.combo * 0.5);
    }

    this.trailAccum += simDt;
    if (this.trailAccum >= 0.018) {
      this.trailAccum = 0;
      this.trail.unshift({ x: this.x, y: this.y });
      if (this.trail.length > 9) this.trail.pop();
    }

    return true;
  }

  public render(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry): void {
    const trailColor =
      this.fireTimer > 0
        ? INK_PALETTE.VERMILION_FIRE
        : this.isPhantomClone
          ? INK_PALETTE.CLONE_VIOLET
          : INK_PALETTE.SPIRIT_CYAN;

    // 1. Pixel-stepped Neon Comet Tail
    ctx.save();
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const t = this.trail[i];
      const ratio = 1 - i / this.trail.length;
      const size = Math.max(4, Math.round(this.radius * 1.2 * ratio));
      ctx.globalAlpha = ratio * 0.48;
      ctx.fillStyle = trailColor;
      ctx.fillRect(Math.round(t.x - size * 0.5), Math.round(t.y - size * 0.5), size, size);
    }
    ctx.restore();

    // 2. Crisp Pixel Sprite
    const sprite = assets.get('soulOrb');
    const drawD = Math.round(this.radius * 2.3);

    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));

    if (sprite) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, -Math.round(drawD * 0.5), -Math.round(drawD * 0.5), drawD, drawD);
    }

    // Elemental pixel aura ring when ignited or cloned
    if (this.fireTimer > 0 || this.isPhantomClone) {
      ctx.strokeStyle = trailColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(-this.radius, -this.radius, this.radius * 2, this.radius * 2);
    }

    ctx.restore();
  }
}
