export const egp = (amount) => `EGP ${Number(amount).toLocaleString('en-EG')}`;

export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* Stay dates are calendar days, not moments. They are handled as YYYY-MM-DD
   strings (which sort and compare correctly) so time zones can't shift them. */

export const isoDay = (value) => String(value ?? '').slice(0, 10);

export function toIso(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function todayIso() {
  const d = new Date();
  return toIso(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nightsBetween(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  return Math.round((new Date(isoDay(checkOut)) - new Date(isoDay(checkIn))) / 86_400_000);
}

/** True when [checkIn, checkOut) shares a night with any booked range. */
export function overlapsBooked(checkIn, checkOut, booked) {
  return booked.some(b => checkIn < b.checkOut && checkOut > b.checkIn);
}

const FORMATS = {
  long:   { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' },
  medium: { day: 'numeric', month: 'short', year: 'numeric' },
  short:  { day: 'numeric', month: 'short' },
};

export function formatDay(value, format = 'long') {
  if (!value) return '';
  return new Date(`${isoDay(value)}T00:00:00Z`)
    .toLocaleDateString('en-EG', { ...FORMATS[format], timeZone: 'UTC' });
}
