import { Link } from 'react-router-dom';
import { DESTINATIONS } from '../lib/destinations';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <p className="footer-brand">SmartStay</p>
          <p className="muted">Short stays across Egypt, paid in Egyptian pounds.</p>
        </div>
        <nav aria-label="Destinations" className="footer-links">
          {DESTINATIONS.map(d => <Link key={d.key} to={`/search?location=${d.name}`}>{d.name}</Link>)}
          <Link to="/search">All stays</Link>
        </nav>
      </div>
    </footer>
  );
}
