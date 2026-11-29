import { INK_PALETTE } from '../config/InkPalette';
import { PixelAssetRegistry } from '../core/PixelAssetRegistry';
import { AltarWallet, PegKind } from '../domain/AltarWallet';
import { PEG_METADATA } from '../domain/pegs/BasePeg';

/**
 * Left-side Diegetic Soul Gourd Bottle (`sprite_soul_gourd.png`).
 * Shows glowing emerald/cyan wisps physically rising inside the glass belly!
 * No generic resource top-bar — hovering shows a crisp paper talisman slip only if inspected.
 */
export class SoulGourdVessel {
  public x = 70;
  public y = 360;
  public width = 94;
  public height = 186;
  private popScale = 1.0;
  private waveTick = 0;

  constructor(private readonly wallet: AltarWallet) {}

  public layout(boardLeftX: number, centerY: number): void {
    this.width = Math.min(104, Math.max(72, boardLeftX - 28));
    this.height = Math.round(this.width * 1.9);
    this.x = Math.round(boardLeftX * 0.5);
    this.y = Math.round(centerY + 20);
  }

  public getMouthPosition(): { x: number; y: number } {
    return { x: this.x, y: Math.round(this.y - this.height * 0.38) };
  }

  public pulseCollect(): void {
    this.popScale = 1.16;
  }

  public contains(px: number, py: number): boolean {
    return (
      Math.abs(px - this.x) <= this.width * 0.55 &&
      Math.abs(py - this.y) <= this.height * 0.52
    );
  }

  public update(realDt: number): void {
    this.waveTick += realDt * 4;
    this.popScale += (1.0 - this.popScale) * Math.min(1, realDt * 14);
  }

  public render(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry, hovered: boolean): void {
    const sprite = assets.get('soulGourd');
    const fill = this.wallet.getGourdFillRatio();

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.popScale, this.popScale);

    // Draw rising neon emerald/cyan spirit liquid behind/inside the lower belly of the gourd!
    const bellyW = Math.round(this.width * 0.64);
    const bellyMaxH = Math.round(this.height * 0.48);
    const fluidH = Math.max(6, Math.round(bellyMaxH * fill));
    const bellyBottomY = Math.round(this.height * 0.44);

    if (sprite) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sprite,
        -Math.round(this.width * 0.5),
        -Math.round(this.height * 0.5),
        this.width,
        this.height
      );
    }

    // Additive/bright pixel spirit fill overlay inside lower gourd bulb
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = fill >= 1.0 ? INK_PALETTE.THUNDER_GOLD : INK_PALETTE.WISP_EMERALD;
    const fx = -Math.round(bellyW * 0.5);
    const fy = bellyBottomY - fluidH;
    ctx.fillRect(fx + 6, fy, bellyW - 12, fluidH - 4);

    // Sparkling pixel wisps dancing at meniscus
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#FFFFFF';
    const sparkX = Math.round(Math.sin(this.waveTick) * (bellyW * 0.25));
    ctx.fillRect(sparkX - 2, fy - 2, 4, 4);

    ctx.restore();

    // Talisman cord fill tag right beneath gourd (clean 16-bit stamp, only bright when full or hovered)
    if (hovered || fill >= 1.0) {
      ctx.save();
      const tagY = Math.round(this.y + this.height * 0.54);
      ctx.fillStyle = '#181514';
      ctx.strokeStyle = fill >= 1.0 ? INK_PALETTE.THUNDER_GOLD : INK_PALETTE.WISP_EMERALD;
      ctx.lineWidth = 2;
      ctx.fillRect(this.x - 46, tagY, 92, 24);
      ctx.strokeRect(this.x - 46, tagY, 92, 24);

      ctx.fillStyle = fill >= 1.0 ? INK_PALETTE.THUNDER_GOLD : '#E8F8F2';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        fill >= 1.0 ? '호리병 만충!' : `혼불 ${this.wallet.soulWisps}/${this.wallet.nextOmikujiCost}`,
        this.x,
        tagY + 16
      );
      ctx.restore();
    }
  }
}

/**
 * Right-side Diegetic Wooden Omikuji Fortune Shaker (`sprite_gourd_omikuji.png`)
 * + Pending Peg Tokens waiting on the desk to be dragged onto the Altar!
 */
export class OmikujiShaker {
  public x = 1180;
  public y = 250;
  public width = 92;
  public height = 148;
  private shakeTimer = 0;

  public tokenSlots: Array<{ kind: PegKind; index: number; x: number; y: number; r: number }> = [];

  constructor(private readonly wallet: AltarWallet) {}

  public layout(boardRightX: number, viewportW: number, centerY: number): void {
    const rightSpace = viewportW - boardRightX;
    this.width = Math.min(96, Math.max(68, rightSpace - 30));
    this.height = Math.round(this.width * 1.55);
    this.x = Math.round(boardRightX + rightSpace * 0.5);
    this.y = Math.round(centerY - 95);

    this.rebuildTokenSlots(centerY);
  }

  public rebuildTokenSlots(centerY: number): void {
    const startY = Math.round(centerY + 26);
    this.tokenSlots = this.wallet.pendingPegs.map((kind, idx) => ({
      kind,
      index: idx,
      x: this.x,
      y: startY + idx * 62,
      r: 25,
    }));
  }

  public triggerShakeAnim(): void {
    this.shakeTimer = 0.35;
  }

  public isOverShaker(px: number, py: number): boolean {
    return (
      Math.abs(px - this.x) <= this.width * 0.58 &&
      Math.abs(py - this.y) <= this.height * 0.55
    );
  }

  public getTokenAt(px: number, py: number): { kind: PegKind; index: number } | null {
    for (const slot of this.tokenSlots) {
      if (Math.hypot(px - slot.x, py - slot.y) <= slot.r + 6) {
        return { kind: slot.kind, index: slot.index };
      }
    }
    return null;
  }

  public update(realDt: number, centerY: number): void {
    this.shakeTimer = Math.max(0, this.shakeTimer - realDt);
    this.rebuildTokenSlots(centerY);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    assets: PixelAssetRegistry,
    pulseTime: number,
    hoveredShaker: boolean
  ): void {
    const sprite = assets.get('omikujiBox');
    const ready = this.wallet.canDrawOmikuji();

    ctx.save();
    let offsetX = 0;
    let rot = 0;
    if (this.shakeTimer > 0) {
      offsetX = Math.sin(this.shakeTimer * 55) * 6;
      rot = Math.sin(this.shakeTimer * 45) * 0.14;
    } else if (ready) {
      // Excited idle jiggle when player has enough Soul Wisps to shake out a new Peg!
      rot = Math.sin(pulseTime * 8) * 0.05;
    }

    ctx.translate(this.x + offsetX, this.y);
    ctx.rotate(rot);

    if (ready) {
      ctx.strokeStyle = INK_PALETTE.THUNDER_GOLD;
      ctx.lineWidth = 3;
      ctx.strokeRect(
        -Math.round(this.width * 0.52),
        -Math.round(this.height * 0.52),
        Math.round(this.width * 1.04),
        Math.round(this.height * 1.04)
      );
    }

    if (sprite) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(
        sprite,
        -Math.round(this.width * 0.5),
        -Math.round(this.height * 0.5),
        this.width,
        this.height
      );
    }
    ctx.restore();

    if (ready || hoveredShaker) {
      ctx.save();
      const labelY = Math.round(this.y - this.height * 0.58);
      ctx.fillStyle = '#181412';
      ctx.strokeStyle = ready ? INK_PALETTE.THUNDER_GOLD : '#5C5349';
      ctx.lineWidth = 2;
      ctx.fillRect(this.x - 48, labelY - 20, 96, 22);
      ctx.strokeRect(this.x - 48, labelY - 20, 96, 22);

      ctx.fillStyle = ready ? INK_PALETTE.THUNDER_GOLD : '#B8B0A4';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(ready ? '클릭: 점괘 뽑기!' : `점괘 (${this.wallet.nextOmikujiCost}혼)`, this.x, labelY - 5);
      ctx.restore();
    }

    // Render Drawn Peg Tokens waiting to be dragged & staked onto the Altar!
    for (const slot of this.tokenSlots) {
      const meta = PEG_METADATA[slot.kind];
      const pegSprite = assets.get(meta.spriteKey);

      ctx.save();
      ctx.translate(slot.x, slot.y);

      // Paper Talisman backing slip
      ctx.fillStyle = '#211D1A';
      ctx.strokeStyle = INK_PALETTE.SPIRIT_CYAN;
      ctx.lineWidth = 2;
      ctx.fillRect(-26, -26, 52, 52);
      ctx.strokeRect(-26, -26, 52, 52);

      if (pegSprite) {
        ctx.imageSmoothingEnabled = false;
        const s = 40;
        const aspect = pegSprite.width / Math.max(1, pegSprite.height);
        const dw = aspect >= 1 ? s : Math.round(s * aspect);
        const dh = aspect >= 1 ? Math.round(s / aspect) : s;
        ctx.drawImage(pegSprite, -Math.round(dw * 0.5), -Math.round(dh * 0.5), dw, dh);
      }

      ctx.restore();
    }
  }
}
