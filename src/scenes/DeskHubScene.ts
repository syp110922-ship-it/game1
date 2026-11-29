import { INK_PALETTE } from '../config/InkPalette';
import { EventBus } from '../core/EventBus';
import { PixelAssetRegistry } from '../core/PixelAssetRegistry';
import { AltarWallet } from '../domain/AltarWallet';
import { BaseScene } from './BaseScene';

/**
 * Clean, Atmospheric 16-Bit Indie Main Screen (`DeskHubScene`).
 * Shows the Exorcist's dark wooden desk with flickering candlelight (`bg_desk_hub.png`).
 * Zero clutter: just the glowing Talisman Altar Board in the center of the desk to start/resume exorcism,
 * and the Sealed Night-Parade Scroll beside it (previewing Milestone 3 specialization unlocks!).
 */
export class DeskHubScene extends BaseScene {
  private viewportW = 1280;
  private viewportH = 720;
  private pulse = 0;
  private altarRect = { x: 0, y: 0, w: 300, h: 190 };
  private hoveredAltar = false;

  constructor(
    private readonly wallet: AltarWallet,
    private readonly events: EventBus
  ) {
    super();
  }

  public layout(viewportW: number, viewportH: number): void {
    this.viewportW = viewportW;
    this.viewportH = viewportH;

    const w = Math.min(340, Math.round(viewportW * 0.32));
    const h = Math.round(w * 0.62);
    this.altarRect = {
      x: Math.round(viewportW * 0.5 - w * 0.5),
      y: Math.round(viewportH * 0.52 - h * 0.5),
      w,
      h,
    };
  }

  public update(realDt: number, _simDt: number): void {
    this.pulse += realDt * 3.5;
  }

  public override onPointerMove(px: number, py: number): void {
    const r = this.altarRect;
    this.hoveredAltar = px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }

  public override onPointerDown(px: number, py: number, button: number): void {
    if (button !== 0) return;
    const r = this.altarRect;
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
      this.events.emit('scene:switch', { to: 'altar_game' });
    }
  }

  public render(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry): void {
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = INK_PALETTE.VOID_INK;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    // 1. Crisp 16-Bit Wooden Desk Background
    const bg = assets.get('deskHubBg');
    if (bg) {
      const scale = Math.max(this.viewportW / bg.width, this.viewportH / bg.height);
      const dw = Math.round(bg.width * scale);
      const dh = Math.round(bg.height * scale);
      ctx.drawImage(
        bg,
        Math.round((this.viewportW - dw) * 0.5),
        Math.round((this.viewportH - dh) * 0.5),
        dw,
        dh
      );
    }

    // 2. Game Title Stamp in Indie Woodblock Style at Top Center
    ctx.save();
    const titleY = Math.max(68, Math.round(this.viewportH * 0.14));
    ctx.fillStyle = 'rgba(12, 12, 16, 0.85)';
    ctx.strokeStyle = '#3E3630';
    ctx.lineWidth = 3;
    const boxW = 430;
    ctx.fillRect(Math.round(this.viewportW * 0.5 - boxW * 0.5), titleY - 36, boxW, 74);
    ctx.strokeRect(Math.round(this.viewportW * 0.5 - boxW * 0.5), titleY - 36, boxW, 74);

    ctx.fillStyle = INK_PALETTE.SPIRIT_CYAN;
    ctx.font = 'bold 26px "Malgun Gothic", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('먹물 제단 : 괴이 연쇄 도살기', Math.round(this.viewportW * 0.5), titleY - 2);

    ctx.fillStyle = '#B8AFA2';
    ctx.font = 'bold 12px monospace';
    ctx.fillText('INK ALTAR : 16-BIT PINBALL EXORCISM INCREMENTAL', Math.round(this.viewportW * 0.5), titleY + 24);
    ctx.restore();

    // 3. Interactive Miniature Altar Slab resting right on the Wooden Desk!
    const r = this.altarRect;
    const boardTex = assets.get('altarBoardBg');
    const orbTex = assets.get('soulOrb');
    const yokaiTex = assets.get('yokaiInk');

    ctx.save();
    const lift = this.hoveredAltar ? -6 : 0;
    ctx.translate(0, lift);

    // Desk drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(r.x + 8, r.y + 12 - lift, r.w, r.h);

    if (boardTex) {
      ctx.drawImage(boardTex, r.x, r.y, r.w, r.h);
    } else {
      ctx.fillStyle = INK_PALETTE.DARK_SLATE;
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    // Neon pixel border highlight on hover
    ctx.strokeStyle = this.hoveredAltar ? INK_PALETTE.SPIRIT_CYAN : '#544B42';
    ctx.lineWidth = this.hoveredAltar ? 4 : 2;
    ctx.strokeRect(r.x, r.y, r.w, r.h);

    // Animated miniature Soul Orb & Yokai previewing the action right on the desk board!
    const bounceX = r.x + r.w * 0.5 + Math.cos(this.pulse * 0.9) * (r.w * 0.24);
    const bounceY = r.y + r.h * 0.48 + Math.sin(this.pulse * 1.4) * (r.h * 0.18);
    if (yokaiTex) {
      ctx.drawImage(yokaiTex, Math.round(r.x + r.w * 0.5 - 22), Math.round(r.y + r.h * 0.46 - 22), 44, 44);
    }
    if (orbTex) {
      ctx.drawImage(orbTex, Math.round(bounceX - 15), Math.round(bounceY - 15), 30, 30);
    }

    // Crisp Paper Talisman Call-To-Action Banner below board
    const labelW = 260;
    const labelX = Math.round(this.viewportW * 0.5 - labelW * 0.5);
    const labelY = r.y + r.h + 16;

    ctx.fillStyle = this.hoveredAltar ? '#241E18' : '#161412';
    ctx.strokeStyle = this.hoveredAltar ? INK_PALETTE.THUNDER_GOLD : '#4B433B';
    ctx.lineWidth = 2;
    ctx.fillRect(labelX, labelY, labelW, 44);
    ctx.strokeRect(labelX, labelY, labelW, 44);

    ctx.fillStyle = this.hoveredAltar ? INK_PALETTE.THUNDER_GOLD : '#F0E8D8';
    ctx.font = 'bold 15px "Malgun Gothic", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('▶ 봉인 제단 정화 시작 (클릭)', Math.round(this.viewportW * 0.5), labelY + 27);

    if (this.wallet.totalPurified > 0) {
      ctx.fillStyle = INK_PALETTE.WISP_EMERALD;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(
        `퇴치한 요괴: ${this.wallet.totalPurified}마리 · 최고 연쇄: ${this.wallet.highestCombo} HIT`,
        Math.round(this.viewportW * 0.5),
        labelY + 64
      );
    }

    ctx.restore();
  }
}
