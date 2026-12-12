function getJwtSecret(name) {
  const value = process.env[name];
  if (!value || value.length < 32 || /^replace_/i.test(value)) {
    throw new Error(`${name} must be configured with at least 32 characters.`);
  }
  return value;
}

function validateJwtSecrets() {
  getJwtSecret('JWT_SECRET');
  getJwtSecret('JWT_REFRESH_SECRET');
}

module.exports = { getJwtSecret, validateJwtSecrets };
