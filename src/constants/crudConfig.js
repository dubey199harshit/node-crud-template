const fs = require('fs');
const path = require('path');
function toJsonObject(raw) {
  // Remove a possible UTF-8 BOM (0xEF 0xBB 0xBF) at the start
  const noBom = raw.replace(/^\uFEFF/, '');

  // The input appears to be a JSON string literal with escaped \r\n sequences.
  // JSON.parse can handle escaped characters, so try a direct parse first.
  try {
    return JSON.parse(noBom);
  } catch (e1) {
    // If the content is a JSON-string-wrapped JSON (double-encoded),
    // parse once to get the inner JSON string, then parse again to object.
    try {
      const inner = JSON.parse(noBom);
      if (typeof inner === 'string') {
        return JSON.parse(inner);
      }
      // If inner isn't a string, rethrow original
      throw e1;
    } catch (e2) {
      // As a fallback, unescape common CR/LF artifacts and retry
      const cleaned = noBom
        .replace(/\\r\\n/g, '\n')
        .replace(/\\r/g, '\n')
        .replace(/\\n/g, '\n');
      return JSON.parse(cleaned);
    }
  }
}
// Load entity configurations from JSON file
const configPath = path.join(__dirname, '../../config/entities.json');
const data = fs.readFileSync(configPath, 'utf8');
const configData = toJsonObject(data);
module.exports = {
  // Database configurations
  DATABASE_CONFIGS: configData.databases,
  // CRUD entity definitions
  ENTITY_CONFIGS: configData.entities,
  AUTH_CONFIGS:configData.authentication,
  // Default CRUD operations
  DEFAULT_OPERATIONS: ['create', 'read', 'update', 'delete', 'search'],

  // Validation schemas (will be dynamically loaded based on entity config)
  VALIDATION_SCHEMAS: {
    // Validation schemas can be defined here or loaded from external files
  }
};