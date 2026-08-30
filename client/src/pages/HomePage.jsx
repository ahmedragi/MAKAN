import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';

const DESTINATIONS = ['North Coast', 'El Gouna', 'Ain Sokhna', 'Sharm El Sheikh', 'Hurghada', 'Marsa Matrouh'];

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [location, setLocation] = useState('');
  const [checkIn,  setCheckIn]  = useState('');
  const [checkOut, setCheckOut] = useState('');

  function onSearch(e) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (location) params.set('location', location);
    if (checkIn)  params.set('checkIn',  checkIn);
    if (checkOut) params.set('checkOut', checkOut);
    navigate(`/search?${params.toString()}`);
  }

  return (
    <div>
      {/* ── Hero ── */}
      <div className="hero">
        <div className="hero-inner">
          <h1>Find your perfect stay<br />on Egypt's coast</h1>
          <p>Chalets, villas &amp; apartments in Sahel, Gouna, Ain Sokhna and more.<br />Book in minutes, pay the Egyptian way.</p>

          <form onSubmit={onSearch} className="hero-search">
            <div className="hero-search-field">
              <label>Destination</label>
              <input
                list="destinations"
                value={location}
                onChange={e => setLocation(e.target.value)}
                placeholder="Where are you going?"
              />
              <datalist id="destinations">
                {DESTINATIONS.map(d => <option key={d} value={d} />)}
              </datalist>
            </div>
            <div className="hero-search-field">
              <label>Check-in</label>
              <input type="date" value={checkIn} onChange={e => setCheckIn(e.target.value)} />
            </div>
            <div className="hero-search-field">
              <label>Check-out</label>
              <input type="date" value={checkOut} onChange={e => setCheckOut(e.target.value)} />
            </div>
            <button className="btn btn-primary hero-search-btn" type="submit">Search</button>
          </form>
        </div>
      </div>

      {/* ── Destinations ── */}
      <div className="container" style={{ paddingTop: '3rem', paddingBottom: '4rem' }}>
        <h2 style={{ fontSize: '1.25rem', marginBottom: '1.25rem' }}>Popular destinations</h2>
        <div className="destination-grid">
          {DESTINATIONS.map(d => (
            <button
              key={d}
              className="destination-chip"
              onClick={() => navigate(`/search?location=${encodeURIComponent(d)}`)}
            >
              {d}
            </button>
          ))}
        </div>

        {/* CTA for hosts */}
        {(!user || user.role === 'HOST') && (
          <div className="host-cta">
            <div>
              <h3>Got a property on the coast?</h3>
              <p>List it on SmartStay and start earning.</p>
            </div>
            <Link
              to={user?.role === 'HOST' ? '/host/listings/new' : '/signup'}
              className="btn btn-primary"
            >
              {user?.role === 'HOST' ? 'Add a listing' : 'Become a host'}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
