/**
 * Controls game delta time, crisp micro-Hitstop (freeze-frames on heavy crunches!),
 * diegetic Candle Snuffer Pause, and Spirit-Eye Tactical Slow-Mo (Framework 3.2).
 */
export class TimeController {
  public paused = false;
  public spiritEyeSlowMo = false;
  public spiritEyeGauge = 1.0; // 0..1

  private hitstopRemaining = 0;
  private currentScale = 1.0;

  public triggerHitstop(durationSec = 0.026): void {
    // Cap hitstop so rapid multi-bounces still feel buttery smooth, never sluggish
    this.hitstopRemaining = Math.min(0.045, Math.max(this.hitstopRemaining, durationSec));
  }

  public tick(rawDeltaSec: number): { simDt: number; realDt: number } {
    const realDt = Math.min(rawDeltaSec, 0.05);

    if (this.paused) {
      return { simDt: 0, realDt };
    }

    if (this.spiritEyeSlowMo) {
      this.spiritEyeGauge = Math.max(0, this.spiritEyeGauge - realDt * 0.25);
      if (this.spiritEyeGauge <= 0) {
        this.spiritEyeSlowMo = false;
      }
    } else {
      this.spiritEyeGauge = Math.min(1.0, this.spiritEyeGauge + realDt * 0.12);
    }

    if (this.hitstopRemaining > 0) {
      this.hitstopRemaining = Math.max(0, this.hitstopRemaining - realDt);
      return { simDt: 0, realDt };
    }

    const targetScale = this.spiritEyeSlowMo ? 0.16 : 1.0;
    this.currentScale += (targetScale - this.currentScale) * Math.min(1, realDt * 14);

    return { simDt: realDt * this.currentScale, realDt };
  }
}
