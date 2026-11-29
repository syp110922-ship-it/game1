import { INK_PALETTE } from '../config/InkPalette';

/**
 * Glowing Emerald/Cyan Soul Wisp dropped when a Yokai explodes.
 * Pops outward with juicy burst physics, then magnetizes straight into the mouth
 * of the Exorcist's Glass Gourd on the left side of the desk!
 */
export class WispDrop {
  public vx: number;
  public vy: number;
  private age = 0;

  constructor(
    public x: number,
    public y: number,
    public readonly value = 3
  ) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 90 + Math.random() * 140;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed - 40;
  }

  public update(simDt: number, gourdMouthX: number, gourdMouthY: number): boolean {
    this.age += simDt;

    if (this.age < 0.28) {
      // Initial scatter pop
      this.x += this.vx * simDt;
      this.y += this.vy * simDt;
      this.vx *= 0.88;
      this.vy *= 0.88;
      return false;
    }

    // Strong vacuum magnet pull into the Soul Gourd!
    const dx = gourdMouthX - this.x;
    const dy = gourdMouthY - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 18) {
      return true; // Collected!
    }

    const pullSpeed = 420 + (this.age - 0.28) * 680;
    this.x += (dx / dist) * pullSpeed * simDt;
    this.y += (dy / dist) * pullSpeed * simDt;
    return false;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    const px = Math.round(this.x);
    const py = Math.round(this.y);
    ctx.save();
    ctx.fillStyle = INK_PALETTE.WISP_EMERALD;
    ctx.fillRect(px - 4, py - 4, 8, 8);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(px - 2, py - 2, 4, 4);
    ctx.restore();
  }
}

/**
 * Piercing Pixel Shuriken fired in 4 directions whenever a Soul Orb spins a Pinwheel Peg!
 */
export class ShurikenProjectile {
  private life = 1.1;
  private spin = 0;
  public readonly hitIds = new Set<object>();

  constructor(
    public x: number,
    public y: number,
    public vx: number,
    public vy: number,
    public damage = 11
  ) {}

  public update(simDt: number): boolean {
    this.life -= simDt;
    this.spin += simDt * 22;
    this.x += this.vx * simDt;
    this.y += this.vy * simDt;
    return this.life > 0;
  }

  public render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));
    ctx.rotate(this.spin);
    ctx.fillStyle = INK_PALETTE.THUNDER_GOLD;
    ctx.fillRect(-7, -2, 14, 4);
    ctx.fillRect(-2, -7, 4, 14);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-2, -2, 4, 4);
    ctx.restore();
  }
}
