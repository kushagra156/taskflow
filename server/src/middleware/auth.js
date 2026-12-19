const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config');
const HttpError = require('../utils/httpError');

module.exports = (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Missing token');
  try {
    req.user = jwt.verify(token, jwtSecret); // { id, email }
    next();
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
};
