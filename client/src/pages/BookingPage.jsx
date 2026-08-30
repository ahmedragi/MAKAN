import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function BookingPage() {
  const { id: propertyId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const checkIn  = searchParams.get('checkIn')  || '';
  const checkOut = searchParams.get('checkOut') || '';

  const [property, setProperty] = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [booking,  setBooking]  = useState(false); // submitting
  const [error,    setError]    = useState('');

  const nights = checkIn && checkOut
    ? Math.round((new Date(checkOut) - new Date(checkIn)) / 86_400_000)
    : 0;

  useEffect(() => {
    if (!checkIn || !checkOut || nights < 1) {
      navigate(`/properties/${propertyId}`, { replace: true });
      return;
    }
    api.get(`/properties/${propertyId}`)
      .then(({ data }) => setProperty(data.property))
      .catch(() => setError('Property not found.'))
      .finally(() => setLoading(false));
  }, [propertyId]);

  async function onConfirm() {
    setError('');
    setBooking(true);
    try {
      const { data } = await api.post('/bookings', {
        propertyId,
        checkIn,
        checkOut,
      });
      navigate(`/bookings/${data.booking.id}/confirmation`);
    } catch (err) {
      setError(err.response?.data?.error || 'Booking failed. Please try again.');
      setBooking(false);
    }
  }

  if (loading) return <div className="container" style={{ paddingTop: '2rem' }}>Loading…</div>;
  if (error && !property) return <div className="container" style={{ paddingTop: '2rem' }}><p className="alert alert-error">{error}</p></div>;

  const total = property ? nights * Number(property.pricePerNight) : 0;

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      <h1 style={{ fontSize: '1.4rem', marginBottom: '1.5rem' }}>Confirm your booking</h1>

      <div className="booking-confirm-layout">
        {/* ── Left: summary ── */}
        <div className="booking-confirm-main">
          {/* Property snippet */}
          <div className="confirm-property-row">
            {property.photos?.[0] && (
              <img src={property.photos[0]} alt={property.title} className="confirm-property-img" />
            )}
            <div>
              <p style={{ fontSize: '0.8rem', color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {property.location}
              </p>
              <h2 style={{ fontSize: '1rem', fontWeight: 600, margin: '0.15rem 0' }}>{property.title}</h2>
            </div>
          </div>

          {/* Date summary */}
          <div className="confirm-dates">
            <div className="confirm-date-block">
              <p className="confirm-label">Check-in</p>
              <p className="confirm-value">{formatDate(checkIn)}</p>
            </div>
            <div className="confirm-date-divider" />
            <div className="confirm-date-block">
              <p className="confirm-label">Check-out</p>
              <p className="confirm-value">{formatDate(checkOut)}</p>
            </div>
            <div className="confirm-date-divider" />
            <div className="confirm-date-block">
              <p className="confirm-label">Duration</p>
              <p className="confirm-value">{nights} night{nights > 1 ? 's' : ''}</p>
            </div>
          </div>

          {/* Guest info */}
          <div style={{ marginTop: '1.5rem', padding: '1rem', background: '#f9fafb', borderRadius: 8 }}>
            <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '0.25rem' }}>Booking as</p>
            <p style={{ fontWeight: 600 }}>{user?.name}</p>
            <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>{user?.email}</p>
          </div>

          {/* Cancellation note */}
          <p style={{ marginTop: '1.25rem', fontSize: '0.85rem', color: '#6b7280', lineHeight: 1.6 }}>
            You can cancel a pending booking before payment is processed. Once confirmed, cancellation
            policies will apply (coming in a future update).
          </p>
        </div>

        {/* ── Right: price panel ── */}
        <div className="booking-confirm-sidebar">
          <div className="booking-panel">
            <h3 style={{ fontSize: '1rem', marginBottom: '1rem' }}>Price breakdown</h3>

            <div className="price-breakdown">
              <span>EGP {Number(property.pricePerNight).toLocaleString('en-EG')} × {nights} night{nights > 1 ? 's' : ''}</span>
              <span>EGP {total.toLocaleString('en-EG')}</span>
            </div>

            <div className="price-breakdown" style={{ borderTop: '1px solid #e5e7eb', paddingTop: '0.75rem', fontWeight: 700, fontSize: '1rem' }}>
              <span>Total</span>
              <span>EGP {total.toLocaleString('en-EG')}</span>
            </div>

            {error && <p className="alert alert-error" style={{ marginTop: '1rem' }}>{error}</p>}

            <button
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '1.25rem', fontSize: '1rem', padding: '0.75rem' }}
              onClick={onConfirm}
              disabled={booking}
            >
              {booking ? 'Confirming…' : 'Confirm & proceed to payment'}
            </button>

            <p style={{ fontSize: '0.8rem', color: '#6b7280', textAlign: 'center', marginTop: '0.5rem' }}>
              Payment will be handled securely via Paymob
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatDate(str) {
  if (!str) return '';
  return new Date(str + 'T00:00:00').toLocaleDateString('en-EG', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}
