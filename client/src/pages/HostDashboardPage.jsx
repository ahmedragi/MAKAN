import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../lib/api';

const BOOKING_STATUS_META = {
  PENDING:            { label: 'Pending payment',   color: '#92400e', bg: '#fef3c7' },
  PAYMENT_PROCESSING: { label: 'Processing',        color: '#1e40af', bg: '#dbeafe' },
  CONFIRMED:          { label: 'Confirmed',          color: '#166534', bg: '#dcfce7' },
  FAILED:             { label: 'Failed',             color: '#991b1b', bg: '#fee2e2' },
  EXPIRED:            { label: 'Cancelled',          color: '#6b7280', bg: '#f3f4f6' },
};

export default function HostDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'listings';

  function setTab(t) { setSearchParams({ tab: t }); }

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
        <h1 style={{ fontSize: '1.4rem' }}>Host dashboard</h1>
        <Link to="/host/listings/new" className="btn btn-primary">+ New listing</Link>
      </div>

      {/* ── Tabs ── */}
      <div className="dashboard-tabs">
        <button
          className={`dashboard-tab ${tab === 'listings' ? 'active' : ''}`}
          onClick={() => setTab('listings')}
        >
          My listings
        </button>
        <button
          className={`dashboard-tab ${tab === 'bookings' ? 'active' : ''}`}
          onClick={() => setTab('bookings')}
        >
          Bookings
        </button>
      </div>

      {tab === 'listings' ? <ListingsTab /> : <BookingsTab />}
    </div>
  );
}

// ── Listings tab ───────────────────────────────────────────

function ListingsTab() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error,   setError]         = useState('');

  function load() {
    setLoading(true);
    api.get('/properties/host/mine')
      .then(({ data }) => setProperties(data.properties))
      .catch(() => setError('Failed to load your listings.'))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  async function toggleActive(property) {
    try {
      await api.patch(`/properties/${property.id}`, { isActive: !property.isActive });
      load();
    } catch { alert('Failed to update listing.'); }
  }

  async function onDelete(id) {
    if (!window.confirm('Deactivate this listing?')) return;
    try { await api.delete(`/properties/${id}`); load(); }
    catch { alert('Failed to delete listing.'); }
  }

  if (loading) return <p style={{ paddingTop: '1.5rem', color: '#6b7280' }}>Loading listings…</p>;
  if (error)   return <p className="alert alert-error">{error}</p>;

  if (properties.length === 0) return (
    <div style={{ textAlign: 'center', padding: '3rem 0', color: '#6b7280' }}>
      <p>You haven't created any listings yet.</p>
      <Link to="/host/listings/new" className="btn btn-primary" style={{ marginTop: '1rem' }}>
        Create your first listing
      </Link>
    </div>
  );

  return (
    <div className="dashboard-list" style={{ marginTop: '1.25rem' }}>
      {properties.map(p => (
        <div key={p.id} className={`dashboard-card ${!p.isActive ? 'inactive' : ''}`}>
          <div className="dashboard-card-img">
            {p.photos?.[0]
              ? <img src={p.photos[0]} alt={p.title} />
              : <div className="dashboard-card-img-placeholder" />}
          </div>
          <div className="dashboard-card-body">
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <span className={`status-badge ${p.isActive ? 'active' : 'inactive'}`}>
                {p.isActive ? 'Active' : 'Inactive'}
              </span>
            </div>
            <h3 style={{ margin: '0.3rem 0 0.2rem' }}>{p.title}</h3>
            <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>{p.location}</p>
            <p style={{ fontSize: '0.875rem', marginTop: '0.25rem' }}>
              EGP {Number(p.pricePerNight).toLocaleString('en-EG')} / night
              {' · '}
              <span style={{ color: '#6b7280' }}>{p._count.bookings} booking{p._count.bookings !== 1 ? 's' : ''}</span>
            </p>
          </div>
          <div className="dashboard-card-actions">
            <Link to={`/host/listings/${p.id}/edit`} className="btn btn-secondary" style={{ fontSize: '0.85rem' }}>Edit</Link>
            <button className="btn btn-secondary" style={{ fontSize: '0.85rem' }} onClick={() => toggleActive(p)}>
              {p.isActive ? 'Deactivate' : 'Reactivate'}
            </button>
            {!p.isActive && (
              <button
                className="btn"
                style={{ fontSize: '0.85rem', background: '#fee2e2', color: '#991b1b' }}
                onClick={() => onDelete(p.id)}
              >Delete</button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Bookings tab ───────────────────────────────────────────

function BookingsTab() {
  const [bookings,  setBookings]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [filter,    setFilter]    = useState('ALL');

  useEffect(() => {
    api.get('/bookings/host/mine')
      .then(({ data }) => setBookings(data.bookings))
      .catch(() => setError('Failed to load bookings.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p style={{ paddingTop: '1.5rem', color: '#6b7280' }}>Loading bookings…</p>;
  if (error)   return <p className="alert alert-error">{error}</p>;

  const statusOptions = ['ALL', 'PENDING', 'PAYMENT_PROCESSING', 'CONFIRMED', 'FAILED', 'EXPIRED'];
  const visible = filter === 'ALL' ? bookings : bookings.filter(b => b.status === filter);

  // Summary counts
  const confirmed  = bookings.filter(b => b.status === 'CONFIRMED').length;
  const pending    = bookings.filter(b => b.status === 'PENDING' || b.status === 'PAYMENT_PROCESSING').length;
  const revenue    = bookings
    .filter(b => b.status === 'CONFIRMED')
    .reduce((sum, b) => sum + Number(b.totalAmount), 0);

  return (
    <div style={{ marginTop: '1.25rem' }}>
      {/* ── Summary cards ── */}
      <div className="host-stats-row">
        <div className="host-stat-card">
          <p className="host-stat-value">{bookings.length}</p>
          <p className="host-stat-label">Total bookings</p>
        </div>
        <div className="host-stat-card">
          <p className="host-stat-value" style={{ color: '#166534' }}>{confirmed}</p>
          <p className="host-stat-label">Confirmed</p>
        </div>
        <div className="host-stat-card">
          <p className="host-stat-value" style={{ color: '#92400e' }}>{pending}</p>
          <p className="host-stat-label">Awaiting payment</p>
        </div>
        <div className="host-stat-card">
          <p className="host-stat-value" style={{ color: '#1d4ed8' }}>
            EGP {revenue.toLocaleString('en-EG')}
          </p>
          <p className="host-stat-label">Confirmed revenue</p>
        </div>
      </div>

      {/* ── Filter bar ── */}
      <div className="booking-filter-bar">
        {statusOptions.map(s => (
          <button
            key={s}
            className={`booking-filter-btn ${filter === s ? 'active' : ''}`}
            onClick={() => setFilter(s)}
          >
            {s === 'ALL' ? 'All' : (BOOKING_STATUS_META[s]?.label ?? s)}
            {s !== 'ALL' && (
              <span className="booking-filter-count">
                {bookings.filter(b => b.status === s).length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Booking list ── */}
      {visible.length === 0 && (
        <p style={{ color: '#6b7280', padding: '2rem 0', textAlign: 'center' }}>
          No bookings for this filter.
        </p>
      )}

      <div className="dashboard-list" style={{ marginTop: '0.75rem' }}>
        {visible.map(b => {
          const meta   = BOOKING_STATUS_META[b.status] || BOOKING_STATUS_META.PENDING;
          const nights = Math.round((new Date(b.checkOut) - new Date(b.checkIn)) / 86_400_000);
          return (
            <div key={b.id} className="host-booking-card">
              {/* Property thumbnail */}
              <div className="dashboard-card-img" style={{ width: 80, height: 60 }}>
                <div className="dashboard-card-img-placeholder" />
              </div>

              {/* Main info */}
              <div className="host-booking-card-body">
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className="status-badge" style={{ background: meta.bg, color: meta.color }}>
                    {meta.label}
                  </span>
                  {b.payment?.method && (
                    <span style={{ fontSize: '0.75rem', color: '#6b7280', background: '#f1f5f9', borderRadius: 4, padding: '0.15rem 0.5rem' }}>
                      {b.payment.method}
                    </span>
                  )}
                </div>
                <p style={{ fontWeight: 600, margin: '0.3rem 0 0.15rem', fontSize: '0.925rem' }}>
                  {b.property.title}
                </p>
                <p style={{ fontSize: '0.825rem', color: '#57606a' }}>
                  {formatDate(b.checkIn)} → {formatDate(b.checkOut)}
                  {' · '}{nights} night{nights > 1 ? 's' : ''}
                </p>
              </div>

              {/* Guest info */}
              <div className="host-booking-guest">
                <p style={{ fontWeight: 600, fontSize: '0.875rem' }}>{b.guest?.name}</p>
                <p style={{ fontSize: '0.78rem', color: '#6b7280' }}>{b.guest?.email}</p>
              </div>

              {/* Amount */}
              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <p style={{ fontWeight: 700, fontSize: '0.95rem' }}>
                  EGP {Number(b.totalAmount).toLocaleString('en-EG')}
                </p>
                <p style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.15rem' }}>
                  {formatDateShort(b.createdAt)}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function formatDate(str) {
  if (!str) return '';
  return new Date(str).toLocaleDateString('en-EG', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatDateShort(str) {
  if (!str) return '';
  return new Date(str).toLocaleDateString('en-EG', { day: 'numeric', month: 'short' });
}
