const { ForbiddenError, UnauthorizedError } = require('../utils/errors');

function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ForbiddenError(`Role ${req.user.role} is not authorized to access this resource`)
      );
    }
    return next();
  };
}

module.exports = { requireRole };
