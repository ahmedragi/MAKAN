import { Link } from 'react-router-dom';
import Logo from './Logo';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <Logo height={56} />
          <p className="muted">Short stays across Egypt, paid in Egyptian pounds.</p>
        </div>
        <nav aria-label="Footer" className="footer-links">
          <Link to="/search">Browse stays</Link>
          <Link to="/signup?role=host">Become a host</Link>
        </nav>
      </div>
    </footer>
  );
}
