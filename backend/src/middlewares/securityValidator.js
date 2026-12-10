const { BadRequestError } = require('../utils/errors');

const DANGEROUS_PATTERNS = [
  /<script\b[^>]*>[\s\S]*?<\/script>/i,
  /on\w+\s*=\s*["']?[^"'>]+/i,
  /javascript\s*:/i,
  /(\bOR\b|\bAND\b)\s+['"]?\d+['"]?\s*=\s*['"]?\d+['"]?/i,
  /\bUNION\b\s+\bSELECT\b/i,
  /;\s*(DROP|DELETE|INSERT|UPDATE|ALTER)\s+/i,
  /--\s*$/,
];

function containsMaliciousInput(value) {
  if (typeof value === 'string') {
    return DANGEROUS_PATTERNS.some((pattern) => pattern.test(value));
  }
  if (Array.isArray(value)) {
    return value.some(containsMaliciousInput);
  }
  if (value && typeof value === 'object') {
    return Object.values(value).some(containsMaliciousInput);
  }
  return false;
}

function blockInjectionPayloads(req, _res, next) {
  if (
    containsMaliciousInput(req.body) ||
    containsMaliciousInput(req.query) ||
    containsMaliciousInput(req.params)
  ) {
    return next(new BadRequestError('Potentially unsafe input detected (XSS/SQLi blocked)'));
  }
  return next();
}

function validateBody(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(
        new BadRequestError(
          'Validation failed',
          result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        )
      );
    }
    req.validatedBody = result.data;
    return next();
  };
}

function validateQuery(schema) {
  return (req, _res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        new BadRequestError(
          'Invalid query parameters',
          result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
        )
      );
    }
    req.validatedQuery = result.data;
    return next();
  };
}

module.exports = {
  blockInjectionPayloads,
  containsMaliciousInput,
  validateBody,
  validateQuery,
};
