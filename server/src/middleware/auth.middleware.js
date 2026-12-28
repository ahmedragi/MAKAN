const jwt = require('jsonwebtoken');

/**
 * Verifies the Bearer JWT in Authorization header.
 * Attaches decoded payload to req.user.
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    const err = new Error('No token provided');
    err.statusCode = 401;
    return next(err);
  }

  const token = header.slice(7);
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    const err = new Error('Invalid or expired token');
    err.statusCode = 401;
    next(err);
  }
}

/** Attaches req.user when a valid token is present; anonymous visitors pass through. */
function optionalAuth(req, res, next) {
  authenticate(req, res, () => next());
}

/**
 * Role guard — use after authenticate().
 * @param {...string} roles  Allowed roles (e.g. 'HOST', 'GUEST')
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      const err = new Error('Forbidden');
      err.statusCode = 403;
      return next(err);
    }
    next();
  };
}

module.exports = { authenticate, optionalAuth, requireRole };
