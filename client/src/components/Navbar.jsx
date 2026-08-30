import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  function onLogout() {
    logout();
    setOpen(false);
    navigate('/');
  }

  function close() { setOpen(false); }

  return (
    <nav className="navbar">
      <div className="container inner">
        <Link to="/" className="brand" onClick={close}>SmartStay</Link>

        {/* ── Hamburger (mobile only) ── */}
        <button
          className="nav-hamburger"
          aria-label="Toggle menu"
          aria-expanded={open}
          onClick={() => setOpen(o => !o)}
        >
          <span className={`hamburger-icon ${open ? 'open' : ''}`} />
        </button>

        {/* ── Links ── */}
        <div className={`nav-links ${open ? 'nav-open' : ''}`}>
          {user ? (
            <>
              {user.role === 'HOST'
                ? <Link to="/host/dashboard" onClick={close}>Dashboard</Link>
                : <Link to="/my-bookings" onClick={close}>My bookings</Link>}
              <Link to="/search" onClick={close}>Search</Link>
              <span className="nav-username">{user.name}</span>
              <button onClick={onLogout}>Sign out</button>
            </>
          ) : (
            <>
              <Link to="/search" onClick={close}>Browse stays</Link>
              <Link to="/login" onClick={close}>Login</Link>
              <Link
                to="/signup"
                className="btn btn-primary"
                style={{ padding: '0.4rem 1rem', fontSize: '0.875rem' }}
                onClick={close}
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
