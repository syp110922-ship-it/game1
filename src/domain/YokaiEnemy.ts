import { INK_PALETTE } from '../config/InkPalette';
import { PixelAssetRegistry } from '../core/PixelAssetRegistry';

/**
 * Cute-yet-eerie Black Ink Blob Yokai Monster (`sprite_yokai_ink.png`).
 * Crawls smoothly toward the Altar Center Seal, wobbling with 16-bit squash-and-stretch,
 * flashing crisp white on hit, taking knockback, and exploding into neon Soul Wisps when slain!
 */
export class YokaiEnemy {
  public radius = 21;
  public vx = 0;
  public vy = 0;
  public knockVx = 0;
  public knockVy = 0;
  public hitFlashTimer = 0;
  public burnTimer = 0;
  public squashX = 1.0;
  public squashY = 1.0;
  private hopPhase = Math.random() * Math.PI * 2;
  public hitCooldown = 0;

  public hp: number;

  constructor(
    public x: number,
    public y: number,
    public maxHp: number,
    public speed: number,
    public isBigBrute = false
  ) {
    this.hp = maxHp;
    if (isBigBrute) {
      this.radius = 30;
    }
  }

  public takeHit(damage: number, pushX: number, pushY: number, ignite = false): boolean {
    this.hp -= damage;
    this.hitFlashTimer = 0.11;
    this.squashX = 1.38;
    this.squashY = 0.68;
    this.knockVx = pushX;
    this.knockVy = pushY;
    if (ignite) {
      this.burnTimer = Math.max(this.burnTimer, 3.0);
    }
    return this.hp <= 0;
  }

  public update(
    simDt: number,
    targetX: number,
    targetY: number,
    bounds: { left: number; right: number; top: number; bottom: number }
  ): { diedFromBurn: boolean; reachedSeal: boolean } {
    this.hitCooldown = Math.max(0, this.hitCooldown - simDt);
    this.hitFlashTimer = Math.max(0, this.hitFlashTimer - simDt);

    // Recover elastic squash & stretch
    this.squashX += (1.0 - this.squashX) * Math.min(1, simDt * 14);
    this.squashY += (1.0 - this.squashY) * Math.min(1, simDt * 14);

    if (this.burnTimer > 0) {
      this.burnTimer -= simDt;
      this.hp -= 9 * simDt;
      if (this.hp <= 0) {
        return { diedFromBurn: true, reachedSeal: false };
      }
    }

    this.hopPhase += simDt * 7.5;

    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));

    this.vx = (dx / dist) * this.speed;
    this.vy = (dy / dist) * this.speed;

    this.x += (this.vx + this.knockVx) * simDt;
    this.y += (this.vy + this.knockVy) * simDt;

    this.knockVx *= Math.pow(0.04, simDt);
    this.knockVy *= Math.pow(0.04, simDt);

    // Keep inside altar arena
    this.x = Math.max(bounds.left + this.radius, Math.min(bounds.right - this.radius, this.x));
    this.y = Math.max(bounds.top + this.radius, Math.min(bounds.bottom - this.radius, this.y));

    const reachedSeal = dist < this.radius + 20;
    return { diedFromBurn: false, reachedSeal };
  }

  public render(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry): void {
    const sprite = assets.get('yokaiInk');
    const hopOffset = Math.round(Math.abs(Math.sin(this.hopPhase)) * -4);
    const baseSize = Math.round(this.radius * 2.25);

    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y) + hopOffset);

    // Subtle ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(-Math.round(this.radius * 0.7), this.radius - hopOffset - 3, Math.round(this.radius * 1.4), 5);

    ctx.scale(this.squashX, this.squashY);

    if (sprite) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(sprite, -Math.round(baseSize * 0.5), -Math.round(baseSize * 0.5), baseSize, baseSize);
    }

    // Crisp 16-bit White Hit Flash overlay
    if (this.hitFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.fillRect(-this.radius + 3, -this.radius + 3, (this.radius - 3) * 2, (this.radius - 3) * 2);
    } else if (this.burnTimer > 0) {
      ctx.strokeStyle = INK_PALETTE.VERMILION_FIRE;
      ctx.lineWidth = 2;
      ctx.strokeRect(-this.radius, -this.radius, this.radius * 2, this.radius * 2);
    }

    ctx.restore();

    // Minimalist pixel HP bar only when damaged
    if (this.hp < this.maxHp) {
      const bw = this.isBigBrute ? 40 : 28;
      const bx = Math.round(this.x - bw * 0.5);
      const by = Math.round(this.y - this.radius - 10);
      ctx.fillStyle = '#0D0E12';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
      ctx.fillStyle = INK_PALETTE.DANGER_CRIMSON;
      ctx.fillRect(bx, by, Math.max(2, Math.round(bw * (this.hp / this.maxHp))), 4);
    }
  }
}
