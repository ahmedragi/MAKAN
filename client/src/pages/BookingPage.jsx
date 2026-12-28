import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { destinationFor } from '../lib/destinations';
import { egp, nightsBetween, plural } from '../lib/format';
import useTitle from '../lib/useTitle';
import StaySummary from '../components/StaySummary';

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

  const nights = nightsBetween(checkIn, checkOut);
  useTitle('Confirm your booking');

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

  if (loading) return <div className="container page-body muted" role="status">Loading your booking…</div>;
  if (!property) return <div className="container page-body"><p className="alert alert-error" role="alert">{error}</p></div>;

  const total = nights * Number(property.pricePerNight);

  return (
    <div className="container page-body" data-destination={destinationFor(property.location)?.key ?? ''}>
      <h1 className="page-title">Confirm your booking</h1>

      <div className="detail-layout">
        <div className="detail-main">
          <StaySummary property={property} checkIn={checkIn} checkOut={checkOut} />
          <section>
            <h2>Booking as</h2>
            <p>{user?.name}</p>
            <p className="muted">{user?.email}</p>
          </section>
          <section>
            <h2>Changing your mind</h2>
            <p className="prose">You can cancel for free any time before you pay.</p>
          </section>
        </div>

        <aside className="detail-sidebar" aria-label="Price">
          <div className="booking-panel">
            <h2>Price</h2>
            <div className="price-row">
              <span>{egp(property.pricePerNight)} × {plural(nights, 'night')}</span>
              <span>{egp(total)}</span>
            </div>
            <div className="price-row price-total">
              <strong>Total</strong>
              <strong>{egp(total)}</strong>
            </div>
            {error && <p className="alert alert-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-block" onClick={onConfirm} disabled={booking}>
              {booking ? 'Confirming…' : 'Confirm booking'}
            </button>
            <p className="muted panel-note">You'll choose how to pay on the next step</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
