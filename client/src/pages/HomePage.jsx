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

const PAYMENT_METHODS = [
  { icon: 'card',  name: 'Bank cards and Meeza', note: 'Pay online in Egyptian pounds' },
  { icon: 'store', name: 'Fawry',                note: 'Pay in cash at a kiosk' },
  { icon: 'phone', name: 'Mobile wallets',       note: 'Approve it from your phone' },
];

export default function HomePage() {
  useTitle('');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [stays, setStays] = useState(null); // null while loading, [] if none or unavailable

  useEffect(() => {
    api.get('/properties')
      .then(({ data }) => setStays(data.properties))
      .catch(() => setStays([]));
  }, []);

  const countIn = (key) => stays?.filter(p => destinationFor(p.location)?.key === key).length ?? 0;

  return (
    <>
      <section className="hero container">
        <h1>Stay in the city, by the sea, or out in the fields.</h1>
        <p className="hero-lead">Apartments, chalets and villas across Egypt, booked in minutes.</p>
        <SearchForm onSearch={values => navigate(`/search?${new URLSearchParams(values)}`)} />
      </section>

      <section className="container" aria-label="Destinations">
        <div className="destination-panels">
          {DESTINATIONS.map(d => (
            <Link key={d.key} to={`/search?location=${d.name}`} className="destination-panel" data-destination={d.key}>
              <div className="destination-photo">
                <img
                  src={`${d.photo}&w=900`}
                  srcSet={`${d.photo}&w=500 500w, ${d.photo}&w=900 900w`}
                  sizes="(max-width: 760px) 100vw, 380px"
                  alt={d.photoAlt}
                />
              </div>
              <div className="motif" />
              <div className="destination-caption">
                <h2>{d.name}</h2>
                <p>{d.tagline}</p>
                <span className="destination-go">
                  {countIn(d.key) > 0 ? `See ${plural(countIn(d.key), 'stay')}` : 'Explore'} <Icon name="arrow" size={18} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {(stays === null || stays.length > 0) && (
        <section className="container section">
          <div className="section-head">
            <h2>Newest stays</h2>
            <Link to="/search" className="text-link">See all stays</Link>
          </div>
          {stays === null
            ? <PropertyGridSkeleton count={3} />
            : <div className="property-grid">{stays.slice(0, 6).map(p => <PropertyCard key={p.id} property={p} />)}</div>}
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

      {(!user || user.role === 'HOST') && (
        <section className="container section">
          <div className="host-cta">
            <div>
              <h2>Have a place guests would love?</h2>
              <p className="muted">List your apartment, chalet or farmhouse and manage bookings in one dashboard.</p>
            </div>
            <Link to={user ? '/host/listings/new' : '/signup?role=host'} className="btn btn-secondary">
              {user ? 'Add a listing' : 'Become a host'}
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
