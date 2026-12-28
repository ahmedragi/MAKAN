import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  function close() { setOpen(false); }

  function onLogout() {
    logout();
    close();
    navigate('/');
  }

  return (
    <header className="navbar" onKeyDown={e => e.key === 'Escape' && close()}>
      <nav className="container navbar-inner" aria-label="Main">
        <Link to="/" className="brand" onClick={close}>
          <img src="/favicon.svg" alt="" width="26" height="26" /> SmartStay
        </Link>

        <button
          className="nav-hamburger"
          aria-label="Menu"
          aria-expanded={open}
          aria-controls="nav-links"
          onClick={() => setOpen(o => !o)}
        >
          <span className={`hamburger-icon ${open ? 'open' : ''}`} />
        </button>

        <div id="nav-links" className={`nav-links ${open ? 'nav-open' : ''}`}>
          <NavLink to="/search" onClick={close}>Browse stays</NavLink>
          {user ? (
            <>
              {user.role === 'HOST'
                ? <NavLink to="/host/dashboard" onClick={close}>Host dashboard</NavLink>
                : <NavLink to="/my-bookings" onClick={close}>My bookings</NavLink>}
              <span className="nav-username">{user.name}</span>
              <button type="button" onClick={onLogout}>Sign out</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={close}>Sign in</NavLink>
              <Link to="/signup" className="btn btn-primary btn-small" onClick={close}>Sign up</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
