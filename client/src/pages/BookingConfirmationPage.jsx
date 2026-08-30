import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';

const STATUS_META = {
  PENDING:            { label: 'Pending payment',     color: '#92400e', bg: '#fef3c7' },
  PAYMENT_PROCESSING: { label: 'Processing payment',  color: '#1e40af', bg: '#dbeafe' },
  CONFIRMED:          { label: 'Confirmed',            color: '#166534', bg: '#dcfce7' },
  FAILED:             { label: 'Payment failed',       color: '#991b1b', bg: '#fee2e2' },
  EXPIRED:            { label: 'Cancelled / Expired',  color: '#6b7280', bg: '#f3f4f6' },
};

export default function BookingConfirmationPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [paying,     setPaying]     = useState(false);
  const [payError,   setPayError]   = useState('');

  useEffect(() => {
    api.get(`/bookings/${id}`)
      .then(({ data }) => setBooking(data.booking))
      .catch(() => setError('Booking not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  async function onPay() {
    setPayError('');
    setPaying(true);
    try {
      const { data } = await api.post('/payments/initiate', { bookingId: id });
      // Redirect to Paymob hosted checkout
      window.location.href = data.redirectUrl;
    } catch (err) {
      setPayError(err.response?.data?.error || 'Could not initiate payment. Please try again.');
      setPaying(false);
    }
  }

  async function onCancel() {
    if (!window.confirm('Cancel this booking?')) return;
    setCancelling(true);
    try {
      const { data } = await api.patch(`/bookings/${id}/status`, { status: 'EXPIRED' });
      setBooking(b => ({ ...b, status: data.booking.status }));
    } catch (err) {
      alert(err.response?.data?.error || 'Could not cancel booking.');
    } finally {
      setCancelling(false);
    }
  }

  if (loading) return <div className="container" style={{ paddingTop: '2rem' }}>Loading…</div>;
  if (error)   return <div className="container" style={{ paddingTop: '2rem' }}><p className="alert alert-error">{error}</p></div>;

  const meta   = STATUS_META[booking.status] || STATUS_META.PENDING;
  const nights = Math.round((new Date(booking.checkOut) - new Date(booking.checkIn)) / 86_400_000);
  const isGuest = booking.guestId === user?.id;

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem', maxWidth: 620 }}>

      {/* Status header */}
      <div className="confirm-status-header" style={{ background: meta.bg }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <StatusIcon status={booking.status} />
          <div>
            <p style={{ fontSize: '0.8rem', color: meta.color, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Booking status
            </p>
            <p style={{ fontSize: '1.25rem', fontWeight: 700, color: meta.color }}>{meta.label}</p>
          </div>
        </div>
        <p style={{ fontSize: '0.78rem', color: '#6b7280', marginTop: '0.5rem' }}>
          Booking ID: <code style={{ fontSize: '0.75rem' }}>{booking.id}</code>
        </p>
      </div>

      {/* Property */}
      <div className="confirm-property-row" style={{ marginTop: '1.5rem' }}>
        {booking.property.photos?.[0] && (
          <img src={booking.property.photos[0]} alt={booking.property.title} className="confirm-property-img" />
        )}
        <div>
          <p style={{ fontSize: '0.78rem', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            {booking.property.location}
          </p>
          <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: '0.15rem 0' }}>{booking.property.title}</h2>
          <Link to={`/properties/${booking.property.id}`} style={{ fontSize: '0.8rem', color: '#3b82f6' }}>
            View listing
          </Link>
        </div>
      </div>

      {/* Dates */}
      <div className="confirm-dates" style={{ marginTop: '1.25rem' }}>
        <div className="confirm-date-block">
          <p className="confirm-label">Check-in</p>
          <p className="confirm-value">{formatDate(booking.checkIn)}</p>
        </div>
        <div className="confirm-date-divider" />
        <div className="confirm-date-block">
          <p className="confirm-label">Check-out</p>
          <p className="confirm-value">{formatDate(booking.checkOut)}</p>
        </div>
        <div className="confirm-date-divider" />
        <div className="confirm-date-block">
          <p className="confirm-label">Nights</p>
          <p className="confirm-value">{nights}</p>
        </div>
      </div>

      {/* Price */}
      <div className="price-breakdown" style={{ marginTop: '1.25rem' }}>
        <span>Total paid</span>
        <strong>EGP {Number(booking.totalAmount).toLocaleString('en-EG')}</strong>
      </div>

      {/* Payment info */}
      {booking.payment && (
        <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: '#6b7280' }}>
          Payment method: {booking.payment.method || 'Pending'} ·
          Status: {booking.payment.status}
        </div>
      )}

      {/* Actions */}
      {payError && <p className="alert alert-error" style={{ marginTop: '1rem' }}>{payError}</p>}
      <div style={{ marginTop: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        {isGuest && booking.status === 'PENDING' && (
          <>
            <button
              className="btn btn-primary"
              style={{ fontSize: '1rem', padding: '0.65rem 1.5rem' }}
              onClick={onPay}
              disabled={paying}
            >
              {paying ? 'Redirecting to payment…' : '💳 Pay now'}
            </button>
            <button
              className="btn"
              style={{ background: '#fee2e2', color: '#991b1b' }}
              onClick={onCancel}
              disabled={cancelling}
            >
              {cancelling ? 'Cancelling…' : 'Cancel booking'}
            </button>
          </>
        )}
        <Link to="/my-bookings" className="btn btn-secondary">My bookings</Link>
        <Link to="/search" className="btn btn-secondary">Browse more stays</Link>
      </div>

      {booking.status === 'PENDING' && (
        <div className="alert" style={{ background: '#fef3c7', color: '#92400e', marginTop: '1.5rem', fontSize: '0.875rem' }}>
          <strong>Next step:</strong> Click <strong>Pay now</strong> to complete your booking via
          Paymob — card, Meeza, Fawry, or mobile wallet.
        </div>
      )}
    </div>
  );
}

function StatusIcon({ status }) {
  const icons = {
    CONFIRMED:          '✓',
    PAYMENT_PROCESSING: '⟳',
    FAILED:             '✕',
    EXPIRED:            '○',
    PENDING:            '◷',
  };
  return (
    <span style={{ fontSize: '1.5rem' }}>{icons[status] || '◷'}</span>
  );
}

function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleDateString('en-EG', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}
