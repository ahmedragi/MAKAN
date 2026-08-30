/**
 * AvailabilityCalendar — shows the current month and the next,
 * highlighting booked (unavailable) dates.
 *
 * Props:
 *   bookedRanges: Array<{ start: Date, end: Date }>
 *     Each range is [start, end) — start is first booked night, end is checkout day.
 */
import { useState } from 'react';

const DAYS   = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

function isBooked(date, bookedRanges) {
  return bookedRanges.some(({ start, end }) => date >= start && date < end);
}

function buildMonth(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return { firstDay, daysInMonth };
}

export default function AvailabilityCalendar({ bookedRanges = [] }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [offset, setOffset] = useState(0); // months from today
  const base  = new Date(today.getFullYear(), today.getMonth() + offset, 1);
  const year  = base.getFullYear();
  const month = base.getMonth();
  const { firstDay, daysInMonth } = buildMonth(year, month);

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="calendar">
      <div className="calendar-header">
        <button
          type="button"
          className="cal-nav"
          onClick={() => setOffset(o => o - 1)}
          disabled={offset === 0}
        >‹</button>
        <span>{MONTHS[month]} {year}</span>
        <button type="button" className="cal-nav" onClick={() => setOffset(o => o + 1)}>›</button>
      </div>

      <div className="calendar-grid">
        {DAYS.map(d => <div key={d} className="cal-day-name">{d}</div>)}
        {cells.map((day, i) => {
          if (!day) return <div key={`e-${i}`} />;
          const date = new Date(year, month, day);
          const past    = date < today;
          const booked  = isBooked(date, bookedRanges);
          let cls = 'cal-day';
          if (past)   cls += ' past';
          if (booked) cls += ' booked';
          return (
            <div key={day} className={cls} title={booked ? 'Booked' : ''}>
              {day}
            </div>
          );
        })}
      </div>

      <div className="cal-legend">
        <span className="cal-legend-item"><span className="cal-swatch booked" /> Booked</span>
        <span className="cal-legend-item"><span className="cal-swatch available" /> Available</span>
      </div>
    </div>
  );
}
