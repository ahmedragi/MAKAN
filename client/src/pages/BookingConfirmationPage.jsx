import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { destinationFor } from '../lib/destinations';
import { egp } from '../lib/format';
import useTitle from '../lib/useTitle';
import Icon from '../components/Icon';
import { bookingStatus } from '../components/StatusBadge';
import StaySummary from '../components/StaySummary';

const NEXT_STEP = {
  PENDING:            'Pay to hold these dates. They stay open to other guests until you do.',
  PAYMENT_PROCESSING: 'Your dates are on hold while you pay. Already paid by card, wallet or at Fawry? There\'s nothing more to do: this page updates once it clears.',
  CONFIRMED:          'You\'re all set. Your dates are secured.',
  FAILED:             'The payment didn\'t go through and the booking was closed. You can book the stay again.',
  EXPIRED:            'This booking is closed and nothing is owed.',
};

/** Booking status, adjusted for what happened to the payment. */
function describe({ status, payment }) {
  if (status === 'EXPIRED' && payment?.status === 'PAID') {
    return {
      ...bookingStatus('FAILED'), label: 'Refund due',
      text: 'Your payment arrived after this booking had closed. You are owed a full refund.',
    };
  }
  if (payment?.status === 'FAILED' && ['PENDING', 'PAYMENT_PROCESSING'].includes(status)) {
    return { ...bookingStatus('FAILED'), text: 'The payment didn\'t go through. You can try again or use another method.' };
  }
  return { ...bookingStatus(status), text: NEXT_STEP[status] };
}

export default function BookingConfirmationPage() {
  const { id } = useParams();
  const { user } = useAuth();

  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [paying,     setPaying]     = useState(false);
  const [payError,   setPayError]   = useState('');

  useTitle('Your booking');

  useEffect(() => {
    api.get(`/bookings/${id}`)
      .then(({ data }) => setBooking(data.booking))
      .catch(() => setError('Booking not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  // Payment is confirmed in the background, so check for a while instead of asking for a refresh
  const waiting = booking?.status === 'PAYMENT_PROCESSING';
  useEffect(() => {
    if (!waiting) return;
    let checks = 0;
    const timer = setInterval(() => {
      if (++checks >= 60) clearInterval(timer);
      api.get(`/bookings/${id}`).then(({ data }) => setBooking(data.booking)).catch(() => {});
    }, 5000);
    return () => clearInterval(timer);
  }, [id, waiting]);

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
    if (!window.confirm(waiting
      ? 'Cancel this booking? Only do this if you haven\'t paid.'
      : 'Cancel this booking?')) return;
    setPayError('');
    setCancelling(true);
    try {
      const { data } = await api.patch(`/bookings/${id}/status`, { status: 'EXPIRED' });
      setBooking(b => ({ ...b, status: data.booking.status }));
    } catch (err) {
      setPayError(err.response?.data?.error || 'Could not cancel the booking. Please try again.');
    } finally {
      setCancelling(false);
    }
  }

  if (loading) return <div className="container page-body muted" role="status">Loading your booking…</div>;
  if (error)   return <div className="container page-body"><p className="alert alert-error" role="alert">{error}</p></div>;

  const meta    = describe(booking);
  const isGuest = booking.guestId === user?.id;
  const canPay  = isGuest && ['PENDING', 'PAYMENT_PROCESSING'].includes(booking.status);
  const retry   = booking.status === 'PAYMENT_PROCESSING' || booking.payment?.status === 'FAILED';
  const paid    = booking.payment?.status === 'PAID';

  return (
    <div className="container container-narrow page-body" data-destination={destinationFor(booking.property.location)?.key ?? ''}>
      <div className={`status-panel tone-${meta.tone}`}>
        <Icon name={meta.icon} size={28} />
        <div>
          <h1>{meta.label}</h1>
          {isGuest && <p>{meta.text}</p>}
        </div>
      </div>

      <StaySummary property={booking.property} checkIn={booking.checkIn} checkOut={booking.checkOut}>
        <Link to={`/properties/${booking.property.id}`} className="text-link">View listing</Link>
      </StaySummary>

      <div className="price-row price-total">
        <span>{paid ? 'Total paid' : 'Total'}{paid && booking.payment.method && ` by ${booking.payment.method}`}</span>
        <strong>{egp(booking.totalAmount)}</strong>
      </div>

      {payError && <p className="alert alert-error" role="alert">{payError}</p>}

      {canPay && (
        <div className="action-row">
          <button className="btn btn-primary" onClick={onPay} disabled={paying}>
            <Icon name="card" /> {paying ? 'Opening payment…' : `${retry ? 'Try payment again' : `Pay ${egp(booking.totalAmount)}`}`}
          </button>
          <button className="btn btn-danger" onClick={onCancel} disabled={cancelling}>
            {cancelling ? 'Cancelling…' : 'Cancel booking'}
          </button>
        </div>
      )}
      {canPay && <p className="muted">Card, Meeza, Fawry or mobile wallet, handled securely by Paymob.</p>}

      <div className="action-row">
        {isGuest
          ? <Link to="/my-bookings" className="btn btn-secondary">My bookings</Link>
          : <Link to="/host/dashboard?tab=bookings" className="btn btn-secondary">Back to bookings</Link>}
        <Link to="/search" className="btn btn-secondary">Browse more stays</Link>
      </div>
      <p className="muted booking-ref">Booking ID {booking.id}</p>
    </div>
  );
}
