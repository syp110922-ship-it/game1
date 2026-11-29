import { INK_PALETTE } from '../config/InkPalette';
import { OmikujiShaker, SoulGourdVessel } from '../diegetic/AltarSideVessels';
import { EventBus } from '../core/EventBus';
import { PixelAssetRegistry } from '../core/PixelAssetRegistry';
import { TimeController } from '../core/TimeController';
import { AltarWallet, PegKind } from '../domain/AltarWallet';
import { BasePeg, PEG_METADATA } from '../domain/pegs/BasePeg';
import { FireBrazierPeg, PegFactory } from '../domain/pegs/PegImplementations';
import { SoulOrb } from '../domain/SoulOrb';
import { ShurikenProjectile, WispDrop } from '../domain/WispDrop';
import { YokaiEnemy } from '../domain/YokaiEnemy';
import { JuiceSystem } from '../systems/JuiceSystem';
import { BaseScene } from './BaseScene';

interface SocketNode {
  index: number;
  nx: number; // -1..1 relative to arena center
  ny: number;
  x: number;
  y: number;
}

interface ActivePegDrag {
  source: 'token' | 'board';
  kind: PegKind;
  tokenIndex?: number;
  fromPeg?: BasePeg;
  x: number;
  y: number;
}

/**
 * Core Gameplay Scene (`AltarGameScene`) — Pure 16-Bit Pinball Chain-Reaction Dopamine!
 * - Zero cluttered menus:
 *   - Center 78%: Weathered Stone Talisman Altar where Soul Orbs ricochet wildly between staked Pegs!
 *   - Left Desk Margin: Translucent Soul Gourd filling with emerald wisps.
 *   - Right Desk Margin: Wooden Omikuji Shaker + Drawn Peg Talismans ready to drag & stake.
 * - Spatial Synergies (Framework Section 2):
 *   - Placing two Fire Braziers near each other forms a burning [Fire Tripwire Barrier] between them
 *     that scorches every Yokai crossing the line AND ignites every Orb passing through!
 *   - Placing a Bell next to a Mirror or Pinwheel creates rapid multi-ball shuriken blizzards!
 */
export class AltarGameScene extends BaseScene {
  private viewportW = 1280;
  private viewportH = 720;

  private boardRect = { x: 160, y: 60, w: 960, h: 600 };
  private arenaBounds = { left: 210, right: 1070, top: 110, bottom: 610 };
  private centerSeal = { x: 640, y: 360, hp: 100, maxHp: 100 };

  private readonly sockets: SocketNode[] = [];
  private readonly pegs = new Map<number, BasePeg>();
  private readonly orbs: SoulOrb[] = [];
  private readonly enemies: YokaiEnemy[] = [];
  private readonly wisps: WispDrop[] = [];
  private readonly shurikens: ShurikenProjectile[] = [];

  private readonly gourdVessel: SoulGourdVessel;
  private readonly omikujiShaker: OmikujiShaker;

  private autoLaunchTimer = 0;
  private yokaiSpawnTimer = 0;
  private elapsedWaveTime = 0;
  private pulseClock = 0;

  private pointerX = 0;
  private pointerY = 0;
  private dragPeg: ActivePegDrag | null = null;
  private hoveredPegInfo: { title: string; desc: string } | null = null;

  // Top-left wooden desk corner back-to-desk talisman & candle snuffer pause
  private backSlipRect = { x: 16, y: 14, w: 96, h: 32 };
  private candlePauseRect = { x: 120, y: 14, w: 92, h: 32 };

  constructor(
    private readonly wallet: AltarWallet,
    private readonly timeCtrl: TimeController,
    private readonly juice: JuiceSystem,
    private readonly events: EventBus
  ) {
    super();
    this.gourdVessel = new SoulGourdVessel(this.wallet);
    this.omikujiShaker = new OmikujiShaker(this.wallet);

    this.initSocketGrid();
    this.seedInitialFunSetup();
  }

  private initSocketGrid(): void {
    // 18 well-spaced geometric socket holes around the Center Seal (3 rings / diamond lattice)
    const coords: Array<[number, number]> = [
      // Inner diamond around seal
      [-0.32, -0.34],
      [0.32, -0.34],
      [-0.32, 0.34],
      [0.32, 0.34],
      [0, -0.52],
      [0, 0.52],
      [-0.56, 0],
      [0.56, 0],
      // Outer bumper ring
      [-0.68, -0.54],
      [0.68, -0.54],
      [-0.68, 0.54],
      [0.68, 0.54],
      [-0.28, -0.72],
      [0.28, -0.72],
      [-0.28, 0.72],
      [0.28, 0.72],
      [-0.8, -0.18],
      [0.8, -0.18],
    ];

    coords.forEach(([nx, ny], index) => {
      this.sockets.push({ index, nx, ny, x: 0, y: 0 });
    });
  }

  private seedInitialFunSetup(): void {
    // Pre-stake 3 synergistic pegs so the very first second has explosive bounces!
    this.pegs.set(0, PegFactory.create('bell', 0, 0, 0));
    this.pegs.set(1, PegFactory.create('mirror', 1, 0, 0));
    this.pegs.set(3, PegFactory.create('pinwheel', 3, 0, 0));
  }

  public layout(viewportW: number, viewportH: number): void {
    this.viewportW = viewportW;
    this.viewportH = viewportH;

    const sideMargin = Math.max(126, Math.round(viewportW * 0.12));
    const maxBoardW = viewportW - sideMargin * 2;
    const maxBoardH = viewportH - 56;

    const w = Math.min(maxBoardW, Math.round(maxBoardH * 1.52));
    const h = Math.min(maxBoardH, Math.round(w / 1.52));
    const x = Math.round((viewportW - w) * 0.5);
    const y = Math.round((viewportH - h) * 0.5 + 10);

    this.boardRect = { x, y, w, h };

    // Wooden frame inset for inner stone bounce arena
    const framePadX = Math.round(w * 0.085);
    const framePadY = Math.round(h * 0.11);
    this.arenaBounds = {
      left: x + framePadX,
      right: x + w - framePadX,
      top: y + framePadY,
      bottom: y + h - framePadY,
    };

    const cx = Math.round((this.arenaBounds.left + this.arenaBounds.right) * 0.5);
    const cy = Math.round((this.arenaBounds.top + this.arenaBounds.bottom) * 0.5);
    this.centerSeal.x = cx;
    this.centerSeal.y = cy;

    const halfW = (this.arenaBounds.right - this.arenaBounds.left) * 0.5;
    const halfH = (this.arenaBounds.bottom - this.arenaBounds.top) * 0.5;

    for (const s of this.sockets) {
      s.x = Math.round(cx + s.nx * halfW);
      s.y = Math.round(cy + s.ny * halfH);
      const peg = this.pegs.get(s.index);
      if (peg) {
        peg.x = s.x;
        peg.y = s.y;
      }
    }

    // Ensure at least 1 primary Soul Orb is rolling inside the arena!
    if (this.orbs.length === 0) {
      this.spawnPrimaryOrb();
      this.spawnYokaiWave(4);
    }

    this.gourdVessel.layout(this.boardRect.x, cy);
    this.omikujiShaker.layout(this.boardRect.x + this.boardRect.w, viewportW, cy);
  }

  private spawnPrimaryOrb(aimX?: number, aimY?: number): void {
    const startX = this.centerSeal.x;
    const startY = this.arenaBounds.top + 26;
    let angle = Math.PI * 0.5 + (Math.random() - 0.5) * 1.1;
    if (aimX !== undefined && aimY !== undefined) {
      angle = Math.atan2(aimY - startY, aimX - startX);
    }
    const speed = 430;
    const orb = new SoulOrb(
      startX,
      startY,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      false
    );
    this.orbs.push(orb);
    this.events.emit('orb:launched', { x: startX, y: startY });
  }

  private spawnYokaiWave(count: number): void {
    for (let i = 0; i < count; i++) {
      if (this.enemies.length >= 26) break;
      const edge = Math.floor(Math.random() * 4);
      let sx = this.arenaBounds.left + 26;
      let sy = this.arenaBounds.top + 26;
      if (edge === 0) {
        sx = this.arenaBounds.left + 30 + Math.random() * (this.arenaBounds.right - this.arenaBounds.left - 60);
        sy = this.arenaBounds.top + 24;
      } else if (edge === 1) {
        sx = this.arenaBounds.left + 30 + Math.random() * (this.arenaBounds.right - this.arenaBounds.left - 60);
        sy = this.arenaBounds.bottom - 24;
      } else if (edge === 2) {
        sx = this.arenaBounds.left + 24;
        sy = this.arenaBounds.top + 30 + Math.random() * (this.arenaBounds.bottom - this.arenaBounds.top - 60);
      } else {
        sx = this.arenaBounds.right - 24;
        sy = this.arenaBounds.top + 30 + Math.random() * (this.arenaBounds.bottom - this.arenaBounds.top - 60);
      }

      const isBrute = this.wallet.totalPurified > 12 && Math.random() < 0.18;
      const hpScale = 1 + Math.min(4, this.elapsedWaveTime / 90);
      const hp = Math.round((isBrute ? 65 : 22) * hpScale);
      const spd = isBrute ? 26 : 38 + Math.random() * 16;
      this.enemies.push(new YokaiEnemy(sx, sy, hp, spd, isBrute));
    }
  }

  public update(realDt: number, simDt: number): void {
    this.pulseClock += realDt;
    this.gourdVessel.update(realDt);
    this.omikujiShaker.update(realDt, this.centerSeal.y);

    if (simDt <= 0) return;

    this.elapsedWaveTime += simDt;

    // Keep permanent Soul Orb count >= 2 as Altar grows!
    const permanentOrbs = this.orbs.filter((o) => !o.isPhantomClone).length;
    const desiredPermanent = this.pegs.size >= 6 ? 2 : 1;
    if (permanentOrbs < desiredPermanent) {
      this.autoLaunchTimer += simDt;
      if (this.autoLaunchTimer >= 0.8) {
        this.autoLaunchTimer = 0;
        this.spawnPrimaryOrb();
      }
    }

    // Spawn steady waves of Ink Yokai to crunch!
    this.yokaiSpawnTimer += simDt;
    const spawnInterval = Math.max(1.1, 2.5 - Math.min(1.2, this.pegs.size * 0.12));
    if (this.yokaiSpawnTimer >= spawnInterval) {
      this.yokaiSpawnTimer = 0;
      this.spawnYokaiWave(2);
    }

    // Update Pegs
    for (const peg of this.pegs.values()) {
      peg.update(simDt);
    }

    // Active Combinatorial Synergy: Fire Tripwire Barriers between nearby Fire Braziers!
    const fireLinks = this.getFireBrazierLinks();
    this.applyFireLinkSynergies(fireLinks, simDt);

    // Update Orbs & Resolve Elastic Bounces against Pegs & Yokai!
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      const alive = orb.update(simDt, this.arenaBounds);
      if (!alive) {
        this.orbs.splice(i, 1);
        continue;
      }

      this.resolveOrbPegCollisions(orb);
      this.resolveOrbYokaiCollisions(orb);
    }

    // Update Shurikens
    for (let i = this.shurikens.length - 1; i >= 0; i--) {
      const sh = this.shurikens[i];
      const inArena =
        sh.x >= this.arenaBounds.left &&
        sh.x <= this.arenaBounds.right &&
        sh.y >= this.arenaBounds.top &&
        sh.y <= this.arenaBounds.bottom;

      if (!sh.update(simDt) || !inArena) {
        this.shurikens.splice(i, 1);
        continue;
      }

      for (let eIdx = this.enemies.length - 1; eIdx >= 0; eIdx--) {
        const enemy = this.enemies[eIdx];
        if (sh.hitIds.has(enemy)) continue;
        if (Math.hypot(sh.x - enemy.x, sh.y - enemy.y) <= enemy.radius + 9) {
          sh.hitIds.add(enemy);
          const killed = enemy.takeHit(sh.damage, sh.vx * 0.22, sh.vy * 0.22, false);
          this.events.emit('yokai:hit', {
            x: enemy.x,
            y: enemy.y,
            damage: sh.damage,
            killed,
            fire: false,
          });
          if (killed) {
            this.handleYokaiDeath(eIdx);
          }
        }
      }
    }

    // Update Yokai Enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const { diedFromBurn, reachedSeal } = enemy.update(
        simDt,
        this.centerSeal.x,
        this.centerSeal.y,
        this.arenaBounds
      );

      if (diedFromBurn || enemy.hp <= 0) {
        this.events.emit('yokai:hit', {
          x: enemy.x,
          y: enemy.y,
          damage: 5,
          killed: true,
          fire: true,
        });
        this.handleYokaiDeath(i);
        continue;
      }

      if (reachedSeal) {
        // Yokai bites the Center Seal and bursts into dark ink, pushing nearby enemies back!
        this.centerSeal.hp = Math.max(15, this.centerSeal.hp - 8);
        this.juice.shakeAmount = 8;
        this.juice.spawnShockRing(this.centerSeal.x, this.centerSeal.y, 85, INK_PALETTE.DANGER_CRIMSON);
        this.enemies.splice(i, 1);
      }
    }

    // Slowly regenerate Center Seal when protected
    this.centerSeal.hp = Math.min(this.centerSeal.maxHp, this.centerSeal.hp + simDt * 1.5);

    // Update Vacuum Soul Wisps flying into the Gourd Mouth!
    const mouth = this.gourdVessel.getMouthPosition();
    for (let i = this.wisps.length - 1; i >= 0; i--) {
      const collected = this.wisps[i].update(simDt, mouth.x, mouth.y);
      if (collected) {
        const val = this.wisps[i].value;
        this.wisps.splice(i, 1);
        this.wallet.addWisps(val);
        this.gourdVessel.pulseCollect();
        this.events.emit('wisp:collected', { amount: val });
      }
    }
  }

  private getFireBrazierLinks(): Array<[FireBrazierPeg, FireBrazierPeg]> {
    const braziers: FireBrazierPeg[] = [];
    for (const peg of this.pegs.values()) {
      if (peg instanceof FireBrazierPeg) braziers.push(peg);
    }
    const links: Array<[FireBrazierPeg, FireBrazierPeg]> = [];
    const maxLinkDist = (this.arenaBounds.right - this.arenaBounds.left) * 0.48;
    for (let i = 0; i < braziers.length; i++) {
      for (let j = i + 1; j < braziers.length; j++) {
        const d = Math.hypot(braziers[i].x - braziers[j].x, braziers[i].y - braziers[j].y);
        if (d <= maxLinkDist) {
          links.push([braziers[i], braziers[j]]);
        }
      }
    }
    return links;
  }

  private applyFireLinkSynergies(
    links: Array<[FireBrazierPeg, FireBrazierPeg]>,
    simDt: number
  ): void {
    for (const [a, b] of links) {
      a.energizedTimer = Math.max(a.energizedTimer, 0.2);
      b.energizedTimer = Math.max(b.energizedTimer, 0.2);

      // Ignite any Soul Orb crossing the Fire Barrier Line!
      for (const orb of this.orbs) {
        if (this.pointToSegmentDist(orb.x, orb.y, a.x, a.y, b.x, b.y) <= orb.radius + 6) {
          orb.igniteFire(5.5);
        }
      }

      // Scorch any Yokai crossing the Fire Barrier Line!
      for (const enemy of this.enemies) {
        if (this.pointToSegmentDist(enemy.x, enemy.y, a.x, a.y, b.x, b.y) <= enemy.radius + 6) {
          enemy.burnTimer = Math.max(enemy.burnTimer, 2.0);
          enemy.hp -= 18 * simDt;
        }
      }
    }
  }

  private resolveOrbPegCollisions(orb: SoulOrb): void {
    for (const peg of this.pegs.values()) {
      const dx = orb.x - peg.x;
      const dy = orb.y - peg.y;
      const dist = Math.hypot(dx, dy);
      const minDist = orb.radius + peg.radius;

      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;

        // Separate overlap cleanly
        orb.x = peg.x + nx * (minDist + 1);
        orb.y = peg.y + ny * (minDist + 1);

        // Elastic pinball reflection + lively bumper kick!
        const dot = orb.vx * nx + orb.vy * ny;
        if (dot < 0) {
          orb.vx = (orb.vx - 2 * dot * nx) * 1.06;
          orb.vy = (orb.vy - 2 * dot * ny) * 1.06;
        }

        if (peg.hitCooldown <= 0) {
          peg.triggerBounceJuice();
          orb.combo += 1;
          this.wallet.highestCombo = Math.max(this.wallet.highestCombo, orb.combo);

          peg.onOrbHit({
            orb,
            allOrbs: this.orbs,
            enemies: this.enemies,
            shurikens: this.shurikens,
            spawnShockRing: (rx, ry, rad, col) => this.juice.spawnShockRing(rx, ry, rad, col),
          });

          const elem =
            peg.kind === 'brazier'
              ? 'fire'
              : peg.kind === 'mirror'
                ? 'clone'
                : peg.kind === 'pinwheel'
                  ? 'blade'
                  : 'cyan';

          this.events.emit('peg:hit', { x: peg.x, y: peg.y, combo: orb.combo, element: elem });
          this.timeCtrl.triggerHitstop(0.018);
        }
      }
    }
  }

  private resolveOrbYokaiCollisions(orb: SoulOrb): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      const dx = orb.x - enemy.x;
      const dy = orb.y - enemy.y;
      const dist = Math.hypot(dx, dy);
      const minDist = orb.radius + enemy.radius;

      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        orb.x = enemy.x + nx * (minDist + 1);
        orb.y = enemy.y + ny * (minDist + 1);

        const dot = orb.vx * nx + orb.vy * ny;
        if (dot < 0) {
          orb.vx -= 2 * dot * nx;
          orb.vy -= 2 * dot * ny;
        }

        if (enemy.hitCooldown <= 0) {
          enemy.hitCooldown = 0.06;
          orb.combo += 1;
          this.wallet.highestCombo = Math.max(this.wallet.highestCombo, orb.combo);

          const dmg = orb.getEffectiveDamage();
          const killed = enemy.takeHit(dmg, -nx * 210, -ny * 210, orb.fireTimer > 0);

          this.events.emit('yokai:hit', {
            x: enemy.x,
            y: enemy.y,
            damage: dmg,
            killed,
            fire: orb.fireTimer > 0,
          });
          this.timeCtrl.triggerHitstop(killed ? 0.028 : 0.015);

          if (killed) {
            this.handleYokaiDeath(i);
          }
        }
      }
    }
  }

  private handleYokaiDeath(enemyIndex: number): void {
    const dead = this.enemies[enemyIndex];
    if (!dead) return;
    this.enemies.splice(enemyIndex, 1);
    this.wallet.totalPurified += 1;

    const wispCount = dead.isBigBrute ? 5 : 2;
    for (let w = 0; w < wispCount; w++) {
      this.wisps.push(new WispDrop(dead.x, dead.y, 4));
    }
  }

  public override onPointerMove(px: number, py: number): void {
    this.pointerX = px;
    this.pointerY = py;
    if (this.dragPeg) {
      this.dragPeg.x = px;
      this.dragPeg.y = py;
    }

    // Update clean hover talisman note
    this.hoveredPegInfo = null;
    const token = this.omikujiShaker.getTokenAt(px, py);
    if (token) {
      const meta = PEG_METADATA[token.kind];
      this.hoveredPegInfo = { title: `${meta.nameKo} (드래그해 홈에 꽂기)`, desc: meta.shortSynergyKo };
      return;
    }
    for (const peg of this.pegs.values()) {
      if (Math.hypot(px - peg.x, py - peg.y) <= peg.radius + 4) {
        const meta = PEG_METADATA[peg.kind];
        this.hoveredPegInfo = { title: `${meta.nameKo} (드래그해 위치 이동)`, desc: meta.shortSynergyKo };
        break;
      }
    }
  }

  public override onPointerDown(px: number, py: number, button: number): void {
    if (button !== 0) return;

    // 1. Top-left Desk Return & Candle Pause slips
    if (this.inRect(px, py, this.backSlipRect)) {
      this.events.emit('scene:switch', { to: 'desk_hub' });
      return;
    }
    if (this.inRect(px, py, this.candlePauseRect)) {
      this.timeCtrl.paused = !this.timeCtrl.paused;
      return;
    }

    // 2. Click Wooden Omikuji Shaker to draw a new Peg Talisman!
    if (this.omikujiShaker.isOverShaker(px, py)) {
      const drawn = this.wallet.spendForOmikuji();
      this.omikujiShaker.triggerShakeAnim();
      if (drawn) {
        this.events.emit('omikuji:shaken', { kind: drawn });
        this.juice.spawnPixelBurst(
          this.omikujiShaker.x,
          this.omikujiShaker.y,
          INK_PALETTE.THUNDER_GOLD,
          14,
          160
        );
      }
      return;
    }

    // 3. Start dragging a Drawn Peg Token from the desk
    const token = this.omikujiShaker.getTokenAt(px, py);
    if (token) {
      this.dragPeg = {
        source: 'token',
        kind: token.kind,
        tokenIndex: token.index,
        x: px,
        y: py,
      };
      return;
    }

    // 4. Start dragging an already-staked Peg on the board to reposition it freely!
    for (const peg of this.pegs.values()) {
      if (Math.hypot(px - peg.x, py - peg.y) <= peg.radius + 6) {
        this.dragPeg = {
          source: 'board',
          kind: peg.kind,
          fromPeg: peg,
          x: px,
          y: py,
        };
        return;
      }
    }

    // 5. Active Tactile Slingshot Boost! Clicking inside the Altar slaps nearby Soul Orbs toward cursor!
    if (
      px >= this.arenaBounds.left &&
      px <= this.arenaBounds.right &&
      py >= this.arenaBounds.top &&
      py <= this.arenaBounds.bottom
    ) {
      this.slapOrbsToward(px, py);
    }
  }

  private slapOrbsToward(tx: number, ty: number): void {
    this.juice.spawnShockRing(tx, ty, 52, INK_PALETTE.SPIRIT_CYAN);
    for (const orb of this.orbs) {
      const dx = tx - orb.x;
      const dy = ty - orb.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const spd = Math.max(460, Math.hypot(orb.vx, orb.vy) * 1.15);
      orb.vx = (dx / dist) * spd;
      orb.vy = (dy / dist) * spd;
    }
    this.events.emit('orb:launched', { x: tx, y: ty });
  }

  public override onPointerUp(px: number, py: number): void {
    if (!this.dragPeg) return;
    const drag = this.dragPeg;
    this.dragPeg = null;

    // Find nearest open socket within snap range (46px)
    const targetSocket = this.findNearestEmptySocket(px, py, drag.fromPeg?.slotIndex);
    if (!targetSocket) return;

    if (drag.source === 'token' && drag.tokenIndex !== undefined) {
      const removed = this.wallet.pendingPegs.splice(drag.tokenIndex, 1)[0];
      if (removed) {
        const newPeg = PegFactory.create(
          removed,
          targetSocket.index,
          targetSocket.x,
          targetSocket.y
        );
        newPeg.triggerBounceJuice();
        this.pegs.set(targetSocket.index, newPeg);
        this.events.emit('peg:placed', { x: targetSocket.x, y: targetSocket.y, kind: removed });
        this.juice.spawnPixelBurst(targetSocket.x, targetSocket.y, INK_PALETTE.SPIRIT_CYAN, 12, 130);
      }
    } else if (drag.source === 'board' && drag.fromPeg) {
      this.pegs.delete(drag.fromPeg.slotIndex);
      drag.fromPeg.slotIndex = targetSocket.index;
      drag.fromPeg.x = targetSocket.x;
      drag.fromPeg.y = targetSocket.y;
      drag.fromPeg.triggerBounceJuice();
      this.pegs.set(targetSocket.index, drag.fromPeg);
      this.events.emit('peg:placed', {
        x: targetSocket.x,
        y: targetSocket.y,
        kind: drag.fromPeg.kind,
      });
    }
  }

  public override onKeyDown(code: string): void {
    if (code === 'Space') {
      this.timeCtrl.spiritEyeSlowMo = true;
    } else if (code === 'Escape') {
      this.events.emit('scene:switch', { to: 'desk_hub' });
    }
  }

  public override onKeyUp(code: string): void {
    if (code === 'Space') {
      this.timeCtrl.spiritEyeSlowMo = false;
    }
  }

  private findNearestEmptySocket(
    px: number,
    py: number,
    allowSlotIndex?: number
  ): SocketNode | null {
    let best: SocketNode | null = null;
    let bestDist = 52;
    for (const s of this.sockets) {
      if (this.pegs.has(s.index) && s.index !== allowSlotIndex) continue;
      const d = Math.hypot(px - s.x, py - s.y);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  public render(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry): void {
    ctx.imageSmoothingEnabled = false;

    // 1. Dark Exorcist Room Floor Backdrop
    ctx.fillStyle = INK_PALETTE.VOID_INK;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    ctx.save();
    if (this.juice.shakeAmount > 0.2) {
      const sx = Math.round((Math.random() - 0.5) * this.juice.shakeAmount * 2);
      const sy = Math.round((Math.random() - 0.5) * this.juice.shakeAmount * 2);
      ctx.translate(sx, sy);
    }

    // 2. Render Weathered Stone & Wood Altar Board (`bg_altar_board.png`)
    const boardImg = assets.get('altarBoardBg');
    if (boardImg) {
      ctx.drawImage(
        boardImg,
        this.boardRect.x,
        this.boardRect.y,
        this.boardRect.w,
        this.boardRect.h
      );
    } else {
      ctx.fillStyle = INK_PALETTE.DARK_SLATE;
      ctx.fillRect(this.boardRect.x, this.boardRect.y, this.boardRect.w, this.boardRect.h);
    }

    // Darken inner arena slightly so Tier-2 Neon Projectiles pop with extreme clarity!
    ctx.fillStyle = 'rgba(10, 11, 15, 0.36)';
    ctx.fillRect(
      this.arenaBounds.left,
      this.arenaBounds.top,
      this.arenaBounds.right - this.arenaBounds.left,
      this.arenaBounds.bottom - this.arenaBounds.top
    );

    // 3. Floor Ink Splatters
    this.juice.renderFloorStains(ctx);

    // 4. Center Talisman Seal (Environmental Health Feedback — zero text HP bar!)
    this.renderCenterSeal(ctx);

    // 5. Socket Holes (highlight brightly while dragging a Peg!)
    this.renderSocketHoles(ctx);

    // 6. Active Fire Tripwire Synergy Lines between Fire Braziers!
    this.renderFireSynergyLines(ctx);

    // 7. Spirit-Eye Tactical Slow-Mo Aiming Trajectory Preview (`Space` held!)
    if (this.timeCtrl.spiritEyeSlowMo) {
      this.renderSpiritEyeTrajectories(ctx);
    }

    // 8. Staked Pegs
    for (const peg of this.pegs.values()) {
      if (this.dragPeg?.fromPeg === peg) continue;
      peg.render(ctx, assets);
    }

    // 9. Yokai Monsters
    for (const enemy of this.enemies) {
      enemy.render(ctx, assets);
    }

    // 10. Shurikens, Soul Orbs, and Vacuum Wisps
    for (const sh of this.shurikens) sh.render(ctx);
    for (const orb of this.orbs) orb.render(ctx, assets);
    for (const wisp of this.wisps) wisp.render(ctx);

    // 11. Foreground Pixel Sparks & Sonic Rings
    this.juice.renderForegroundJuice(ctx);

    ctx.restore();

    // 12. Left Diegetic Soul Gourd & Right Omikuji Shaker
    this.gourdVessel.render(
      ctx,
      assets,
      this.gourdVessel.contains(this.pointerX, this.pointerY)
    );
    this.omikujiShaker.render(
      ctx,
      assets,
      this.pulseClock,
      this.omikujiShaker.isOverShaker(this.pointerX, this.pointerY)
    );

    // 13. Dragged Peg under pointer
    if (this.dragPeg) {
      this.renderDraggedPeg(ctx, assets);
    }

    // 14. Minimalist Wooden Desk Corner Slips & Clean Single-Line Hover Slip
    this.renderCornerTalismanSlips(ctx);
  }

  private renderCenterSeal(ctx: CanvasRenderingContext2D): void {
    const { x, y, hp, maxHp } = this.centerSeal;
    const ratio = hp / maxHp;

    ctx.save();
    ctx.translate(x, y);

    // Carved sacred octagon seal in stone center
    ctx.strokeStyle = ratio < 0.4 ? INK_PALETTE.DANGER_CRIMSON : 'rgba(0, 245, 212, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.stroke();

    // Filling inner rune ring showing seal integrity
    ctx.strokeStyle = ratio < 0.4 ? INK_PALETTE.DANGER_CRIMSON : INK_PALETTE.SPIRIT_CYAN;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 20, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
    ctx.stroke();

    ctx.restore();
  }

  private renderSocketHoles(ctx: CanvasRenderingContext2D): void {
    const snapTarget = this.dragPeg
      ? this.findNearestEmptySocket(
          this.pointerX,
          this.pointerY,
          this.dragPeg.fromPeg?.slotIndex
        )
      : null;

    for (const s of this.sockets) {
      if (this.pegs.has(s.index) && this.dragPeg?.fromPeg?.slotIndex !== s.index) continue;
      const isSnap = snapTarget?.index === s.index;

      ctx.save();
      ctx.fillStyle = isSnap ? 'rgba(0, 245, 212, 0.22)' : '#101116';
      ctx.strokeStyle = isSnap
        ? INK_PALETTE.SPIRIT_CYAN
        : this.dragPeg
          ? 'rgba(0, 245, 212, 0.55)'
          : INK_PALETTE.SOCKET_RING;
      ctx.lineWidth = isSnap ? 3 : 2;
      const r = isSnap ? 16 : this.dragPeg ? 12 : 7;
      ctx.fillRect(s.x - r, s.y - r, r * 2, r * 2);
      ctx.strokeRect(s.x - r, s.y - r, r * 2, r * 2);
      ctx.restore();
    }
  }

  private renderFireSynergyLines(ctx: CanvasRenderingContext2D): void {
    const links = this.getFireBrazierLinks();
    if (links.length === 0) return;

    ctx.save();
    ctx.strokeStyle = INK_PALETTE.VERMILION_FIRE;
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -this.pulseClock * 48;

    for (const [a, b] of links) {
      ctx.beginPath();
      ctx.moveTo(Math.round(a.x), Math.round(a.y));
      ctx.lineTo(Math.round(b.x), Math.round(b.y));
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderSpiritEyeTrajectories(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 8, 14, 0.38)';
    ctx.fillRect(
      this.arenaBounds.left,
      this.arenaBounds.top,
      this.arenaBounds.right - this.arenaBounds.left,
      this.arenaBounds.bottom - this.arenaBounds.top
    );

    ctx.strokeStyle = INK_PALETTE.SPIRIT_CYAN;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);

    for (const orb of this.orbs) {
      ctx.beginPath();
      ctx.moveTo(orb.x, orb.y);
      ctx.lineTo(orb.x + orb.vx * 0.35, orb.y + orb.vy * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderDraggedPeg(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry): void {
    if (!this.dragPeg) return;
    const meta = PEG_METADATA[this.dragPeg.kind];
    const sprite = assets.get(meta.spriteKey);
    if (!sprite) return;

    ctx.save();
    ctx.translate(Math.round(this.dragPeg.x), Math.round(this.dragPeg.y));
    const s = 54;
    const aspect = sprite.width / Math.max(1, sprite.height);
    const dw = aspect >= 1 ? s : Math.round(s * aspect);
    const dh = aspect >= 1 ? Math.round(s / aspect) : s;
    ctx.drawImage(sprite, -Math.round(dw * 0.5), -Math.round(dh * 0.5), dw, dh);
    ctx.restore();
  }

  private renderCornerTalismanSlips(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    // Top-left wooden slip: Back to Desk
    const br = this.backSlipRect;
    ctx.fillStyle = '#181513';
    ctx.strokeStyle = '#4B4239';
    ctx.lineWidth = 2;
    ctx.fillRect(br.x, br.y, br.w, br.h);
    ctx.strokeRect(br.x, br.y, br.w, br.h);
    ctx.fillStyle = '#D8CFC2';
    ctx.font = 'bold 12px "Malgun Gothic", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('← 책상으로', br.x + br.w * 0.5, br.y + 21);

    // Candle Snuffer Pause Slip
    const pr = this.candlePauseRect;
    ctx.fillStyle = this.timeCtrl.paused ? '#33151B' : '#181513';
    ctx.strokeStyle = this.timeCtrl.paused ? INK_PALETTE.DANGER_CRIMSON : '#4B4239';
    ctx.fillRect(pr.x, pr.y, pr.w, pr.h);
    ctx.strokeRect(pr.x, pr.y, pr.w, pr.h);
    ctx.fillStyle = this.timeCtrl.paused ? INK_PALETTE.DANGER_CRIMSON : '#D8CFC2';
    ctx.fillText(this.timeCtrl.paused ? '▶ 불꽃 점화' : '❚❚ 향초 덮기', pr.x + pr.w * 0.5, pr.y + 21);

    // Subtle 1-line Contextual Paper Tag at bottom center (shows hovered peg or quick tip!)
    const tipTitle = this.hoveredPegInfo
      ? `${this.hoveredPegInfo.title} — ${this.hoveredPegInfo.desc}`
      : this.wallet.pendingPegs.length > 0
        ? '우측 부적 기물을 드래그해 석판 네모 홈에 꽂으세요! · 석판 클릭 시 구슬 타격 가속 · [Space] 영안 슬로우'
        : '요괴를 터뜨려 좌측 호리병을 채운 뒤, 우측 나무 점괘통을 흔들어 새 기물을 뽑으세요!';

    const barW = Math.min(720, this.viewportW - 40);
    const barX = Math.round((this.viewportW - barW) * 0.5);
    const barY = this.viewportH - 34;

    ctx.fillStyle = 'rgba(15, 14, 14, 0.88)';
    ctx.strokeStyle = this.hoveredPegInfo ? INK_PALETTE.SPIRIT_CYAN : '#3A342E';
    ctx.lineWidth = 2;
    ctx.fillRect(barX, barY, barW, 26);
    ctx.strokeRect(barX, barY, barW, 26);

    ctx.fillStyle = this.hoveredPegInfo ? INK_PALETTE.SPIRIT_CYAN : '#C8BFA8';
    ctx.font = 'bold 11.5px "Malgun Gothic", monospace';
    ctx.fillText(tipTitle, Math.round(this.viewportW * 0.5), barY + 17);

    ctx.restore();
  }

  private pointToSegmentDist(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): number {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  private inRect(px: number, py: number, r: { x: number; y: number; w: number; h: number }): boolean {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }
}
