const jwt = require('jsonwebtoken');
const { ENTITY_CONFIGS } = require('../constants/crudConfig');

function authenticateToken(req, res, next) {
  const authConfig = ENTITY_CONFIGS.authentication;
  
  // Skip authentication for excluded paths
  if (authConfig?.excludePaths?.includes(req.path)) {
    return next();
  }
  
  // Skip if authentication is disabled
  if (!authConfig?.enabled) {
    return next();
  }

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token required'
    });
  }

  jwt.verify(token, process.env[authConfig.secret], (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired token'
      });
    }
    req.user = user;
    next();
  });
}

module.exports = { authenticateToken };