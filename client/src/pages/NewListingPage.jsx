import { useNavigate } from 'react-router-dom';
import HostListingForm from '../components/HostListingForm';

export default function NewListingPage() {
  const navigate = useNavigate();
  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      <h1 style={{ fontSize: '1.4rem', marginBottom: '1.5rem' }}>Create a new listing</h1>
      <HostListingForm onSaved={() => navigate('/host/dashboard')} />
    </div>
  );
}
