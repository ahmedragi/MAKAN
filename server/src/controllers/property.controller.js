const prisma = require('../lib/prisma');
const cloudinary = require('../lib/cloudinary');

// ── Helpers ────────────────────────────────────────────────

function requireOwnership(property, userId) {
  if (property.hostId !== userId) {
    const err = new Error('Forbidden');
    err.statusCode = 403;
    throw err;
  }
}

// ── Controllers ────────────────────────────────────────────

/**
 * POST /api/properties
 * Host creates a new listing. Photos are uploaded to Cloudinary first;
 * this endpoint receives the resulting secure_url strings.
 */
async function createProperty(req, res) {
  const { title, description, location, pricePerNight, amenities, photos } = req.body;

  if (!title || !description || !location || !pricePerNight) {
    const err = new Error('title, description, location and pricePerNight are required');
    err.statusCode = 400;
    throw err;
  }

  const property = await prisma.property.create({
    data: {
      hostId: req.user.id,
      title,
      description,
      location,
      pricePerNight: parseFloat(pricePerNight),
      amenities: Array.isArray(amenities) ? amenities : [],
      photos: Array.isArray(photos) ? photos : [],
    },
  });

  res.status(201).json({ property });
}

/**
 * GET /api/properties
 * Public — search by ?location= and/or ?checkIn= & ?checkOut=
 * Returns active listings, excluding those with confirmed/processing bookings
 * that overlap the requested dates.
 */
async function listProperties(req, res) {
  const { location, checkIn, checkOut } = req.query;

  const where = { isActive: true };

  if (location) {
    where.location = { contains: location, mode: 'insensitive' };
  }

  // Date availability filter — exclude properties that have an active booking
  // overlapping the requested range
  if (checkIn && checkOut) {
    const inDate = new Date(checkIn);
    const outDate = new Date(checkOut);

    if (isNaN(inDate) || isNaN(outDate) || outDate <= inDate) {
      const err = new Error('Invalid checkIn / checkOut dates');
      err.statusCode = 400;
      throw err;
    }

    where.bookings = {
      none: {
        status: { in: ['CONFIRMED', 'PAYMENT_PROCESSING'] },
        checkIn:  { lt: outDate },
        checkOut: { gt: inDate },
      },
    };
  }

  const properties = await prisma.property.findMany({
    where,
    select: {
      id: true,
      title: true,
      location: true,
      pricePerNight: true,
      amenities: true,
      photos: true,
      host: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ properties });
}

/**
 * GET /api/properties/:id
 * Public — full listing detail including booked date ranges for calendar.
 * Hidden listings are visible to their own host only, so they can be edited.
 */
async function getProperty(req, res) {
  const property = await prisma.property.findUnique({
    where: { id: req.params.id },
    include: {
      host: { select: { id: true, name: true } },
      bookings: {
        where: { status: { in: ['CONFIRMED', 'PAYMENT_PROCESSING'] } },
        select: { checkIn: true, checkOut: true },
      },
    },
  });

  if (!property || (!property.isActive && property.hostId !== req.user?.id)) {
    const err = new Error('Property not found');
    err.statusCode = 404;
    throw err;
  }

  res.json({ property });
}

/**
 * PATCH /api/properties/:id
 * Host updates their own listing.
 */
async function updateProperty(req, res) {
  const existing = await prisma.property.findUnique({ where: { id: req.params.id } });
  if (!existing) { const e = new Error('Not found'); e.statusCode = 404; throw e; }
  requireOwnership(existing, req.user.id);

  const { title, description, location, pricePerNight, amenities, photos, isActive } = req.body;

  const property = await prisma.property.update({
    where: { id: req.params.id },
    data: {
      ...(title        !== undefined && { title }),
      ...(description  !== undefined && { description }),
      ...(location     !== undefined && { location }),
      ...(pricePerNight !== undefined && { pricePerNight: parseFloat(pricePerNight) }),
      ...(amenities    !== undefined && { amenities }),
      ...(photos       !== undefined && { photos }),
      ...(isActive     !== undefined && { isActive }),
    },
  });

  res.json({ property });
}

/**
 * DELETE /api/properties/:id
 * Soft-delete — sets isActive = false. Hard-delete would break booking history.
 */
async function deleteProperty(req, res) {
  const existing = await prisma.property.findUnique({ where: { id: req.params.id } });
  if (!existing) { const e = new Error('Not found'); e.statusCode = 404; throw e; }
  requireOwnership(existing, req.user.id);

  await prisma.property.update({
    where: { id: req.params.id },
    data: { isActive: false },
  });

  res.status(204).send();
}

/**
 * GET /api/properties/host/mine
 * Host fetches their own listings (including inactive).
 */
async function myProperties(req, res) {
  const properties = await prisma.property.findMany({
    where: { hostId: req.user.id },
    include: {
      _count: { select: { bookings: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ properties });
}

/**
 * POST /api/properties/upload
 * Accepts a base64 data URI, uploads to Cloudinary, returns secure_url.
 * Called by the client before submitting the listing form.
 */
async function uploadPhoto(req, res) {
  const { data } = req.body; // base64 data URI: "data:image/jpeg;base64,..."
  // Must be an inline image: Cloudinary's uploader would also accept URLs and server file paths
  if (typeof data !== 'string' || !data.startsWith('data:image/')) {
    const e = new Error('Please choose an image file'); e.statusCode = 400; throw e;
  }

  const result = await cloudinary.uploader.upload(data, {
    folder: 'smartstay',
    resource_type: 'image',
    transformation: [{ width: 1200, height: 800, crop: 'limit', quality: 'auto' }],
  });

  res.json({ url: result.secure_url, publicId: result.public_id });
}

module.exports = {
  createProperty,
  listProperties,
  getProperty,
  updateProperty,
  deleteProperty,
  myProperties,
  uploadPhoto,
};
