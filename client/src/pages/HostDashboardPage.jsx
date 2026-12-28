import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { egp, formatDay, isoDay, nightsBetween, plural } from '../lib/format';
import useTitle from '../lib/useTitle';
import Icon from '../components/Icon';
import { DestinationTag, Thumb } from '../components/PropertyCard';
import StatusBadge, { BOOKING_STATUS, bookingStatus } from '../components/StatusBadge';

export default function HostDashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get('tab') || 'listings';

  function setTab(t) { setSearchParams({ tab: t }); }

  useTitle('Host dashboard');

  return (
    <div className="container page-body">
      <div className="section-head">
        <h1 className="page-title">Host dashboard</h1>
        <Link to="/host/listings/new" className="btn btn-primary"><Icon name="plus" /> New listing</Link>
      </div>

      <div className="tabs" role="group" aria-label="Dashboard view">
        <button type="button" aria-pressed={tab === 'listings'} onClick={() => setTab('listings')}>Listings</button>
        <button type="button" aria-pressed={tab === 'bookings'} onClick={() => setTab('bookings')}>Bookings</button>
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
  const [actionError, setActionError] = useState('');

  function load() {
    api.get('/properties/host/mine')
      .then(({ data }) => setProperties(data.properties))
      .catch(() => setError('Failed to load your listings.'))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  async function toggleActive(property) {
    setActionError('');
    try {
      await api.patch(`/properties/${property.id}`, { isActive: !property.isActive });
      load();
    } catch { setActionError('Could not update that listing. Please try again.'); }
  }

  if (loading) return <p className="muted" role="status">Loading listings…</p>;
  if (error)   return <p className="alert alert-error" role="alert">{error}</p>;

  if (properties.length === 0) return (
    <div className="empty-state">
      <h2>No listings yet</h2>
      <p>Add photos, a price and a location, and guests can start booking.</p>
      <Link to="/host/listings/new" className="btn btn-primary">Create your first listing</Link>
    </div>
  );

  return (
    <>
      {actionError && <p className="alert alert-error" role="alert">{actionError}</p>}
      <div className="row-list">
        {properties.map(p => (
          <div key={p.id} className="row-card">
            <div className={`thumb ${p.isActive ? '' : 'thumb-off'}`}><Thumb src={p.photos?.[0]} width={300} /></div>
            <div className="row-body">
              <div className="tag-row">
                <StatusBadge tone={p.isActive ? 'success' : 'neutral'}>{p.isActive ? 'Live' : 'Hidden'}</StatusBadge>
                <DestinationTag location={p.location} />
              </div>
              <h2>{p.title}</h2>
              <p className="muted">{p.location}</p>
              <p>{egp(p.pricePerNight)} / night <span className="muted">· {plural(p._count.bookings, 'booking')}</span></p>
            </div>
            <div className="row-actions">
              <Link to={`/host/listings/${p.id}/edit`} className="btn btn-secondary btn-small">Edit</Link>
              <button type="button" className="btn btn-secondary btn-small" onClick={() => toggleActive(p)}>
                {p.isActive ? 'Hide' : 'Make live'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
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

  if (loading) return <p className="muted" role="status">Loading bookings…</p>;
  if (error)   return <p className="alert alert-error" role="alert">{error}</p>;

  const statusOptions = ['ALL', 'PENDING', 'PAYMENT_PROCESSING', 'CONFIRMED', 'FAILED', 'EXPIRED'];
  const visible = filter === 'ALL' ? bookings : bookings.filter(b => b.status === filter);

  // Summary counts
  const confirmed  = bookings.filter(b => b.status === 'CONFIRMED').length;
  const pending    = bookings.filter(b => b.status === 'PENDING' || b.status === 'PAYMENT_PROCESSING').length;
  const revenue    = bookings
    .filter(b => b.status === 'CONFIRMED')
    .reduce((sum, b) => sum + Number(b.totalAmount), 0);

  return (
    <>
      <dl className="stats">
        <div><dt>Confirmed revenue</dt><dd>{egp(revenue)}</dd></div>
        <div><dt>Confirmed</dt><dd>{confirmed}</dd></div>
        <div><dt>Awaiting payment</dt><dd>{pending}</dd></div>
        <div><dt>All bookings</dt><dd>{bookings.length}</dd></div>
      </dl>

      <div className="chip-row" role="group" aria-label="Filter by status">
        {statusOptions.map(s => (
          <button key={s} type="button" className="chip" aria-pressed={filter === s} onClick={() => setFilter(s)}>
            {s === 'ALL' ? 'All' : BOOKING_STATUS[s].label}
            <span className="chip-count">{s === 'ALL' ? bookings.length : bookings.filter(b => b.status === s).length}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 && (
        <div className="empty-state">
          <h2>{bookings.length === 0 ? 'No bookings yet' : 'Nothing with this status'}</h2>
          <p>{bookings.length === 0 ? 'New reservations will show up here.' : 'Choose another filter to see the rest.'}</p>
        </div>
      )}

      <div className="row-list">
        {visible.map(b => {
          const refundDue = b.status === 'EXPIRED' && b.payment?.status === 'PAID';
          const meta = refundDue ? { ...bookingStatus('FAILED'), label: 'Refund due' } : bookingStatus(b.status);
          const [day, month] = [Number(isoDay(b.checkIn).slice(8)), formatDay(b.checkIn, 'short').replace(/[\d\s]/g, '')];
          return (
            <Link key={b.id} to={`/bookings/${b.id}/confirmation`} className="row-card row-link">
              <div className="date-tile" aria-hidden="true"><strong>{day}</strong>{month}</div>
              <div className="row-body">
                <h2>{b.property.title}</h2>
                <p className="muted">
                  {formatDay(b.checkIn, 'short')} to {formatDay(b.checkOut, 'medium')} · {plural(nightsBetween(b.checkIn, b.checkOut), 'night')}
                </p>
                <p>{b.guest?.name} <span className="muted break">{b.guest?.email}</span></p>
              </div>
              <div className="row-end">
                <StatusBadge tone={meta.tone} icon={meta.icon}>{meta.label}</StatusBadge>
                <strong>{egp(b.totalAmount)}</strong>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
