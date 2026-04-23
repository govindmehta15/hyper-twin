/**
 * Mock database for coordinate-based advertisements and technical billboards.
 */
export const BILLBOARD_DATA = [
  {
    id: 'ad-001',
    lat: 12.9716, // Sample near center
    lng: 77.5946,
    type: 'hologram',
    content: 'NEURAL LINK ACTIVE',
    color: '#00ccff',
    scale: [12, 18, 1]
  },
  {
    id: 'ad-002',
    lat: 12.9725,
    lng: 77.5955,
    type: 'image',
    imageUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=400&h=600&auto=format&fit=crop',
    title: 'CYBER CORE MOTORS',
    scale: [15, 22, 1]
  },
  {
    id: 'ad-003',
    lat: 12.9710,
    lng: 77.5938,
    type: 'technical',
    content: 'GRID STATUS: OPTIMIZED',
    color: '#39ff14',
    scale: [10, 15, 1]
  },
  {
    id: 'ad-004',
    lat: 12.9716,
    lng: 77.5946,
    type: 'hologram',
    content: 'NEURAL LINK ACTIVE',
    color: '#00ccff',
    scale: [12, 18, 1]
  }
];
