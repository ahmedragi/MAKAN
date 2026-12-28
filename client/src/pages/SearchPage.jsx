import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { destinationFor, destinationFromSearch } from '../lib/destinations';
import { formatDay, plural } from '../lib/format';
import useTitle from '../lib/useTitle';
import SearchForm from '../components/SearchForm';
import PropertyCard, { PropertyGridSkeleton } from '../components/PropertyCard';

export default function SearchPage() {
  // The URL is the single source of truth, so back/forward and shared links all work
  const [searchParams, setSearchParams] = useSearchParams();
  const location = searchParams.get('location') || '';
  const checkIn  = searchParams.get('checkIn')  || '';
  const checkOut = searchParams.get('checkOut') || '';
  const destination = destinationFromSearch(location); // landing page links such as ?location=Sahel
  const place = destination?.name ?? location;

  const [properties, setProperties] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [attempt, setAttempt]       = useState(0);

  useTitle(location ? `Stays in ${place}` : 'Browse stays');

  useEffect(() => {
    let stale = false;
    setLoading(true);
    setError('');
    const params = {};
    // Hosts write "North Coast", guests search "Sahel": whole destinations are matched here
    if (location && !destination) params.location = location;
    if (checkIn && checkOut) Object.assign(params, { checkIn, checkOut });

    api.get('/properties', { params })
      .then(({ data }) => {
        if (stale) return;
        setProperties(destination
          ? data.properties.filter(p => destinationFor(p.location)?.key === destination.key)
          : data.properties);
      })
      .catch(() => { if (!stale) setError("We couldn't load stays. Check your connection and try again."); })
      .finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [location, checkIn, checkOut, destination, attempt]);

  return (
    <div className="container page-body">
      <SearchForm initial={{ location, checkIn, checkOut }} onSearch={values => setSearchParams(values)} busy={loading} />

      <div className="results-head">
        <h1 className="page-title">{place ? `Stays in ${place}` : 'All stays'}</h1>
        <p className="muted" aria-live="polite">
          {loading ? 'Loading stays…' : !error && (
            <>{plural(properties.length, 'stay')}{checkIn && checkOut && ` free ${formatDay(checkIn, 'short')} to ${formatDay(checkOut, 'short')}`}</>
          )}
        </p>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error} <button type="button" className="link-btn" onClick={() => setAttempt(n => n + 1)}>Try again</button>
        </div>
      )}

      {loading ? <PropertyGridSkeleton /> : (
        <div className="property-grid">
          {!error && properties.map(p => <PropertyCard key={p.id} property={p} checkIn={checkIn} checkOut={checkOut} />)}
        </div>
      )}

      {!loading && !error && properties.length === 0 && (
        <div className="empty-state">
          <h2>No stays {place ? `in ${place}` : ''} {checkIn && checkOut ? 'for those dates' : 'yet'}</h2>
          <p>{checkIn && checkOut ? 'Try different dates, or look somewhere else.' : 'Try somewhere else.'}</p>
          <Link to="/search" className="btn btn-secondary">See all stays</Link>
        </div>
      )}
    </div>
  );
}
