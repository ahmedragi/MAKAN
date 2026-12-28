import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import LoginPage                from './pages/LoginPage';
import SignupPage               from './pages/SignupPage';
import HomePage                 from './pages/HomePage';
import SearchPage               from './pages/SearchPage';
import PropertyDetailPage       from './pages/PropertyDetailPage';
import HostDashboardPage        from './pages/HostDashboardPage';
import NewListingPage           from './pages/NewListingPage';
import EditListingPage          from './pages/EditListingPage';
import BookingPage              from './pages/BookingPage';
import BookingConfirmationPage  from './pages/BookingConfirmationPage';
import GuestDashboardPage       from './pages/GuestDashboardPage';
import PaymentReturnPage        from './pages/PaymentReturnPage';
import NotFoundPage             from './pages/NotFoundPage';

// Send people back to the page they wanted once they have signed in
function ToLogin() {
  const { pathname, search } = useLocation();
  return <Navigate to="/login" replace state={{ from: pathname + search }} />;
}

function PrivateRoute({ children }) {
  const { token } = useAuth();
  return token ? children : <ToLogin />;
}

function HostRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <ToLogin />;
  if (user.role !== 'HOST') return <Navigate to="/" replace />;
  return children;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <a href="#main" className="skip-link">Skip to content</a>
        <Navbar />
        <main id="main" tabIndex={-1}>
        <Routes>
          <Route path="/"                               element={<HomePage />} />
          <Route path="/login"                          element={<LoginPage />} />
          <Route path="/signup"                         element={<SignupPage />} />
          <Route path="/search"                         element={<SearchPage />} />
          <Route path="/properties/:id"                 element={<PropertyDetailPage />} />
          <Route path="/book/:id"                       element={<PrivateRoute><BookingPage /></PrivateRoute>} />
          <Route path="/bookings/:id/confirmation"      element={<PrivateRoute><BookingConfirmationPage /></PrivateRoute>} />
          <Route path="/my-bookings"                    element={<PrivateRoute><GuestDashboardPage /></PrivateRoute>} />
          <Route path="/payment/return"                 element={<PrivateRoute><PaymentReturnPage /></PrivateRoute>} />
          <Route path="/host/dashboard"                 element={<HostRoute><HostDashboardPage /></HostRoute>} />
          <Route path="/host/listings/new"              element={<HostRoute><NewListingPage /></HostRoute>} />
          <Route path="/host/listings/:id/edit"         element={<HostRoute><EditListingPage /></HostRoute>} />
          <Route path="*"                               element={<NotFoundPage />} />
        </Routes>
        </main>
        <Footer />
      </BrowserRouter>
    </AuthProvider>
  );
}
