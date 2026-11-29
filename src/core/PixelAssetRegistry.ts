export type PixelSpriteKey =
  | 'deskHubBg'
  | 'altarBoardBg'
  | 'soulOrb'
  | 'yokaiInk'
  | 'pegBell'
  | 'pegBrazier'
  | 'pegMirror'
  | 'pegPinwheel'
  | 'omikujiBox'
  | 'soulGourd';

interface SpriteManifestEntry {
  key: PixelSpriteKey;
  url: string;
  stripBg?: boolean;
  trimTransparentBounds?: boolean;
  makeDormant?: boolean;
}

const MANIFEST: SpriteManifestEntry[] = [
  { key: 'deskHubBg', url: '/assets/bg_desk_hub.png' },
  { key: 'altarBoardBg', url: '/assets/bg_altar_board.png' },
  { key: 'soulOrb', url: '/assets/sprite_soul_orb.png', stripBg: true, trimTransparentBounds: true },
  { key: 'yokaiInk', url: '/assets/sprite_yokai_ink.png', stripBg: true, trimTransparentBounds: true },
  { key: 'pegBell', url: '/assets/sprite_peg_bell.png', stripBg: true, trimTransparentBounds: true, makeDormant: true },
  { key: 'pegBrazier', url: '/assets/sprite_peg_brazier.png', stripBg: true, trimTransparentBounds: true, makeDormant: true },
  { key: 'pegMirror', url: '/assets/sprite_peg_mirror.png', stripBg: true, trimTransparentBounds: true, makeDormant: true },
  { key: 'pegPinwheel', url: '/assets/sprite_peg_pinwheel.png', stripBg: true, trimTransparentBounds: true, makeDormant: true },
  { key: 'omikujiBox', url: '/assets/sprite_gourd_omikuji.png', stripBg: true, trimTransparentBounds: true },
  { key: 'soulGourd', url: '/assets/sprite_soul_gourd.png', stripBg: true, trimTransparentBounds: true },
];

/**
 * Pixel-Art Asset Registry:
 * - Preserves nearest-neighbor sharp pixel edges (`imageSmoothingEnabled = false`).
 * - Flood-fills from image borders to remove black/white studio backgrounds WITHOUT eating dark ink bodies!
 * - Auto-trims transparent padding so collision circles match sprite visuals 1:1.
 * - Pre-bakes low-saturation dormant variants for unlit pegs (Framework Section 4).
 */
export class PixelAssetRegistry {
  private readonly sprites = new Map<PixelSpriteKey, HTMLCanvasElement>();
  private readonly dormantSprites = new Map<PixelSpriteKey, HTMLCanvasElement>();
  private loaded = 0;

  public async loadAll(): Promise<void> {
    await Promise.all(MANIFEST.map((entry) => this.loadEntry(entry)));
  }

  public getProgress(): number {
    return this.loaded / MANIFEST.length;
  }

  public get(key: PixelSpriteKey): HTMLCanvasElement | undefined {
    return this.sprites.get(key);
  }

  public getDormant(key: PixelSpriteKey): HTMLCanvasElement | undefined {
    return this.dormantSprites.get(key) ?? this.sprites.get(key);
  }

  private async loadEntry(entry: SpriteManifestEntry): Promise<void> {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = (e) => reject(e);
      el.src = entry.url;
    });

    let canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0);

    if (entry.stripBg) {
      this.floodStripBorderBackground(canvas);
    }

    if (entry.trimTransparentBounds) {
      canvas = this.trimBounds(canvas);
    }

    this.sprites.set(entry.key, canvas);

    if (entry.makeDormant) {
      this.dormantSprites.set(entry.key, this.bakeDormantSprite(canvas));
    }

    this.loaded += 1;
  }

  /**
   * Flood-fill from outer border pixels so dark interior pixels (like the Black Ink Yokai body!)
   * stay 100% opaque while the surrounding studio black/white backdrop becomes crisp transparent!
   */
  private floodStripBorderBackground(canvas: HTMLCanvasElement): void {
    const w = canvas.width;
    const h = canvas.height;
    const ctx = canvas.getContext('2d')!;
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const r0 = d[0];
    const g0 = d[1];
    const b0 = d[2];
    const isWhiteBg = (r0 + g0 + b0) / 3 > 200;

    const visited = new Uint8Array(w * h);
    const queue = new Int32Array(w * h);
    let head = 0;
    let tail = 0;

    const matchesBg = (idx: number): boolean => {
      const p = idx * 4;
      const r = d[p];
      const g = d[p + 1];
      const b = d[p + 2];
      if (isWhiteBg) {
        return r > 225 && g > 225 && b > 225;
      }
      // Studio black background tolerance (< 20 so dark gray yokai outline at ~28+ is preserved!)
      return r < 18 && g < 18 && b < 22;
    };

    const enqueue = (x: number, y: number) => {
      const idx = y * w + x;
      if (visited[idx]) return;
      if (!matchesBg(idx)) return;
      visited[idx] = 1;
      queue[tail++] = idx;
    };

    for (let x = 0; x < w; x++) {
      enqueue(x, 0);
      enqueue(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      enqueue(0, y);
      enqueue(w - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      d[idx * 4 + 3] = 0; // Hard crisp pixel alpha = 0

      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) enqueue(x - 1, y);
      if (x < w - 1) enqueue(x + 1, y);
      if (y > 0) enqueue(x, y - 1);
      if (y < h - 1) enqueue(x, y + 1);
    }

    ctx.putImageData(imgData, 0, 0);
  }

  private trimBounds(source: HTMLCanvasElement): HTMLCanvasElement {
    const w = source.width;
    const h = source.height;
    const ctx = source.getContext('2d')!;
    const d = ctx.getImageData(0, 0, w, h).data;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (d[(y * w + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) return source;

    const tw = maxX - minX + 1;
    const th = maxY - minY + 1;
    const out = document.createElement('canvas');
    out.width = tw;
    out.height = th;
    const outCtx = out.getContext('2d')!;
    outCtx.imageSmoothingEnabled = false;
    outCtx.drawImage(source, minX, minY, tw, th, 0, 0, tw, th);
    return out;
  }

  private bakeDormantSprite(source: HTMLCanvasElement): HTMLCanvasElement {
    const out = document.createElement('canvas');
    out.width = source.width;
    out.height = source.height;
    const ctx = out.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(source, 0, 0);

    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const gray = r * 0.3 + g * 0.59 + b * 0.11;
      d[i] = Math.round((gray * 0.82 + r * 0.18) * 0.72);
      d[i + 1] = Math.round((gray * 0.82 + g * 0.18) * 0.72);
      d[i + 2] = Math.round((gray * 0.82 + b * 0.18) * 0.76);
    }
    ctx.putImageData(imgData, 0, 0);
    return out;
  }
}
