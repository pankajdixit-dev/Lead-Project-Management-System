const jwt = require('jsonwebtoken');
const config = require('../config/env');
const AppError = require('./AppError');

const ensureJwtSecret = () => {
  if (!config.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured on the server.', 500);
  }
  return config.jwtSecret;
};

const signToken = (payload) => {
  return jwt.sign(payload, ensureJwtSecret(), {
    expiresIn: config.jwtExpiresIn,
  });
};

const verifyToken = (token) => {
  return jwt.verify(token, ensureJwtSecret());
};

module.exports = {
  signToken,
  verifyToken,
};
