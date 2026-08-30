import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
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

function PrivateRoute({ children }) {
  const { token } = useAuth();
  return token ? children : <Navigate to="/login" replace />;
}

function HostRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user)             return <Navigate to="/login"  replace />;
  if (user.role !== 'HOST') return <Navigate to="/"   replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Navbar />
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
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
