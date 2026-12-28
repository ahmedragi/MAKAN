import { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import useTitle from '../lib/useTitle';
import Icon from '../components/Icon';

const STATUS_META = {
  success: {
    label: 'Payment received',
    sub:   'Your booking is confirmed as soon as the payment clears, usually within a minute.',
    tone:  'success', icon: 'check',
  },
  pending: {
    label: 'Payment pending',
    sub:   'Pay at any Fawry kiosk to confirm your booking.',
    tone:  'warning', icon: 'clock',
  },
  failed: {
    label: 'Payment failed',
    sub:   'Your payment didn\'t go through. Open the booking to see where it stands.',
    tone:  'danger', icon: 'close',
  },
};

export default function PaymentReturnPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Paymob returns ?success=true/false&pending=true/false&txnResponseCode=...
  const success     = searchParams.get('success') === 'true';
  const pending     = searchParams.get('pending') === 'true';
  const orderId     = searchParams.get('order'); // `id` is Paymob's transaction, not the order

  const statusKey = success ? 'success' : pending ? 'pending' : 'failed';
  const meta = STATUS_META[statusKey];
  useTitle(meta.label);

  // Try to find which booking this relates to via the payment record
  const [bookingId, setBookingId] = useState(null);
  const [loading,   setLoading]   = useState(!!orderId);

  useEffect(() => {
    if (!orderId) { setLoading(false); return; }
    api.get(`/payments/by-order/${encodeURIComponent(orderId)}`)
      .then(({ data }) => setBookingId(data.bookingId))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orderId]);

  return (
    <div className="container container-narrow page-body">
      <div className={`status-panel tone-${meta.tone}`}>
        <Icon name={meta.icon} size={28} />
        <div>
          <h1>{meta.label}</h1>
          <p>{meta.sub}</p>
        </div>
      </div>

      {statusKey === 'pending' && (
        <section className="steps">
          <h2>How to pay at Fawry</h2>
          <ol>
            <li>Visit any Fawry kiosk near you</li>
            <li>Ask for <strong>e-commerce payments</strong></li>
            <li>Give the reference number shown at checkout</li>
            <li>Pay in cash. Your booking confirms automatically</li>
          </ol>
        </section>
      )}

      <div className="action-row">
        {!loading && bookingId && (
          <Link to={`/bookings/${bookingId}/confirmation`} className="btn btn-primary">View booking</Link>
        )}
        <Link to="/my-bookings" className="btn btn-secondary">My bookings</Link>
        {statusKey === 'failed' && (
          <button className="btn btn-secondary" onClick={() => navigate(-1)}>Go back</button>
        )}
        <Link to="/search" className="btn btn-secondary">Browse more stays</Link>
      </div>
    </div>
  );
}
