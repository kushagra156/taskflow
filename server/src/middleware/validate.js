const HttpError = require('../utils/httpError');

// validate(schema) parses req.body and replaces it with the cleaned data.
module.exports = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const msg = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new HttpError(400, msg);
  }
  req.body = result.data;
  next();
};
