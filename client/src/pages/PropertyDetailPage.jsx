import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import AvailabilityCalendar from '../components/AvailabilityCalendar';

export default function PropertyDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [property, setProperty] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  // Dates pre-filled from search
  const [checkIn,  setCheckIn]  = useState(searchParams.get('checkIn')  || '');
  const [checkOut, setCheckOut] = useState(searchParams.get('checkOut') || '');
  const [photo, setPhoto]       = useState(0);

  useEffect(() => {
    api.get(`/properties/${id}`)
      .then(({ data }) => setProperty(data.property))
      .catch(() => setError('Property not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="container" style={{ paddingTop: '2rem' }}>Loading…</div>;
  if (error)   return <div className="container" style={{ paddingTop: '2rem' }}><p className="alert alert-error">{error}</p></div>;

  const bookedRanges = property.bookings.map(b => ({
    start: new Date(b.checkIn),
    end:   new Date(b.checkOut),
  }));

  const nights = checkIn && checkOut
    ? Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000)
    : 0;
  const total = nights > 0 ? nights * Number(property.pricePerNight) : 0;

  function onBook() {
    if (!user) { navigate('/login'); return; }
    navigate(`/book/${property.id}?checkIn=${checkIn}&checkOut=${checkOut}`);
  }

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      {/* ── Photo gallery ── */}
      {property.photos?.length > 0 && (
        <div className="detail-gallery">
          <img
            className="detail-gallery-main"
            src={property.photos[photo]}
            alt={property.title}
          />
          {property.photos.length > 1 && (
            <div className="detail-gallery-thumbs">
              {property.photos.map((url, i) => (
                <img
                  key={i}
                  src={url}
                  alt=""
                  className={`detail-gallery-thumb ${i === photo ? 'active' : ''}`}
                  onClick={() => setPhoto(i)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <div className="detail-layout">
        {/* ── Left: info ── */}
        <div className="detail-main">
          <p className="property-card-location">{property.location}</p>
          <h1 style={{ fontSize: '1.6rem', margin: '0.25rem 0 0.75rem' }}>{property.title}</h1>
          <p style={{ color: '#57606a', lineHeight: 1.7 }}>{property.description}</p>

          {property.amenities?.length > 0 && (
            <div style={{ marginTop: '1.5rem' }}>
              <h2 style={{ fontSize: '1rem', marginBottom: '0.6rem' }}>Amenities</h2>
              <div className="amenity-list">
                {property.amenities.map(a => (
                  <span key={a} className="amenity-tag">{a}</span>
                ))}
              </div>
            </div>
          )}

          <div style={{ marginTop: '2rem' }}>
            <h2 style={{ fontSize: '1rem', marginBottom: '0.75rem' }}>Availability</h2>
            <AvailabilityCalendar bookedRanges={bookedRanges} />
          </div>
        </div>

        {/* ── Right: booking panel ── */}
        <div className="detail-sidebar">
          <div className="booking-panel">
            <p style={{ fontSize: '1.3rem', fontWeight: 700 }}>
              EGP {Number(property.pricePerNight).toLocaleString('en-EG')}
              <span style={{ fontSize: '0.95rem', fontWeight: 400, color: '#6b7280' }}> / night</span>
            </p>

            <div className="form-group" style={{ marginTop: '1rem' }}>
              <label>Check-in</label>
              <input type="date" value={checkIn} onChange={e => setCheckIn(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Check-out</label>
              <input type="date" value={checkOut} onChange={e => setCheckOut(e.target.value)} />
            </div>

            {nights > 0 && (
              <div className="price-breakdown">
                <span>EGP {Number(property.pricePerNight).toLocaleString('en-EG')} × {nights} night{nights > 1 ? 's' : ''}</span>
                <strong>EGP {total.toLocaleString('en-EG')}</strong>
              </div>
            )}

            <button
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '1rem' }}
              disabled={nights <= 0}
              onClick={onBook}
            >
              {nights <= 0 ? 'Select dates to book' : 'Reserve'}
            </button>

            <p style={{ fontSize: '0.8rem', color: '#6b7280', textAlign: 'center', marginTop: '0.5rem' }}>
              You won't be charged yet
            </p>
          </div>

          <p style={{ marginTop: '1rem', fontSize: '0.85rem', color: '#6b7280' }}>
            Hosted by <strong>{property.host?.name}</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
