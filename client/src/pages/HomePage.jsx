import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { DESTINATIONS, destinationFor } from '../lib/destinations';
import { plural } from '../lib/format';
import useTitle from '../lib/useTitle';
import SearchForm from '../components/SearchForm';
import PropertyCard, { PropertyGridSkeleton } from '../components/PropertyCard';
import Icon from '../components/Icon';
import { ArabicWord } from '../components/Logo';

const PAYMENT_METHODS = [
  { icon: 'card',  name: 'Bank cards and Meeza', note: 'Pay online in Egyptian pounds' },
  { icon: 'store', name: 'Fawry',                note: 'Pay in cash at a kiosk' },
  { icon: 'phone', name: 'Mobile wallets',       note: 'Approve it from your phone' },
];

export default function HomePage() {
  useTitle('');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [placeKey, setPlaceKey] = useState(DESTINATIONS[0].key);
  const [stays, setStays] = useState(null); // null while loading, [] if none or unavailable

  useEffect(() => {
    api.get('/properties')
      .then(({ data }) => setStays(data.properties))
      .catch(() => setStays([]));
  }, []);

  const canHost = !user || user.role === 'HOST';
  const place = DESTINATIONS.find(d => d.key === placeKey);
  const count = stays?.filter(p => destinationFor(p.location)?.key === placeKey).length ?? 0;

  return (
    <>
      <div data-destination={place.key}>
        <section className="hero">
          {DESTINATIONS.map((d, i) => (
            <img
              key={d.key} alt="" className={`hero-photo ${d === place ? 'on' : ''}`}
              srcSet={[800, 1400, 2200].map(w => `${d.photo}&w=${w} ${w}w`).join(', ')}
              sizes="100vw" src={`${d.photo}&w=1400`} fetchpriority={i === 0 ? 'high' : 'low'}
            />
          ))}
          <div className="container hero-inner">
            <div>
              <div className="motif" />
              <h1>Find your makan {place.phrase}</h1>
              <p className="hero-lead">{place.tagline}</p>
              <Link to={`/search?location=${place.name}`} className="btn hero-go">
                {count > 0 ? `See ${plural(count, 'stay')}` : 'Explore'} {place.phrase} <Icon name="arrow" size={18} />
              </Link>
            </div>
            <div className="place-picker" role="group" aria-label="Choose a destination">
              {DESTINATIONS.map(d => (
                <button key={d.key} type="button" aria-pressed={d === place} onClick={() => setPlaceKey(d.key)}>
                  <span className="place-window"><img src={`${d.photo}&w=300&h=400`} alt="" /></span>
                  <span className="place-arabic" lang="ar" dir="rtl">{d.arabic}</span>
                  <span className="place-name">{d.name}</span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <div className="container hero-search">
          <SearchForm onSearch={values => navigate(`/search?${new URLSearchParams(values)}`)} />
        </div>
      </div>

      {(stays === null || stays.length > 0) && (
        <section className="container section">
          <div className="section-head">
            <h2>Newest stays</h2>
            <Link to="/search" className="text-link">See all stays</Link>
          </div>
          {stays === null
            ? <PropertyGridSkeleton count={3} />
            : <div className="property-grid">{stays.slice(0, stays.length < 6 ? 3 : 6).map(p => <PropertyCard key={p.id} property={p} />)}</div>}
        </section>
      )}

      <section className="container section">
        <h2>Pay the way you already do</h2>
        <ul className="pay-list">
          {PAYMENT_METHODS.map(m => (
            <li key={m.name}>
              <Icon name={m.icon} size={26} />
              <div><strong>{m.name}</strong><p className="muted">{m.note}</p></div>
            </li>
          ))}
        </ul>
      </section>

      <section className="name-band">
        <div className="container">
          <div>
            <h2>Makan means place</h2>
            <p>
              It's the everyday Arabic word for where you are, and where you'd rather be.
              {canHost && ' If you have one guests would love, list it and manage every booking from one dashboard.'}
            </p>
            {canHost && (
              <Link to={user ? '/host/listings/new' : '/signup?role=host'} className="btn hero-go">
                {user ? 'Add a listing' : 'Become a host'}
              </Link>
            )}
          </div>
          <ArabicWord className="word" />
        </div>
      </section>
    </>
  );
}
