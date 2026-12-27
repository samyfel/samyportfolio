import { PHOTOS } from '../data/photos';

const images = import.meta.glob('../assets/photography/*.jpg', { eager: true });

export const photoSrc = (photo) => images[`../assets/photography/${photo.file}`]?.default;

// Lighter copies (1800px) for the landing page; falls back to the full photo.
const heroImages = import.meta.glob('../assets/hero/*.jpg', { eager: true });
export const heroSrc = (photo) => heroImages[`../assets/hero/${photo.file}`]?.default ?? photoSrc(photo);

// The photography page shows the first three and last two in the top gallery and
// the rest in the grid. Photo numbers across the site follow that same order.
export const GALLERY_PHOTOS = [...PHOTOS.slice(0, 3), ...PHOTOS.slice(-2)];
export const GRID_PHOTOS = PHOTOS.slice(3, -2);
export const PAGE_ORDER = [...GALLERY_PHOTOS, ...GRID_PHOTOS];
