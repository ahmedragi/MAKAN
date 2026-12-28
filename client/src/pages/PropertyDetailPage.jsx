import { useState, useEffect, useRef } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { destinationFor } from '../lib/destinations';
import { addDays, egp, isoDay, nightsBetween, overlapsBooked, plural, todayIso } from '../lib/format';
import useTitle from '../lib/useTitle';
import AvailabilityCalendar from '../components/AvailabilityCalendar';
import { DestinationTag, Thumb } from '../components/PropertyCard';
import Icon from '../components/Icon';

export default function PropertyDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [property, setProperty] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  // Dates pre-filled from search
  const [dates, setDates] = useState({
    checkIn:  searchParams.get('checkIn')  || '',
    checkOut: searchParams.get('checkOut') || '',
  });
  const [photo, setPhoto] = useState(0);
  const panelRef = useRef(null);
  const { checkIn, checkOut } = dates;

  useTitle(property?.title);

  useEffect(() => {
    api.get(`/properties/${id}`)
      .then(({ data }) => setProperty(data.property))
      .catch(() => setError('This stay is no longer available.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="container page-body muted" role="status">Loading stay…</div>;
  if (error)   return <div className="container page-body"><p className="alert alert-error" role="alert">{error}</p></div>;

  const booked = property.bookings.map(b => ({ checkIn: isoDay(b.checkIn), checkOut: isoDay(b.checkOut) }));
  const today  = todayIso();
  const nights = nightsBetween(checkIn, checkOut);
  const total  = nights * Number(property.pricePerNight);
  const isHost = user?.role === 'HOST';

  let dateError = '';
  if (checkIn && checkIn < today) dateError = 'Check-in is in the past. Choose a later day.';
  else if (checkIn && checkOut && nights < 1) dateError = 'Check-out must be after check-in.';
  else if (nights > 0 && overlapsBooked(checkIn, checkOut, booked)) dateError = 'Some of these nights are already booked. See the calendar for free days.';
  const ready = nights > 0 && !dateError && !isHost;

  function onCheckIn(value) {
    setDates(d => ({ checkIn: value, checkOut: value && d.checkOut && d.checkOut <= value ? addDays(value, 1) : d.checkOut }));
  }

  function onBook() {
    const target = `/book/${property.id}?checkIn=${checkIn}&checkOut=${checkOut}`;
    if (user) navigate(target);
    else navigate('/login', { state: { from: target } });
  }

  return (
    <div className="container page-body has-book-bar" data-destination={destinationFor(property.location)?.key ?? ''}>
      <div className="detail-head">
        <div className="property-card-place">
          <DestinationTag location={property.location} />
          <span>{property.location}</span>
        </div>
        <h1>{property.title}</h1>
        <p className="muted">Hosted by {property.host?.name}</p>
      </div>

      {property.photos?.length > 0 && (
        <div className="detail-gallery">
          <div className="detail-gallery-main">
            <Thumb src={property.photos[photo]} alt={`${property.title}, photo ${photo + 1} of ${property.photos.length}`} width={1600} />
          </div>
          {property.photos.length > 1 && (
            <div className="detail-gallery-thumbs">
              {property.photos.map((url, i) => (
                <button key={url} type="button" aria-label={`Show photo ${i + 1}`} aria-pressed={i === photo} onClick={() => setPhoto(i)}>
                  <Thumb src={url} width={200} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="detail-layout">
        <div className="detail-main">
          <section>
            <h2>About this stay</h2>
            <p className="prose">{property.description}</p>
          </section>

          {property.amenities?.length > 0 && (
            <section>
              <h2>What's included</h2>
              <ul className="amenity-list">
                {property.amenities.map(a => <li key={a}><Icon name="check" size={18} /> {a}</li>)}
              </ul>
            </section>
          )}

          <section>
            <h2>Availability</h2>
            <AvailabilityCalendar booked={booked} checkIn={checkIn} checkOut={checkOut} onSelect={setDates} />
          </section>
        </div>

        <aside className="detail-sidebar" ref={panelRef} aria-label="Book this stay">
          <div className="booking-panel">
            <p className="panel-price"><strong>{egp(property.pricePerNight)}</strong> / night</p>

            <div className="date-pair">
              <div className="form-group">
                <label htmlFor="stay-in">Check-in</label>
                <input id="stay-in" type="date" min={today} value={checkIn} onChange={e => onCheckIn(e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="stay-out">Check-out</label>
                <input
                  id="stay-out" type="date" min={addDays(checkIn || today, 1)} value={checkOut}
                  onChange={e => setDates(d => ({ ...d, checkOut: e.target.value }))}
                />
              </div>
            </div>

            <div aria-live="polite">
              {dateError && <p className="field-error">{dateError}</p>}
              {nights > 0 && !dateError && (
                <div className="price-row price-total">
                  <span>{egp(property.pricePerNight)} × {plural(nights, 'night')}</span>
                  <strong>{egp(total)}</strong>
                </div>
              )}
            </div>

            <button className="btn btn-primary btn-block" disabled={!ready} onClick={onBook}>
              {nights > 0 || isHost ? 'Reserve' : 'Choose dates to reserve'}
            </button>
            <p className="muted panel-note">
              {isHost ? 'Host accounts can\'t book. Sign in with a guest account to reserve.' : 'You won\'t be charged yet'}
            </p>
          </div>
        </aside>
      </div>

      {/* Phones: keep the price and next step in reach */}
      <div className="book-bar">
        <div>
          <strong>{nights > 0 && !dateError ? egp(total) : egp(property.pricePerNight)}</strong>
          <span className="muted">{nights > 0 && !dateError ? ` for ${plural(nights, 'night')}` : ' / night'}</span>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => ready ? onBook() : panelRef.current?.scrollIntoView({ block: 'center' })}
        >
          {ready ? 'Reserve' : 'Choose dates'}
        </button>
      </div>
    </div>
  );
}
