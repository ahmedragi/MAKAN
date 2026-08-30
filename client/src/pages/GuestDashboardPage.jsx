import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

const STATUS_META = {
  PENDING:            { label: 'Pending payment',    color: '#92400e', bg: '#fef3c7' },
  PAYMENT_PROCESSING: { label: 'Processing',         color: '#1e40af', bg: '#dbeafe' },
  CONFIRMED:          { label: 'Confirmed',           color: '#166534', bg: '#dcfce7' },
  FAILED:             { label: 'Failed',              color: '#991b1b', bg: '#fee2e2' },
  EXPIRED:            { label: 'Cancelled',           color: '#6b7280', bg: '#f3f4f6' },
};

export default function GuestDashboardPage() {
  const [bookings, setBookings] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState('');

  useEffect(() => {
    api.get('/users/me/bookings')
      .then(({ data }) => setBookings(data.bookings))
      .catch(() => setError('Failed to load your bookings.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="container" style={{ paddingTop: '2rem' }}>Loading…</div>;

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      <h1 style={{ fontSize: '1.4rem', marginBottom: '1.5rem' }}>My bookings</h1>

      {error && <p className="alert alert-error">{error}</p>}

      {bookings.length === 0 && !error && (
        <div style={{ textAlign: 'center', padding: '3rem 0', color: '#6b7280' }}>
          <p>You haven't made any bookings yet.</p>
          <Link to="/search" className="btn btn-primary" style={{ marginTop: '1rem' }}>
            Browse stays
          </Link>
        </div>
      )}

      <div className="dashboard-list">
        {bookings.map(b => {
          const meta   = STATUS_META[b.status] || STATUS_META.PENDING;
          const nights = Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / 86_400_000);
          return (
            <Link key={b.id} to={`/bookings/${b.id}/confirmation`} className="booking-card">
              <div className="dashboard-card-img">
                {b.property.photos?.[0]
                  ? <img src={b.property.photos[0]} alt={b.property.title} />
                  : <div className="dashboard-card-img-placeholder" />}
              </div>
              <div className="dashboard-card-body">
                <p style={{ fontSize: '0.78rem', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {b.property.location}
                </p>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 600, margin: '0.2rem 0' }}>{b.property.title}</h3>
                <p style={{ fontSize: '0.85rem', color: '#57606a' }}>
                  {formatDate(b.checkIn)} → {formatDate(b.checkOut)} · {nights} night{nights > 1 ? 's' : ''}
                </p>
                <p style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                  EGP {Number(b.totalAmount).toLocaleString('en-EG')}
                </p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.4rem', flexShrink: 0 }}>
                <span
                  className="status-badge"
                  style={{ background: meta.bg, color: meta.color }}
                >
                  {meta.label}
                </span>
                {b.payment && (
                  <span style={{ fontSize: '0.75rem', color: '#6b7280' }}>
                    {b.payment.method || 'No payment yet'}
                  </span>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleDateString('en-EG', { day: 'numeric', month: 'short' });
}
