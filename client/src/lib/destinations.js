/**
 * Destination registry. Colours live in src/tokens.css under the same key.
 *
 * Listings store a free-text location, so `places` maps what hosts type
 * ("North Coast — Marina 5") to the destination guests browse ("Sahel").
 * Locations that match nothing keep the neutral brand accent.
 */
const unsplash = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&q=75`;

export const DESTINATIONS = [
  {
    key: 'cairo',
    name: 'Cairo',
    tagline: 'Old stone, rooftops and city light',
    photo: unsplash('photo-1572252009286-268acec5ca0a'),
    photoAlt: 'Minarets and domes of historic Cairo',
    places: ['cairo', 'giza', 'zamalek', 'maadi', 'heliopolis'],
  },
  {
    key: 'sahel',
    name: 'Sahel',
    tagline: 'North Coast beaches and turquoise water',
    photo: unsplash('photo-1593663094448-9ea85c6e8456'),
    photoAlt: 'Turquoise Mediterranean bay with a sandy beach',
    places: ['sahel', 'north coast', 'alamein', 'matrouh', 'sidi abdel rahman', 'ras el hekma'],
  },
  {
    key: 'countryside',
    name: 'Countryside',
    tagline: 'Palms, farmland and the slow Nile',
    photo: unsplash('photo-1775228673944-392d47296240'),
    photoAlt: 'A felucca on the Nile beside green farmland',
    places: ['countryside', 'fayoum', 'nile delta', 'tunis village', 'dahshur'],
  },
];

/** Destination for a listing's location text, or null. */
export function destinationFor(location = '') {
  const text = location.toLowerCase();
  return DESTINATIONS.find(d => d.places.some(p => text.includes(p))) ?? null;
}

/** Destination when a search term names the whole area ("Sahel", "north coast"), or null. */
export function destinationFromSearch(term = '') {
  const text = term.trim().toLowerCase();
  const byName = DESTINATIONS.find(d => d.key === text);
  if (byName) return byName;
  return text === 'north coast' ? DESTINATIONS.find(d => d.key === 'sahel') : null;
}
