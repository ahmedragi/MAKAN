/**
 * AvailabilityCalendar — two months of availability that double as a date picker.
 *
 * Props:
 *   booked:   Array<{ checkIn, checkOut }> as YYYY-MM-DD. The checkout day itself is free.
 *   checkIn, checkOut: current selection (YYYY-MM-DD or '')
 *   onSelect: ({ checkIn, checkOut }) => void
 */
import { useState } from 'react';
import { formatDay, overlapsBooked, todayIso, toIso } from '../lib/format';
import Icon from './Icon';

const DAYS   = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

export default function AvailabilityCalendar({ booked = [], checkIn = '', checkOut = '', onSelect }) {
  const [offset, setOffset] = useState(0); // months from today
  const today = todayIso();
  const now   = new Date();
  const choosingCheckOut = checkIn && !checkOut;

  const isBooked = (iso) => booked.some(b => iso >= b.checkIn && iso < b.checkOut);
  const canCheckOutOn = (iso) =>
    choosingCheckOut && iso > checkIn && !overlapsBooked(checkIn, iso, booked);

  function pick(iso) {
    if (canCheckOutOn(iso)) onSelect({ checkIn, checkOut: iso });
    else onSelect({ checkIn: iso, checkOut: '' });
  }

  function renderMonth(shift) {
    const base  = new Date(now.getFullYear(), now.getMonth() + offset + shift, 1);
    const year  = base.getFullYear();
    const month = base.getMonth();
    const total = new Date(year, month + 1, 0).getDate();

    return (
      <div key={shift} className="calendar-month">
        <p className="calendar-title">{MONTHS[month]} {year}</p>
        <div className="calendar-grid">
          {DAYS.map(d => <div key={d} className="cal-day-name" aria-hidden="true">{d}</div>)}
          {Array.from({ length: total }, (_, i) => {
            const iso     = toIso(year, month, i + 1);
            const past    = iso < today;
            const taken   = isBooked(iso);
            const edge    = iso === checkIn || iso === checkOut;
            const between = checkIn && checkOut && iso > checkIn && iso < checkOut;
            const cls = ['cal-day', past && 'past', taken && 'booked', edge && 'edge', between && 'between']
              .filter(Boolean).join(' ');
            return (
              <button
                key={iso}
                type="button"
                className={cls}
                style={i === 0 ? { gridColumnStart: base.getDay() + 1 } : undefined}
                disabled={past || (taken && !canCheckOutOn(iso))}
                aria-pressed={edge}
                aria-label={`${formatDay(iso)}${taken ? ', booked' : ''}${iso === checkIn ? ', check-in' : ''}${iso === checkOut ? ', check-out' : ''}`}
                onClick={() => pick(iso)}
              >
                {i + 1}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="calendar">
      <div className="calendar-nav">
        <p className="muted" aria-live="polite">
          {choosingCheckOut ? 'Now choose your check-out day' : checkOut ? 'Choose a new check-in day to change your dates' : 'Choose your check-in day'}
        </p>
        <button type="button" className="icon-btn" aria-label="Previous month"
          onClick={() => setOffset(o => o - 1)} disabled={offset === 0}><Icon name="left" /></button>
        <button type="button" className="icon-btn" aria-label="Next month"
          onClick={() => setOffset(o => o + 1)}><Icon name="right" /></button>
      </div>
      <div className="calendar-months">{[0, 1].map(renderMonth)}</div>
      <div className="cal-legend">
        <span><i className="cal-swatch booked" /> Booked</span>
        <span><i className="cal-swatch edge" /> Your dates</span>
      </div>
    </div>
  );
}
