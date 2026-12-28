/**
 * Centralised error handler.
 * Catches anything thrown (or passed to next()) in route handlers.
 *
 * Prisma error codes mapped here so every controller gets them for free:
 *   P2002 — unique / exclusion constraint violation → 409
 *   P2025 — record not found (update/delete on missing row) → 404
 *   P2003 — foreign key constraint → 400
 */
function errorHandler(err, _req, res, _next) {
  // ── Prisma known error codes ───────────────────────────────
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'Record not found' });
  }
  if (err.code === 'P2002') {
    // Could be the EXCLUDE double-booking constraint or a unique field
    const field = err.meta?.target?.join(', ') || 'field';
    const msg = err.message?.includes('no_overlapping_active_bookings')
      ? 'These dates are no longer available for this property'
      : `A record with this ${field} already exists`;
    return res.status(409).json({ error: msg });
  }
  if (err.code === 'P2003') {
    return res.status(400).json({ error: 'Invalid reference — related record does not exist' });
  }

  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'That file is too large. Please use a photo under 10 MB.' });
  }

  // ── Operational / expected errors carry a statusCode ──────
  const status = err.statusCode || err.status || 500;
  const message = err.message || 'Internal Server Error';

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({ error: message });
}

module.exports = errorHandler;
