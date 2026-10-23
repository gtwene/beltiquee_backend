module.exports = {
  secret: process.env.JWT_SECRET || 'your-secret-key',
  expiresIn: process.env.JWT_EXPIRE || '7d',
  
  // Token options
  options: {
    issuer: 'ecommerce-api',
    audience: 'ecommerce-client',
  }
};