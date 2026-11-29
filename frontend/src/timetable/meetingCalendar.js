const DAY_INDEX = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
const ICS_DAY = { SUN: 'SU', MON: 'MO', TUE: 'TU', WED: 'WE', THU: 'TH', FRI: 'FR', SAT: 'SA' };
const WEEKS = 15; // 한 학기

const pad = (n) => String(n).padStart(2, '0');
const stamp = (date, hhmm) => date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + 'T' + hhmm.replace(':', '') + '00';

/** 매주 반복 회의를 .ics 파일로 내려받는다 (구글·애플·아웃룩 캘린더에서 열린다). 한국 시간 기준. */
export function buildMeetingIcs({ title, day, start, end }, now = new Date()) {
  const first = new Date(now);
  first.setDate(now.getDate() + ((DAY_INDEX[day] - now.getDay() + 7) % 7));
  const escape = (text) => text.replace(/[\\,;]/g, (c) => '\\' + c);
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//team-matching//KO', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    'UID:' + day + start + '-' + Date.now() + '@team-matching',
    'DTSTAMP:' + now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;TZID=Asia/Seoul:' + stamp(first, start),
    'DTEND;TZID=Asia/Seoul:' + stamp(first, end),
    'RRULE:FREQ=WEEKLY;BYDAY=' + ICS_DAY[day] + ';COUNT=' + WEEKS,
    'SUMMARY:' + escape(title),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n');
}

export function downloadMeetingIcs(meeting) {
  const url = URL.createObjectURL(new Blob([buildMeetingIcs(meeting)], { type: 'text/calendar;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'team-meeting.ics' });
  link.click();
  URL.revokeObjectURL(url);
}
