import { PixelAssetRegistry, PixelSpriteKey } from '../../core/PixelAssetRegistry';
import { PegKind } from '../AltarWallet';
import { ShurikenProjectile } from '../WispDrop';
import { SoulOrb } from '../SoulOrb';
import { YokaiEnemy } from '../YokaiEnemy';

export interface PegCollisionContext {
  orb: SoulOrb;
  allOrbs: SoulOrb[];
  enemies: YokaiEnemy[];
  shurikens: ShurikenProjectile[];
  spawnShockRing: (x: number, y: number, r: number, color: string) => void;
}

export interface PegMetaInfo {
  readonly kind: PegKind;
  readonly nameKo: string;
  readonly spriteKey: PixelSpriteKey;
  readonly shortSynergyKo: string;
}

export const PEG_METADATA: Record<PegKind, PegMetaInfo> = {
  bell: {
    kind: 'bell',
    nameKo: '청동 퇴마종',
    spriteKey: 'pegBell',
    shortSynergyKo: '타격 시 음파 폭발로 주변 요괴 전체 타격 + 구슬 가속!',
  },
  brazier: {
    kind: 'brazier',
    nameKo: '도깨비 화로',
    spriteKey: 'pegBrazier',
    shortSynergyKo: '불구슬 변이! 화로 2개를 가까이 꽂으면 [화염 결계선] 연결!',
  },
  mirror: {
    kind: 'mirror',
    nameKo: '쌍둥이 팔괘경',
    spriteKey: 'pegMirror',
    shortSynergyKo: '구슬 충돌 시 환영 분신 구슬을 추가 복제 발사!',
  },
  pinwheel: {
    kind: 'pinwheel',
    nameKo: '수리검 풍차',
    spriteKey: 'pegPinwheel',
    shortSynergyKo: '타격마다 회전하며 4방향 관통 황금 수리검 난사!',
  },
};

/**
 * Abstract OOP Base Class for all Talisman Pegs staked into the Altar Sockets.
 * Implements Squash & Stretch bounce juice, Two-Tier Saturation (dormant until hit/synergized),
 * and combinatorial spatial reactions.
 */
export abstract class BasePeg {
  public readonly radius = 24;
  public scaleBounce = 1.0;
  public energizedTimer = 0;
  public hitCooldown = 0;
  public angleRad = 0;
  public spinSpeed = 0;
  public levelScale = 1.0; // Ready for Milestone 2 Inkstone Mega-Peg infusion!

  constructor(
    public readonly kind: PegKind,
    public slotIndex: number,
    public x: number,
    public y: number
  ) {}

  public abstract get spriteKey(): PixelSpriteKey;
  public abstract get accentColor(): string;

  public abstract onOrbHit(ctx: PegCollisionContext): void;

  public triggerBounceJuice(): void {
    this.scaleBounce = 1.42;
    this.energizedTimer = 1.8;
    this.hitCooldown = 0.07;
  }

  public update(simDt: number): void {
    this.hitCooldown = Math.max(0, this.hitCooldown - simDt);
    this.energizedTimer = Math.max(0, this.energizedTimer - simDt);
    this.scaleBounce += (1.0 - this.scaleBounce) * Math.min(1, simDt * 15);

    if (Math.abs(this.spinSpeed) > 0.01) {
      this.angleRad = (this.angleRad + this.spinSpeed * simDt) % (Math.PI * 2);
      this.spinSpeed *= Math.pow(0.25, simDt);
    }
  }

  public render(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry): void {
    const lit = this.energizedTimer > 0;
    const sprite = lit ? assets.get(this.spriteKey) : assets.getDormant(this.spriteKey);
    const baseSize = Math.round(this.radius * 2.25 * this.levelScale);

    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));

    // Ground socket shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.arc(0, 4, this.radius * 0.85, 0, Math.PI * 2);
    ctx.fill();

    if (lit) {
      ctx.strokeStyle = this.accentColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * this.scaleBounce + 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.scale(this.scaleBounce, this.scaleBounce);
    ctx.rotate(this.angleRad);

    if (sprite) {
      ctx.imageSmoothingEnabled = false;
      const aspect = sprite.width / Math.max(1, sprite.height);
      const dw = aspect >= 1 ? baseSize : Math.round(baseSize * aspect);
      const dh = aspect >= 1 ? Math.round(baseSize / aspect) : baseSize;
      ctx.drawImage(sprite, -Math.round(dw * 0.5), -Math.round(dh * 0.5), dw, dh);
    }

    ctx.restore();
  }
}
