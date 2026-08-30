import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import HostListingForm from '../components/HostListingForm';

export default function EditListingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [property, setProperty] = useState(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  useEffect(() => {
    api.get(`/properties/${id}`)
      .then(({ data }) => setProperty(data.property))
      .catch(() => setError('Property not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="container" style={{ paddingTop: '2rem' }}>Loading…</div>;
  if (error)   return <div className="container" style={{ paddingTop: '2rem' }}><p className="alert alert-error">{error}</p></div>;

  return (
    <div className="container" style={{ paddingTop: '2rem', paddingBottom: '4rem' }}>
      <h1 style={{ fontSize: '1.4rem', marginBottom: '1.5rem' }}>Edit listing</h1>
      <HostListingForm existing={property} onSaved={() => navigate('/host/dashboard')} />
    </div>
  );
}
