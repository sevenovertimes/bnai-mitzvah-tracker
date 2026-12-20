import { HDate } from '@hebcal/core';
import {
  getLeyningOnDate,
  type Leyning,
  type LeyningWeekday,
} from '@hebcal/leyning';
import type { ServiceType } from '../types/models';

type AnyLeyning = Leyning | LeyningWeekday;

export interface AliyahBreakdown {
  key: string;
  label: string;
  verses: string;
  verseCount?: number;
  reason?: string;
}

export interface CeremonyCalendarInfo {
  isoDate: string;
  dayOfWeek: string;
  isShabbat: boolean;
  nearestShabbatIso: string;
  hebrewDateEn: string;
  hebrewDateHe: string;
  parashaEn: string;
  parashaHe: string;
  torahSummary: string;
  haftarah: string;
  maftirVerses: string;
  aliyot: AliyahBreakdown[];
  specialNote?: string;
}

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const ALIYAH_LABELS: Record<string, string> = {
  '1': '1st Aliyah',
  '2': '2nd Aliyah',
  '3': '3rd Aliyah',
  '4': '4th Aliyah',
  '5': '5th Aliyah',
  '6': '6th Aliyah',
  '7': '7th Aliyah',
  M: 'Maftir',
};

function isShabbatLeyning(ley: AnyLeyning | undefined): ley is Leyning {
  return Boolean(ley && 'haftara' in ley);
}

function parseIsoToLocalDate(isoDate: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

function toIso(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatAliyahVerses(aliyah: {
  k: string;
  b: string;
  e: string;
}): string {
  return `${aliyah.k} ${aliyah.b}–${aliyah.e}`;
}

function formatParashaTitle(nameEn: string): string {
  if (!nameEn) return '';
  const nonParashaKeywords = [
    'Pesach',
    'Shavuot',
    'Rosh',
    'Yom',
    'Sukkot',
    'Shmini',
    'Simchat',
    'Chanukah',
    'Purim',
    'Tisha',
    'Chol',
    'Fast',
    "Ta'anit",
    'Tzom',
  ];
  if (
    nameEn.startsWith('Parashat ') ||
    nonParashaKeywords.some((kw) => nameEn.includes(kw))
  ) {
    return nameEn;
  }
  return `Parashat ${nameEn}`;
}

function extractAliyot(leyning: AnyLeyning | undefined): AliyahBreakdown[] {
  if (!leyning) return [];
  const source = isShabbatLeyning(leyning)
    ? leyning.fullkriyah
    : leyning.weekday;
  if (!source) return [];
  const order = ['1', '2', '3', '4', '5', '6', '7', 'M'];
  const items: AliyahBreakdown[] = [];
  for (const key of order) {
    const a = source[key];
    if (!a) continue;
    items.push({
      key,
      label: ALIYAH_LABELS[key] || `Aliyah ${key}`,
      verses: formatAliyahVerses(a),
      verseCount: a.v,
      reason: a.reason,
    });
  }
  return items;
}

export function translateGregorianToHebrew(
  isoDate: string,
  afterSunset = false
): { hebrewDateEn: string; hebrewDateHe: string; dayOfWeek: string } | null {
  const dt = parseIsoToLocalDate(isoDate);
  if (!dt) return null;
  let hd = new HDate(dt);
  if (afterSunset) {
    hd = hd.next();
  }
  return {
    hebrewDateEn: hd.toString(),
    hebrewDateHe: hd.renderGematriya(),
    dayOfWeek: WEEKDAYS[dt.getDay()],
  };
}

export function lookupCeremonyInfo(
  isoDate: string,
  serviceType: ServiceType = 'Shabbat Morning',
  options?: { afterSunset?: boolean; inIsrael?: boolean }
): CeremonyCalendarInfo | null {
  const dt = parseIsoToLocalDate(isoDate);
  if (!dt) return null;

  const il = Boolean(options?.inIsrael);
  const afterSunset = Boolean(options?.afterSunset);

  let hd = new HDate(dt);
  if (afterSunset) {
    hd = hd.next();
  }

  const dow = dt.getDay();
  const isShabbat = dow === 6;
  const shabbatHd = hd.onOrAfter(6);
  const nearestShabbatIso = toIso(shabbatHd.greg());

  let targetLeyning: AnyLeyning | undefined;
  let specialNote: string | undefined;

  if (serviceType === 'Shabbat Mincha') {
    const mondayAfter = shabbatHd.add(2);
    targetLeyning = getLeyningOnDate(mondayAfter, il);
    specialNote = isShabbat
      ? 'Shabbat Mincha reads the first 3 aliyot of the upcoming week’s Torah portion (no Haftarah).'
      : `Selected date is ${WEEKDAYS[dow]} — showing Shabbat Mincha reading for ${nearestShabbatIso}.`;
  } else if (serviceType === 'Havdalah') {
    targetLeyning = getLeyningOnDate(shabbatHd, il);
    specialNote = isShabbat
      ? 'Havdalah evening service — displaying the Shabbat Torah & Haftarah portion for this weekend.'
      : `Selected date is ${WEEKDAYS[dow]} — showing Shabbat portion for ${nearestShabbatIso}.`;
  } else if (
    serviceType === 'Monday/Thursday Morning' ||
    serviceType === 'Rosh Chodesh'
  ) {
    const exactDay = getLeyningOnDate(hd, il);
    if (exactDay) {
      targetLeyning = exactDay;
      if (!isShabbatLeyning(exactDay) || !exactDay.haftara) {
        specialNote =
          serviceType === 'Rosh Chodesh'
            ? 'Rosh Chodesh weekday Torah reading (typically no Haftarah unless on Shabbat).'
            : 'Weekday Torah reading (3 aliyot; no Haftarah on regular Mondays/Thursdays).';
      }
    } else {
      targetLeyning = getLeyningOnDate(shabbatHd, il);
      specialNote = `No weekday Torah reading on ${WEEKDAYS[dow]} — displaying upcoming Shabbat (${nearestShabbatIso}) portion.`;
    }
  } else {
    targetLeyning = getLeyningOnDate(shabbatHd, il);
    if (!isShabbat) {
      specialNote = `${isoDate} is a ${WEEKDAYS[dow]} — showing the upcoming Shabbat (${nearestShabbatIso}) Torah & Haftarah portion.`;
    } else if (isShabbatLeyning(targetLeyning) && targetLeyning.fullkriyah?.M?.reason) {
      specialNote = `Special Shabbat: ${targetLeyning.fullkriyah.M.reason}`;
    } else if (isShabbatLeyning(targetLeyning) && targetLeyning.reason?.haftara) {
      specialNote = `Special Haftarah: ${targetLeyning.reason.haftara}`;
    }
  }

  const aliyot = extractAliyot(targetLeyning);
  const maftirObj = isShabbatLeyning(targetLeyning)
    ? targetLeyning.fullkriyah?.M
    : undefined;
  const maftirVerses = maftirObj ? formatAliyahVerses(maftirObj) : '';
  const haftarah = isShabbatLeyning(targetLeyning)
    ? targetLeyning.haftara || ''
    : '';

  return {
    isoDate,
    dayOfWeek: WEEKDAYS[dow],
    isShabbat,
    nearestShabbatIso,
    hebrewDateEn: hd.toString(),
    hebrewDateHe: hd.renderGematriya(),
    parashaEn: formatParashaTitle(targetLeyning?.name?.en || ''),
    parashaHe: targetLeyning?.name?.he || '',
    torahSummary: targetLeyning?.summary || '',
    haftarah,
    maftirVerses,
    aliyot,
    specialNote,
  };
}
