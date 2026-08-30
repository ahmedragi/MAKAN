import { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';

const STATUS_META = {
  success: {
    label:    'Payment confirmed!',
    sub:      'Your booking is confirmed. Check your email for details.',
    color:    '#166534',
    bg:       '#dcfce7',
    icon:     '✓',
  },
  pending: {
    label:    'Payment pending',
    sub:      'Your Fawry payment is pending. Pay at any Fawry kiosk to confirm your booking.',
    color:    '#92400e',
    bg:       '#fef3c7',
    icon:     '◷',
  },
  failed: {
    label:    'Payment failed',
    sub:      'Something went wrong with your payment. Please try again.',
    color:    '#991b1b',
    bg:       '#fee2e2',
    icon:     '✕',
  },
};

export default function PaymentReturnPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Paymob returns ?success=true/false&pending=true/false&txnResponseCode=...
  const success     = searchParams.get('success') === 'true';
  const pending     = searchParams.get('pending') === 'true';
  const intentionId = searchParams.get('intention_id') || searchParams.get('id');

  const statusKey = success ? 'success' : pending ? 'pending' : 'failed';
  const meta = STATUS_META[statusKey];

  // Try to find which booking this relates to via the payment record
  const [bookingId, setBookingId] = useState(null);
  const [loading,   setLoading]   = useState(!!intentionId);

  useEffect(() => {
    if (!intentionId) { setLoading(false); return; }
    // Poll our API to get the booking linked to this intention
    api.get(`/payments/by-intention/${intentionId}`)
      .then(({ data }) => setBookingId(data.bookingId))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [intentionId]);

  return (
    <div className="container" style={{ paddingTop: '3rem', paddingBottom: '4rem', maxWidth: 560 }}>
      {/* Status card */}
      <div
        className="confirm-status-header"
        style={{ background: meta.bg, textAlign: 'center', padding: '2.5rem 2rem' }}
      >
        <div style={{ fontSize: '3rem', marginBottom: '0.75rem' }}>{meta.icon}</div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, color: meta.color, marginBottom: '0.5rem' }}>
          {meta.label}
        </h1>
        <p style={{ color: meta.color, opacity: 0.85, lineHeight: 1.6 }}>{meta.sub}</p>
      </div>

      {/* Fawry instructions */}
      {statusKey === 'pending' && (
        <div className="alert" style={{ background: '#fef3c7', color: '#92400e', marginTop: '1.5rem', fontSize: '0.875rem', lineHeight: 1.7 }}>
          <strong>How to pay at Fawry:</strong>
          <ol style={{ marginTop: '0.5rem', paddingLeft: '1.25rem' }}>
            <li>Visit any Fawry kiosk or aman outlet near you</li>
            <li>Select <strong>E-Commerce Payments</strong></li>
            <li>Enter your reference number (shown in your email)</li>
            <li>Pay the amount in cash</li>
            <li>Your booking will be confirmed automatically</li>
          </ol>
        </div>
      )}

      {/* Actions */}
      <div style={{ marginTop: '2rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
        {!loading && bookingId && (
          <Link to={`/bookings/${bookingId}/confirmation`} className="btn btn-primary">
            View booking
          </Link>
        )}
        <Link to="/my-bookings" className="btn btn-secondary">My bookings</Link>
        {statusKey === 'failed' && (
          <button className="btn btn-secondary" onClick={() => navigate(-1)}>
            Try again
          </button>
        )}
        <Link to="/search" className="btn btn-secondary">Browse more stays</Link>
      </div>
    </div>
  );
}
