import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../lib/api';

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [form, setForm] = useState({
    location: searchParams.get('location') || '',
    checkIn:  searchParams.get('checkIn')  || '',
    checkOut: searchParams.get('checkOut') || '',
  });
  const [properties, setProperties] = useState([]);
  const [loading, setLoading]       = useState(false);
  const [searched, setSearched]     = useState(false);
  const [error, setError]           = useState('');

  // Run search on mount if params already present (e.g. back navigation)
  useEffect(() => {
    if (form.location || (form.checkIn && form.checkOut)) runSearch(form);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  }

  async function runSearch(values) {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (values.location) params.location = values.location;
      if (values.checkIn)  params.checkIn  = values.checkIn;
      if (values.checkOut) params.checkOut = values.checkOut;
      const { data } = await api.get('/properties', { params });
      setProperties(data.properties);
      setSearched(true);
    } catch {
      setError('Search failed, please try again.');
    } finally {
      setLoading(false);
    }
  }

  function onSubmit(e) {
    e.preventDefault();
    setSearchParams({
      ...(form.location && { location: form.location }),
      ...(form.checkIn  && { checkIn:  form.checkIn }),
      ...(form.checkOut && { checkOut: form.checkOut }),
    });
    runSearch(form);
  }

  return (
    <div className="container" style={{ paddingTop: '2rem' }}>
      {/* ── Search bar ── */}
      <form onSubmit={onSubmit} className="search-bar">
        <div className="search-field">
          <label>Destination</label>
          <input
            name="location"
            placeholder="e.g. North Coast, Gouna…"
            value={form.location}
            onChange={onChange}
          />
        </div>
        <div className="search-field">
          <label>Check-in</label>
          <input name="checkIn" type="date" value={form.checkIn} onChange={onChange} />
        </div>
        <div className="search-field">
          <label>Check-out</label>
          <input name="checkOut" type="date" value={form.checkOut} onChange={onChange} />
        </div>
        <button className="btn btn-primary search-btn" type="submit" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {/* ── Results ── */}
      {error && <p className="alert alert-error" style={{ marginTop: '1.5rem' }}>{error}</p>}

      {searched && !loading && (
        <p style={{ margin: '1.5rem 0 1rem', color: '#6b7280', fontSize: '0.9rem' }}>
          {properties.length === 0
            ? 'No properties found for your search.'
            : `${properties.length} propert${properties.length === 1 ? 'y' : 'ies'} found`}
        </p>
      )}

      <div className="property-grid">
        {properties.map(p => (
          <PropertyCard key={p.id} property={p} checkIn={form.checkIn} checkOut={form.checkOut} />
        ))}
      </div>
    </div>
  );
}

function PropertyCard({ property, checkIn, checkOut }) {
  const nights = checkIn && checkOut
    ? Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000)
    : null;

  return (
    <Link
      to={`/properties/${property.id}?checkIn=${checkIn}&checkOut=${checkOut}`}
      className="property-card"
    >
      <div className="property-card-img">
        {property.photos?.[0]
          ? <img src={property.photos[0]} alt={property.title} />
          : <div className="property-card-img-placeholder" />}
      </div>
      <div className="property-card-body">
        <p className="property-card-location">{property.location}</p>
        <h3 className="property-card-title">{property.title}</h3>
        <p className="property-card-price">
          <strong>EGP {Number(property.pricePerNight).toLocaleString('en-EG')}</strong> / night
          {nights > 0 && (
            <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>
              {' '}· EGP {(Number(property.pricePerNight) * nights).toLocaleString('en-EG')} total
            </span>
          )}
        </p>
      </div>
    </Link>
  );
}
