import { useState, useEffect } from 'react';
import { addDays, todayIso } from '../lib/format';
import Icon from './Icon';

/** Place + dates. Calls onSearch with only the fields that are filled in. */
export default function SearchForm({ initial = {}, onSearch, busy = false }) {
  const [form, setForm] = useState({ location: '', checkIn: '', checkOut: '' });

  // Follow the URL (back/forward, shared links)
  useEffect(() => {
    setForm({
      location: initial.location || '',
      checkIn:  initial.checkIn  || '',
      checkOut: initial.checkOut || '',
    });
  }, [initial.location, initial.checkIn, initial.checkOut]);

  const today = todayIso();

  function onChange(e) {
    const { name, value } = e.target;
    setForm(f => {
      const next = { ...f, [name]: value };
      // Keep the range valid: moving check-in past check-out pushes check-out along
      if (name === 'checkIn' && value && next.checkOut && next.checkOut <= value) {
        next.checkOut = addDays(value, 1);
      }
      return next;
    });
  }

  function onSubmit(e) {
    e.preventDefault();
    onSearch(Object.fromEntries(Object.entries(form).filter(([, v]) => v)));
  }

  return (
    <form onSubmit={onSubmit} className="search-bar" role="search">
      <div className="search-field search-field-wide">
        <label htmlFor="search-location">Where</label>
        <input
          id="search-location" name="location" autoComplete="off"
          placeholder="Anywhere in Egypt" value={form.location} onChange={onChange}
        />
      </div>
      <div className="search-field">
        <label htmlFor="search-in">Check-in</label>
        <input
          id="search-in" name="checkIn" type="date" min={today}
          value={form.checkIn} onChange={onChange} required={!!form.checkOut}
        />
      </div>
      <div className="search-field">
        <label htmlFor="search-out">Check-out</label>
        <input
          id="search-out" name="checkOut" type="date" min={addDays(form.checkIn || today, 1)}
          value={form.checkOut} onChange={onChange} required={!!form.checkIn}
        />
      </div>
      <button className="btn btn-primary" type="submit" disabled={busy}>
        <Icon name="search" /> Search
      </button>
    </form>
  );
}
