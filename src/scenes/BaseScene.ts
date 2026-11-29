import { PixelAssetRegistry } from '../core/PixelAssetRegistry';

export abstract class BaseScene {
  public abstract layout(viewportW: number, viewportH: number): void;
  public abstract update(realDt: number, simDt: number): void;
  public abstract render(ctx: CanvasRenderingContext2D, assets: PixelAssetRegistry): void;

  public onPointerMove(_px: number, _py: number): void {}
  public onPointerDown(_px: number, _py: number, _button: number): void {}
  public onPointerUp(_px: number, _py: number): void {}
  public onKeyDown(_code: string): void {}
  public onKeyUp(_code: string): void {}
}
