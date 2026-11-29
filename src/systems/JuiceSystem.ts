import { INK_PALETTE } from '../config/InkPalette';
import { EventBus } from '../core/EventBus';

interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface InkStain {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
}

/**
 * Indie Pixel-Art Game Feel & Juice System:
 * - Renders crisp square pixel bursts on every bounce & kill (zero blurry gradients).
 * - Leaves fading ink splatters on the stone altar where Yokai explode.
 * - Drives punchy screen shake and expanding sonic bell rings!
 */
export class JuiceSystem {
  public shakeAmount = 0;
  private readonly particles: PixelParticle[] = [];
  private readonly stains: InkStain[] = [];
  private readonly rings: ShockRing[] = [];

  constructor(events: EventBus) {
    events.on('peg:hit', ({ x, y, element }) => {
      this.shakeAmount = Math.min(9, this.shakeAmount + 2.8);
      const color =
        element === 'fire'
          ? INK_PALETTE.VERMILION_FIRE
          : element === 'clone'
            ? INK_PALETTE.CLONE_VIOLET
            : element === 'blade'
              ? INK_PALETTE.THUNDER_GOLD
              : INK_PALETTE.SPIRIT_CYAN;
      this.spawnPixelBurst(x, y, color, 8, 130);
    });

    events.on('yokai:hit', ({ x, y, killed, fire }) => {
      if (killed) {
        this.shakeAmount = Math.min(12, this.shakeAmount + 4.2);
        this.spawnPixelBurst(x, y, fire ? INK_PALETTE.VERMILION_FIRE : '#1D1E26', 14, 180);
        this.spawnPixelBurst(x, y, INK_PALETTE.WISP_EMERALD, 6, 150);
        this.addStain(x, y, 14 + Math.random() * 10, '#101116');
      } else {
        this.spawnPixelBurst(
          x,
          y,
          fire ? INK_PALETTE.VERMILION_FIRE : INK_PALETTE.SPIRIT_CYAN,
          5,
          95
        );
      }
    });
  }

  public spawnShockRing(x: number, y: number, maxRadius: number, color: string): void {
    this.rings.push({
      x,
      y,
      radius: 12,
      maxRadius,
      color,
      life: 0,
      maxLife: 0.28,
    });
  }

  public spawnPixelBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speedMax: number
  ): void {
    if (this.particles.length > 260) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 30 + Math.random() * speedMax;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: Math.random() > 0.4 ? 4 : 6, // Crisp chunky pixel squares!
        color,
        life: 0,
        maxLife: 0.22 + Math.random() * 0.25,
      });
    }
  }

  private addStain(x: number, y: number, radius: number, color: string): void {
    if (this.stains.length > 45) this.stains.shift();
    this.stains.push({ x, y, radius, color, alpha: 0.55 });
  }

  public update(realDt: number, simDt: number): void {
    this.shakeAmount = Math.max(0, this.shakeAmount - realDt * 34);

    for (let i = this.stains.length - 1; i >= 0; i--) {
      this.stains[i].alpha -= simDt * 0.06;
      if (this.stains[i].alpha <= 0.02) this.stains.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life += realDt;
      r.radius = 12 + (r.maxRadius - 12) * (r.life / r.maxLife);
      if (r.life >= r.maxLife) this.rings.splice(i, 1);
    }

    const dt = simDt > 0 ? simDt : realDt * 0.25;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.91;
      p.vy *= 0.91;
    }
  }

  public renderFloorStains(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const s of this.stains) {
      ctx.globalAlpha = s.alpha;
      ctx.fillStyle = s.color;
      // Pixelated stepped ink blotch
      const r = Math.round(s.radius);
      ctx.fillRect(Math.round(s.x - r), Math.round(s.y - r * 0.7), r * 2, Math.round(r * 1.4));
      ctx.fillRect(Math.round(s.x - r * 0.7), Math.round(s.y - r), Math.round(r * 1.4), r * 2);
    }
    ctx.restore();
  }

  public renderForegroundJuice(ctx: CanvasRenderingContext2D): void {
    ctx.save();

    // Expanding pixel-stepped shock rings
    for (const r of this.rings) {
      const alpha = Math.max(0, 1 - r.life / r.maxLife);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(Math.round(r.x), Math.round(r.y), Math.round(r.radius), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp square pixel particles
    for (const p of this.particles) {
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size * 0.5), Math.round(p.y - p.size * 0.5), p.size, p.size);
    }

    ctx.restore();
  }
}
