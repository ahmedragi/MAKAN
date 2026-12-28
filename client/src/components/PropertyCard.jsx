import { Link } from 'react-router-dom';
import { egp, nightsBetween, plural } from '../lib/format';

export function Thumb({ src, alt = '', width = 600 }) {
  if (!src) return <div className="photo-empty">No photo yet</div>;
  // Unsplash and similar CDNs resize by query string; leave other hosts alone
  const url = src.includes('images.unsplash.com') ? src.replace(/([?&])w=\d+/, `$1w=${width}`) : src;
  return <img src={url} alt={alt} loading="lazy" />;
}

export default function PropertyCard({ property, checkIn = '', checkOut = '' }) {
  const nights = nightsBetween(checkIn, checkOut);
  const query  = nights > 0 ? `?checkIn=${checkIn}&checkOut=${checkOut}` : '';

  return (
    <Link
      to={`/properties/${property.id}${query}`}
      className="property-card"
    >
      <div className="property-card-img">
        <Thumb src={property.photos?.[0]} alt={property.title} />
      </div>
      <div className="property-card-body">
        <p className="property-card-place">{property.location}</p>
        <h3 className="property-card-title">{property.title}</h3>
        <p className="property-card-price">
          <strong>{egp(property.pricePerNight)}</strong> / night
          {nights > 0 && (
            <span className="muted"> · {egp(Number(property.pricePerNight) * nights)} for {plural(nights, 'night')}</span>
          )}
        </p>
      </div>
    </Link>
  );
}

export function PropertyGridSkeleton({ count = 6 }) {
  return (
    <div className="property-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="property-card skeleton">
          <div className="property-card-img" />
          <div className="property-card-body"><i /><i /><i /></div>
        </div>
      ))}
    </div>
  );
}
