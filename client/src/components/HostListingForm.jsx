import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { destinationFor, DESTINATIONS } from '../lib/destinations';
import { DestinationTag, Thumb } from './PropertyCard';
import Icon from './Icon';

const AMENITY_OPTIONS = [
  'WiFi', 'Air conditioning', 'Private pool', 'Sea view', 'Parking',
  'BBQ', 'Kitchen', 'Washer', 'Maid service', 'Beach access',
  'Lagoon view', 'Gym', 'Kids area', 'Pets allowed',
];

export default function HostListingForm({ existing, onSaved }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title:        existing?.title        || '',
    description:  existing?.description  || '',
    location:     existing?.location     || '',
    pricePerNight: existing?.pricePerNight || '',
    amenities:    existing?.amenities    || [],
    photos:       existing?.photos       || [],
  });
  const [uploading, setUploading] = useState(false);
  const [saving,    setSaving]    = useState(false);
  const [error,     setError]     = useState('');

  function onChange(e) {
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  }

  function toggleAmenity(a) {
    setForm(f => ({
      ...f,
      amenities: f.amenities.includes(a)
        ? f.amenities.filter(x => x !== a)
        : [...f.amenities, a],
    }));
  }

  async function onFileChange(e) {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      const urls = await Promise.all(files.map(file => {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = async () => {
            try {
              const { data } = await api.post('/properties/upload', { data: reader.result });
              resolve(data.url);
            } catch (err) { reject(err); }
          };
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(file);
        });
      }));
      setForm(f => ({ ...f, photos: [...f.photos, ...urls] }));
    } catch (err) {
      // 4xx messages say what is wrong with the photo
      const status = err.response?.status;
      setError(status >= 400 && status < 500 ? err.response.data.error : 'Some photos didn\'t upload. Please try again.');
    } finally {
      setUploading(false);
    }
  }

  function removePhoto(url) {
    setForm(f => ({ ...f, photos: f.photos.filter(p => p !== url) }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      if (existing) {
        await api.patch(`/properties/${existing.id}`, form);
      } else {
        await api.post('/properties', form);
      }
      onSaved ? onSaved() : navigate('/host/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not save the listing. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="listing-form">
      {error && <div className="alert alert-error" role="alert">{error}</div>}

      <div className="form-group">
        <label htmlFor="listing-title">Title</label>
        <input id="listing-title" name="title" value={form.title} onChange={onChange} required placeholder="Beachfront chalet, 3 bedrooms…" />
      </div>

      <div className="form-group">
        <label htmlFor="listing-location">Location</label>
        <input id="listing-location" name="location" value={form.location} onChange={onChange} required placeholder="North Coast, Marina 5" aria-describedby="location-hint" />
        <p id="location-hint" className="field-hint">
          {destinationFor(form.location)
            ? <>Guests will find this under <DestinationTag location={form.location} /></>
            : `Mention ${DESTINATIONS.map(d => d.name).join(', ')} or a known area so guests can find it by destination.`}
        </p>
      </div>

      <div className="form-group">
        <label htmlFor="listing-pricePerNight">Price per night (EGP)</label>
        <input id="listing-pricePerNight" name="pricePerNight" type="number" min="1" value={form.pricePerNight} onChange={onChange} required />
      </div>

      <div className="form-group">
        <label htmlFor="listing-description">Description</label>
        <textarea
          id="listing-description"
          name="description"
          value={form.description}
          onChange={onChange}
          required
          rows={5}
          placeholder="Describe the property, its surroundings, what makes it special…"
        />
      </div>

      {/* Amenities */}
      <div className="form-group" role="group" aria-labelledby="amenities-label">
        <span id="amenities-label" className="label">Amenities</span>
        <div className="chip-row">
          {AMENITY_OPTIONS.map(a => (
            <button
              key={a}
              type="button"
              className="chip"
              aria-pressed={form.amenities.includes(a)}
              onClick={() => toggleAmenity(a)}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {/* Photos */}
      <div className="form-group">
        <label htmlFor="listing-photos">Photos</label>
        <input id="listing-photos" type="file" accept="image/*" multiple onChange={onFileChange} disabled={uploading} />
        {uploading && <p className="field-hint" role="status">Uploading…</p>}
        {form.photos.length > 0 && (
          <div className="photo-preview-row">
            {form.photos.map(url => (
              <div key={url} className="photo-preview-item">
                <Thumb src={url} width={300} />
                <button type="button" className="photo-remove" aria-label="Remove photo" onClick={() => removePhoto(url)}><Icon name="close" size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <button className="btn btn-primary" type="submit" disabled={saving || uploading}>
        {saving ? 'Saving…' : existing ? 'Save changes' : 'Create listing'}
      </button>
    </form>
  );
}
