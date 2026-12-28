import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { egp, formatDay, nightsBetween, plural } from '../lib/format';
import useTitle from '../lib/useTitle';
import { DestinationTag, Thumb } from '../components/PropertyCard';
import StatusBadge, { bookingStatus } from '../components/StatusBadge';

export default function GuestDashboardPage() {
  const [bookings, setBookings] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');

  useTitle('My bookings');

  useEffect(() => {
    api.get('/users/me/bookings')
      .then(({ data }) => setBookings(data.bookings))
      .catch(() => setError('Failed to load your bookings.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container page-body">
      <h1 className="page-title">My bookings</h1>

      {loading && <p className="muted" role="status">Loading your bookings…</p>}
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      {!loading && !error && bookings.length === 0 && (
        <div className="empty-state">
          <h2>No bookings yet</h2>
          <p>When you reserve a stay, you'll find its dates and payment here.</p>
          <Link to="/search" className="btn btn-primary">Browse stays</Link>
        </div>
      )}

      <div className="row-list">
        {bookings.map(b => {
          const meta = bookingStatus(b.status);
          return (
            <Link key={b.id} to={`/bookings/${b.id}/confirmation`} className="row-card row-link">
              <div className="thumb"><Thumb src={b.property.photos?.[0]} width={300} /></div>
              <div className="row-body">
                <DestinationTag location={b.property.location} />
                <h2>{b.property.title}</h2>
                <p className="muted">
                  {formatDay(b.checkIn, 'short')} to {formatDay(b.checkOut, 'medium')} · {plural(nightsBetween(b.checkIn, b.checkOut), 'night')}
                </p>
              </div>
              <div className="row-end">
                <StatusBadge tone={meta.tone} icon={meta.icon}>{meta.label}</StatusBadge>
                <strong>{egp(b.totalAmount)}</strong>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
