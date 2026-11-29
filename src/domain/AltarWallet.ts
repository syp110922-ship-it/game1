export type PegKind = 'bell' | 'brazier' | 'mirror' | 'pinwheel';

/**
 * Shared Altar Wallet & Unplaced Talisman Peg Queue:
 * - `soulWisps`: Stored inside the translucent Exorcist Gourd on the left of the altar.
 *   When the gourd fills to `nextOmikujiThreshold`, the Omikuji Shaker glows ready to draw a new Peg!
 * - `totalPurified`: Total Yokai exorcised (environmental progression).
 */
export class AltarWallet {
  public soulWisps = 18;
  public nextOmikujiCost = 18;
  public omikujiDrawsCount = 0;

  public totalPurified = 0;
  public highestCombo = 0;

  /** Drawn peg tokens sitting on the wooden desk beside the Omikuji Shaker ready to stake onto the board */
  public readonly pendingPegs: PegKind[] = ['bell', 'brazier'];

  public getGourdFillRatio(): number {
    return Math.min(1, this.soulWisps / Math.max(1, this.nextOmikujiCost));
  }

  public canDrawOmikuji(): boolean {
    return this.soulWisps >= this.nextOmikujiCost && this.pendingPegs.length < 4;
  }

  public spendForOmikuji(): PegKind | null {
    if (!this.canDrawOmikuji()) return null;
    this.soulWisps -= this.nextOmikujiCost;
    this.omikujiDrawsCount += 1;
    // Gentle organic scaling so early game showers the player with fun pegs!
    this.nextOmikujiCost = Math.round(18 * Math.pow(1.24, this.omikujiDrawsCount));

    const pool: PegKind[] = ['bell', 'brazier', 'mirror', 'pinwheel'];
    const drawn = pool[Math.floor(Math.random() * pool.length)];
    this.pendingPegs.push(drawn);
    return drawn;
  }

  public addWisps(amount: number): void {
    this.soulWisps += amount;
  }
}
