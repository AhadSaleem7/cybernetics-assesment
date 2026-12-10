const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { UnauthorizedError } = require('../utils/errors');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.query && typeof req.query.token === 'string' && req.query.token.trim()) {
    return req.query.token.trim();
  }
  return null;
}

function authenticate(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    return next(new UnauthorizedError('Missing authentication token'));
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    req.user = {
      userId: payload.userId || payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
    return next();
  } catch {
    return next(new UnauthorizedError('Invalid or expired authentication token'));
  }
}

module.exports = { authenticate, extractToken };
