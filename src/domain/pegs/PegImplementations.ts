import { INK_PALETTE } from '../../config/InkPalette';
import { PixelSpriteKey } from '../../core/PixelAssetRegistry';
import { PegKind } from '../AltarWallet';
import { ShurikenProjectile } from '../WispDrop';
import { SoulOrb } from '../SoulOrb';
import { BasePeg, PegCollisionContext } from './BasePeg';

export class BronzeBellPeg extends BasePeg {
  constructor(slotIndex: number, x: number, y: number) {
    super('bell', slotIndex, x, y);
  }

  public get spriteKey(): PixelSpriteKey {
    return 'pegBell';
  }

  public get accentColor(): string {
    return INK_PALETTE.THUNDER_GOLD;
  }

  public onOrbHit({ orb, enemies, spawnShockRing }: PegCollisionContext): void {
    // Boost orb velocity & emit an AoE sonic wave that blasts nearby Yokai!
    orb.vx *= 1.18;
    orb.vy *= 1.18;
    const blastRadius = 115 * this.levelScale;
    spawnShockRing(this.x, this.y, blastRadius, INK_PALETTE.THUNDER_GOLD);

    const aoeDmg = Math.round(10 + orb.combo * 2.5);
    for (const enemy of enemies) {
      const dx = enemy.x - this.x;
      const dy = enemy.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= blastRadius + enemy.radius) {
        const nx = dist > 1 ? dx / dist : 0;
        const ny = dist > 1 ? dy / dist : -1;
        enemy.takeHit(aoeDmg, nx * 160, ny * 160, orb.fireTimer > 0);
      }
    }
  }
}

export class FireBrazierPeg extends BasePeg {
  constructor(slotIndex: number, x: number, y: number) {
    super('brazier', slotIndex, x, y);
  }

  public get spriteKey(): PixelSpriteKey {
    return 'pegBrazier';
  }

  public get accentColor(): string {
    return INK_PALETTE.VERMILION_FIRE;
  }

  public onOrbHit({ orb, spawnShockRing }: PegCollisionContext): void {
    orb.igniteFire(6.0);
    spawnShockRing(this.x, this.y, 75, INK_PALETTE.VERMILION_FIRE);
  }
}

export class TwinMirrorPeg extends BasePeg {
  private cloneCooldown = 0;

  constructor(slotIndex: number, x: number, y: number) {
    super('mirror', slotIndex, x, y);
  }

  public get spriteKey(): PixelSpriteKey {
    return 'pegMirror';
  }

  public get accentColor(): string {
    return INK_PALETTE.CLONE_VIOLET;
  }

  public override update(simDt: number): void {
    super.update(simDt);
    this.cloneCooldown = Math.max(0, this.cloneCooldown - simDt);
  }

  public onOrbHit({ orb, allOrbs, spawnShockRing }: PegCollisionContext): void {
    spawnShockRing(this.x, this.y, 70, INK_PALETTE.CLONE_VIOLET);

    // Cap total orbs on screen at 14 so chaos stays silky-smooth!
    if (this.cloneCooldown <= 0 && allOrbs.length < 14) {
      this.cloneCooldown = 0.45;
      const spd = Math.max(320, Math.hypot(orb.vx, orb.vy));
      const baseAngle = Math.atan2(orb.vy, orb.vx) + (Math.random() > 0.5 ? 0.65 : -0.65);
      const clone = new SoulOrb(
        this.x + Math.cos(baseAngle) * 28,
        this.y + Math.sin(baseAngle) * 28,
        Math.cos(baseAngle) * spd,
        Math.sin(baseAngle) * spd,
        true
      );
      clone.combo = orb.combo;
      if (orb.fireTimer > 0) clone.igniteFire(orb.fireTimer);
      allOrbs.push(clone);
    }
  }
}

export class PinwheelPeg extends BasePeg {
  constructor(slotIndex: number, x: number, y: number) {
    super('pinwheel', slotIndex, x, y);
  }

  public get spriteKey(): PixelSpriteKey {
    return 'pegPinwheel';
  }

  public get accentColor(): string {
    return INK_PALETTE.SPIRIT_CYAN;
  }

  public onOrbHit({ orb, shurikens }: PegCollisionContext): void {
    this.spinSpeed = 18;
    const count = 4;
    const offset = this.angleRad;
    const dmg = Math.round(9 + orb.combo * 2);
    for (let i = 0; i < count; i++) {
      const a = offset + (i * Math.PI * 2) / count;
      shurikens.push(
        new ShurikenProjectile(
          this.x + Math.cos(a) * 20,
          this.y + Math.sin(a) * 20,
          Math.cos(a) * 460,
          Math.sin(a) * 460,
          dmg
        )
      );
    }
  }
}

export class PegFactory {
  public static create(kind: PegKind, slotIndex: number, x: number, y: number): BasePeg {
    switch (kind) {
      case 'bell':
        return new BronzeBellPeg(slotIndex, x, y);
      case 'brazier':
        return new FireBrazierPeg(slotIndex, x, y);
      case 'mirror':
        return new TwinMirrorPeg(slotIndex, x, y);
      case 'pinwheel':
        return new PinwheelPeg(slotIndex, x, y);
    }
  }
}
