/**
 * UI icons: Lucide, one icon per meaning (design library IC-01).
 * Named imports only, so the build ships just these. Crop pictograms are
 * drawn by hand in CropIcon.astro and are not part of this set.
 */
import {
  ArrowLeft, ArrowRight, ChevronDown, CircleCheck, CircleQuestionMark, CloudRain, Download, FileText, FlaskConical,
  Hourglass, Info, Leaf, LocateFixed, MapPin, Menu, MessageCircle, Phone, Printer, X,
} from '@lucide/astro';

export const icons = {
  back: ArrowLeft,
  forward: ArrowRight,
  close: X,
  menu: Menu,
  expand: ChevronDown,
  download: Download,
  info: Info,
  phone: Phone,
  chat: MessageCircle,
  organic: Leaf,
  trial: FlaskConical,
  document: FileText,
  pin: MapPin,
  locate: LocateFixed,
  print: Printer,
  /** The four verdicts of "Is it time to apply?" (`Verdict` in src/lib/apply-timing.ts). */
  good: CircleCheck,
  wait: Hourglass,
  rain: CloudRain,
  unknown: CircleQuestionMark,
} as const;

export type IconName = keyof typeof icons;

/** Stroke width per size, matched so all sizes look equally heavy. */
export const iconStrokes = { 16: 2, 20: 1.75, 24: 1.5 } as const;
export type IconSize = keyof typeof iconStrokes;
