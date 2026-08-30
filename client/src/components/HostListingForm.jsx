import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';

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
            } catch { reject(new Error('Upload failed')); }
          };
          reader.readAsDataURL(file);
        });
      }));
      setForm(f => ({ ...f, photos: [...f.photos, ...urls] }));
    } catch {
      setError('One or more photos failed to upload. Check your Cloudinary credentials.');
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
      setError(err.response?.data?.error || 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ maxWidth: 640 }}>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-group">
        <label>Title</label>
        <input name="title" value={form.title} onChange={onChange} required placeholder="Beachfront chalet, 3 bedrooms…" />
      </div>

      <div className="form-group">
        <label>Location</label>
        <input name="location" value={form.location} onChange={onChange} required placeholder="North Coast — Marina 5" />
      </div>

      <div className="form-group">
        <label>Price per night (EGP)</label>
        <input name="pricePerNight" type="number" min="1" value={form.pricePerNight} onChange={onChange} required />
      </div>

      <div className="form-group">
        <label>Description</label>
        <textarea
          name="description"
          value={form.description}
          onChange={onChange}
          required
          rows={4}
          style={{ resize: 'vertical' }}
          placeholder="Describe the property, its surroundings, what makes it special…"
        />
      </div>

      {/* Amenities */}
      <div className="form-group">
        <label>Amenities</label>
        <div className="amenity-picker">
          {AMENITY_OPTIONS.map(a => (
            <button
              key={a}
              type="button"
              className={`amenity-tag clickable ${form.amenities.includes(a) ? 'selected' : ''}`}
              onClick={() => toggleAmenity(a)}
            >
              {a}
            </button>
          ))}
        </div>
      </div>

      {/* Photos */}
      <div className="form-group">
        <label>Photos</label>
        <input type="file" accept="image/*" multiple onChange={onFileChange} disabled={uploading} />
        {uploading && <p style={{ fontSize: '0.85rem', color: '#6b7280' }}>Uploading…</p>}
        {form.photos.length > 0 && (
          <div className="photo-preview-row">
            {form.photos.map(url => (
              <div key={url} className="photo-preview-item">
                <img src={url} alt="" />
                <button type="button" className="photo-remove" onClick={() => removePhoto(url)}>×</button>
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
