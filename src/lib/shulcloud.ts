import type { CalendarEvent, ServiceType, Student } from '../types/models';
import { lookupCeremonyInfo } from './jewishCalendar';

export interface ShulCloudCandidateRow {
  rowKey: string;
  shulcloudAccountId: string;
  shulcloudPersonId: string;
  fullName: string;
  hebrewName: string;
  ceremonyDate: string;
  hebrewDate: string;
  parasha: string;
  haftarah: string;
  serviceType: ServiceType;
  parentNames: string;
  parentEmails: string;
  studentEmail: string;
  assignedRabbiName: string;
  assignedCantorName: string;
}

export const SHULCLOUD_TEMPLATE_CSV = `Account ID,Person ID,First Name,Last Name,Hebrew Name,Bar/Bat Mitzvah Date,Hebrew Date,Parasha,Haftarah,Service Type,Parent 1 Name,Parent 1 Email,Parent 2 Name,Parent 2 Email,Student Email,Assigned Rabbi,Assigned Cantor
SC-1042,SC-P-4412,Eli,Rosenberg,אלי בן שמואל ומרים,2027-06-12,7 Sivan 5787,Parashat Naso,Judges 13:2-25,Shabbat Morning,Sam Rosenberg,sam.rosenberg@example.com,Miriam Rosenberg,miriam.rosenberg@example.com,eli.rosenberg@example.com,Rabbi Miriam Levy,Cantor Daniel Rosen
SC-1088,SC-P-4501,Talia,Katz,טליה בת יונתן ורבקה,2027-09-18,16 Elul 5787,Parashat Ki Tavo,Isaiah 60:1-22,Shabbat Morning,Jonathan Katz,jonathan.katz@example.com,Rebecca Katz,rebecca.katz@example.com,talia.katz@example.com,Rabbi Eli Friedman,Cantor Naomi Stern
SC-1105,SC-P-4589,Benji,Silverman,בנימין בן אדם ולורה,2027-10-30,29 Tishrei 5788,Parashat Noach,Isaiah 54:1-55:5,Shabbat Mincha,Adam Silverman,adam.silverman@example.com,Laura Silverman,laura.silverman@example.com,,Rabbi Miriam Levy,Cantor Daniel Rosen`;

/** RFC 4180 compliant CSV parser handling quoted fields and commas */
export function parseCsvText(csvText: string): { headers: string[]; rows: Record<string, string>[] } {
  const rowsRaw: string[][] = [];
  let current: string[] = [];
  let field = '';
  let inQuotes = false;

  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return { headers: [], rows: [] };

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      current.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      current.push(field.trim());
      if (current.some((cell) => cell.length > 0)) {
        rowsRaw.push(current);
      }
      current = [];
      field = '';
    } else {
      field += ch;
    }
  }
  current.push(field.trim());
  if (current.some((cell) => cell.length > 0)) {
    rowsRaw.push(current);
  }

  if (rowsRaw.length < 2) {
    return { headers: rowsRaw[0] || [], rows: [] };
  }

  const headers = rowsRaw[0];
  const rows = rowsRaw.slice(1).map((cols) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    return obj;
  });

  return { headers, rows };
}

function normalizeHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function pickCell(row: Record<string, string>, aliases: string[]): string {
  const keys = Object.keys(row);
  for (const alias of aliases) {
    const normAlias = normalizeHeader(alias);
    const match = keys.find((k) => normalizeHeader(k) === normAlias);
    if (match && row[match]?.trim()) return row[match].trim();
  }
  for (const alias of aliases) {
    const normAlias = normalizeHeader(alias);
    const partial = keys.find((k) => normalizeHeader(k).includes(normAlias));
    if (partial && row[partial]?.trim()) return row[partial].trim();
  }
  return '';
}

export function normalizeDateToIso(raw: string): string {
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const slashMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slashMatch) {
    const mm = slashMatch[1].padStart(2, '0');
    const dd = slashMatch[2].padStart(2, '0');
    const yyyy = slashMatch[3].length === 2 ? `20${slashMatch[3]}` : slashMatch[3];
    return `${yyyy}-${mm}-${dd}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return '';
}

function normalizeServiceType(raw: string): ServiceType {
  const low = raw.toLowerCase();
  if (low.includes('mincha')) return 'Shabbat Mincha';
  if (low.includes('havdalah')) return 'Havdalah';
  if (low.includes('monday') || low.includes('thursday')) return 'Monday/Thursday Morning';
  if (low.includes('chodesh')) return 'Rosh Chodesh';
  return 'Shabbat Morning';
}

export function mapShulCloudRows(
  rows: Record<string, string>[]
): ShulCloudCandidateRow[] {
  return rows
    .map((row, idx) => {
      const fullNameCell = pickCell(row, ['full name', 'student name', 'student', 'name']);
      const firstName = pickCell(row, ['first name', 'firstname', 'student first']);
      const lastName = pickCell(row, ['last name', 'lastname', 'student last']);
      const fullName = fullNameCell || `${firstName} ${lastName}`.trim();

      const rawDate = pickCell(row, [
        'bar/bat mitzvah date',
        'bnai mitzvah date',
        'b\'nai mitzvah date',
        'ceremony date',
        'mitzvah date',
        'lifecycle date',
        'date',
      ]);
      const ceremonyDate = normalizeDateToIso(rawDate);

      const p1Name = pickCell(row, ['parent 1 name', 'parent1', 'parent name', 'primary contact', 'family contact']);
      const p2Name = pickCell(row, ['parent 2 name', 'parent2', 'secondary contact']);
      const parentNames = [p1Name, p2Name].filter(Boolean).join(' & ');

      const p1Email = pickCell(row, ['parent 1 email', 'parent1email', 'parent email', 'primary email', 'account email']);
      const p2Email = pickCell(row, ['parent 2 email', 'parent2email', 'secondary email']);
      const parentEmails = [p1Email, p2Email]
        .map((e) => e.toLowerCase())
        .filter(Boolean)
        .join(', ');

      const accountId = pickCell(row, ['account id', 'accountid', 'family id', 'shulcloud account']);
      const personId = pickCell(row, ['person id', 'personid', 'member id', 'shulcloud person']);
      const serviceType = normalizeServiceType(pickCell(row, ['service type', 'service', 'slot']));
      const autoCal = ceremonyDate ? lookupCeremonyInfo(ceremonyDate, serviceType) : null;

      return {
        rowKey: personId || `${fullName}-${ceremonyDate}-${idx}`,
        shulcloudAccountId: accountId.slice(0, 64),
        shulcloudPersonId: personId.slice(0, 64),
        fullName: fullName.slice(0, 120),
        hebrewName: pickCell(row, ['hebrew name', 'hebrewname']).slice(0, 120),
        ceremonyDate,
        hebrewDate: (pickCell(row, ['hebrew date', 'hebrewdate']) || autoCal?.hebrewDateEn || '').slice(0, 80),
        parasha: (pickCell(row, ['parasha', 'parsha', 'torah portion', 'portion']) || autoCal?.parashaEn || 'TBD — Assign Parasha').slice(0, 120),
        haftarah: (pickCell(row, ['haftarah', 'haftorah']) || autoCal?.haftarah || '').slice(0, 120),
        serviceType,
        parentNames: parentNames.slice(0, 160),
        parentEmails: parentEmails.slice(0, 320),
        studentEmail: pickCell(row, ['student email', 'studentemail']).toLowerCase().slice(0, 200),
        assignedRabbiName: pickCell(row, ['assigned rabbi', 'rabbi']).slice(0, 120),
        assignedCantorName: pickCell(row, ['assigned cantor', 'cantor', 'tutor']).slice(0, 120),
      };
    })
    .filter((r) => Boolean(r.fullName && r.ceremonyDate));
}

function escapeCsvCell(val: string | undefined): string {
  const s = (val || '').replace(/"/g, '""');
  return /[",\n]/.test(s) ? `"${s}"` : s;
}

export function exportCohortToShulCloudCsv(students: Student[]): string {
  const headers = [
    'ShulCloud Account ID',
    'ShulCloud Person ID',
    'Student Full Name',
    'Hebrew Name',
    'Bar/Bat Mitzvah Date',
    'Hebrew Date',
    'Service Type',
    'Parasha',
    'Haftarah',
    'Assigned Rabbi',
    'Assigned Cantor',
    'Parent / Guardian Names',
    'Parent Emails',
    'Student Email',
    'Hebrew Reading Level',
    'Source',
  ];

  const lines = [headers.join(',')];
  for (const s of students) {
    lines.push(
      [
        s.shulcloudAccountId,
        s.shulcloudPersonId,
        s.fullName,
        s.hebrewName,
        s.ceremonyDate,
        s.hebrewDate,
        s.serviceType,
        s.parasha,
        s.haftarah,
        s.assignedRabbiName,
        s.assignedCantorName,
        s.familyContactNames,
        s.parentEmails,
        s.studentEmail,
        s.hebrewReadingLevel,
        s.intakeSource || 'manual',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\n');
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

export function exportEventsToIcs(
  congregationName: string,
  events: CalendarEvent[],
  students: Student[]
): string {
  const nowStamp =
    new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dor L Dor//Bnai Mitzvah Prep Hub//EN',
    `X-WR-CALNAME:${escapeIcsText(`${congregationName} — B'nai Mitzvah`)}`,
    'CALSCALE:GREGORIAN',
  ];

  const seenIds = new Set<string>();

  for (const stu of students) {
    const dt = stu.ceremonyDate.replace(/-/g, '');
    lines.push(
      'BEGIN:VEVENT',
      `UID:ceremony-${stu.id}@dorldor`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:${escapeIcsText(`${stu.fullName} — B'nai Mitzvah (${stu.parasha})`)}`,
      `DESCRIPTION:${escapeIcsText(
        `${stu.serviceType}${stu.haftarah ? ` | Haftarah: ${stu.haftarah}` : ''}${
          stu.assignedRabbiName ? ` | ${stu.assignedRabbiName}` : ''
        }`
      )}`,
      'END:VEVENT'
    );
    seenIds.add(`ceremony-${stu.id}`);
  }

  for (const ev of events) {
    if (seenIds.has(ev.id)) continue;
    const dt = ev.eventDate.replace(/-/g, '');
    const startPart = ev.startTime
      ? `DTSTART:${dt}T${ev.startTime.replace(':', '')}00`
      : `DTSTART;VALUE=DATE:${dt}`;
    const endPart = ev.endTime
      ? `DTEND:${dt}T${ev.endTime.replace(':', '')}00`
      : '';

    lines.push('BEGIN:VEVENT', `UID:ev-${ev.id}@dorldor`, `DTSTAMP:${nowStamp}`, startPart);
    if (endPart) lines.push(endPart);
    lines.push(
      `SUMMARY:${escapeIcsText(ev.title)}`,
      `LOCATION:${escapeIcsText(ev.location || '')}`,
      `DESCRIPTION:${escapeIcsText(ev.description || '')}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
