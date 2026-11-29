/**
 * Strict Two-Tier Saturation Palette (Framework Section 4):
 * - Tier 1 (Background/Inactive): Muted dark ink, weathered stone, aged wood (#0E0E12 ~ #2E2B29)
 * - Tier 2 (Active/Projectiles/Drops): Punchy 16-bit Neon Ink colors!
 */
export const INK_PALETTE = {
  // Tier 1: Muted Ink & Stone
  VOID_INK: '#0B0B0E',
  DARK_SLATE: '#16171D',
  SOCKET_RING: '#2A2C36',
  MUTED_PAPER: '#C8BFA8',
  INK_TEXT: '#1A1512',
  SEAL_RED_MUTED: '#6E2626',

  // Tier 2: High-Saturation Neon Pixel Highlights
  SPIRIT_CYAN: '#00F5D4',
  VERMILION_FIRE: '#FF5400',
  THUNDER_GOLD: '#FFD166',
  CLONE_VIOLET: '#C77DFF',
  WISP_EMERALD: '#38F89C',
  DANGER_CRIMSON: '#FF2A55',
} as const;
