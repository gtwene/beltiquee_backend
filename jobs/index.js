// ============================================
// JOBS INITIALIZATION
// jobs/index.js
// ============================================

const abandonedCartJob = require('./abandonedCart.job');

/**
 * Initialize all cron jobs
 */
function initializeJobs() {
  console.log('📋 Initializing cron jobs...');
  
  // Start abandoned cart job
  abandonedCartJob.start();
  console.log('✓ Abandoned cart job started (runs daily at 10:00 AM)');
  
  console.log('✅ All jobs initialized successfully');
}

module.exports = { initializeJobs };