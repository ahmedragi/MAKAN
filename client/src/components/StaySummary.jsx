import { formatDay, nightsBetween } from '../lib/format';
import { DestinationTag, Thumb } from './PropertyCard';

/** Property snippet and dates, shared by checkout and booking detail. */
export default function StaySummary({ property, checkIn, checkOut, children }) {
  return (
    <div className="stay-summary">
      <div className="stay-summary-property">
        <div className="thumb"><Thumb src={property.photos?.[0]} width={300} /></div>
        <div>
          <DestinationTag location={property.location} />
          <h2>{property.title}</h2>
          <p className="muted">{property.location}</p>
          {children}
        </div>
      </div>
      <dl className="stay-dates">
        <div><dt>Check-in</dt><dd>{formatDay(checkIn)}</dd></div>
        <div><dt>Check-out</dt><dd>{formatDay(checkOut)}</dd></div>
        <div><dt>Nights</dt><dd>{nightsBetween(checkIn, checkOut)}</dd></div>
      </dl>
    </div>
  );
}
