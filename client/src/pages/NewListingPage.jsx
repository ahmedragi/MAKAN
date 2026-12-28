import { useNavigate } from 'react-router-dom';
import useTitle from '../lib/useTitle';
import HostListingForm from '../components/HostListingForm';

export default function NewListingPage() {
  const navigate = useNavigate();
  useTitle('New listing');
  return (
    <div className="container page-body">
      <h1 className="page-title">Create a new listing</h1>
      <HostListingForm onSaved={() => navigate('/host/dashboard')} />
    </div>
  );
}
