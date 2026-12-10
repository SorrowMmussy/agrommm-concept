/**
 * Geometry of the strip-trial diagram: a field seen from above, with pairs of
 * treated and control strips running along the rows. One description, drawn
 * twice: on the page (src/components/StripDiagram.astro) and in the PDF guide
 * (scripts/make-downloads.mjs).
 */

export type StripKind = 'treated' | 'control';

export interface Strip {
  kind: StripKind;
  /** False for the first pair, true for a repeated pair. */
  repeat: boolean;
  y: number;
  height: number;
}

export interface Stake {
  x: number;
  y: number;
  /** Which edge of the field it stands on: the flag points away from the field. */
  side: 'left' | 'right';
}

export interface StripDiagram {
  width: number;
  height: number;
  field: { x: number; y: number; width: number; height: number };
  /** Crop rows: the y of each line across the field. */
  rows: number[];
  strips: Strip[];
  stakes: Stake[];
  /** The double arrow that shows a strip's width: one combine pass. */
  widthMark: { x: number; y0: number; y1: number };
}

const FIELD = { x: 22, y: 14, width: 356, height: 232 } as const;
const STRIP_HEIGHT = 38;
const ROW_GAP = 9.5;
/** Top edge of each pair of strips: treated above control. */
const PAIR_TOPS = [36, 148] as const;

export function stripDiagram(): StripDiagram {
  const strips: Strip[] = PAIR_TOPS.flatMap((top, pair) => [
    { kind: 'treated' as const, repeat: pair > 0, y: top, height: STRIP_HEIGHT },
    { kind: 'control' as const, repeat: pair > 0, y: top + STRIP_HEIGHT, height: STRIP_HEIGHT },
  ]);
  // A stake at both ends of every strip edge.
  const edges = PAIR_TOPS.flatMap((top) => [top, top + STRIP_HEIGHT, top + 2 * STRIP_HEIGHT]);
  const stakes: Stake[] = edges.flatMap((y) => [
    { x: FIELD.x, y, side: 'left' as const },
    { x: FIELD.x + FIELD.width, y, side: 'right' as const },
  ]);
  const rows: number[] = [];
  for (let y = FIELD.y + ROW_GAP; y < FIELD.y + FIELD.height - 1; y += ROW_GAP) rows.push(Math.round(y * 10) / 10);
  return {
    width: 400,
    height: 260,
    field: { ...FIELD },
    rows,
    strips,
    stakes,
    widthMark: { x: FIELD.x + FIELD.width - 22, y0: PAIR_TOPS[0] + 5, y1: PAIR_TOPS[0] + STRIP_HEIGHT - 5 },
  };
}
