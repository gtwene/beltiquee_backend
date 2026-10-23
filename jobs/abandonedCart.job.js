// ============================================
// ABANDONED CART CRON JOB
// jobs/abandonedCart.job.js
// ============================================

const cron = require('node-cron');
const prisma = require('../config/database');
const smsService = require('../services/sms.service');

/**
 * Check for abandoned carts and send SMS reminders
 * Runs every day at 10:00 AM
 */
const abandonedCartJob = cron.schedule('0 10 * * *', async () => {
  console.log('Running abandoned cart job...');
  
  try {
    // Get carts that haven't been updated in 24 hours and have items
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const abandonedCarts = await prisma.cart.findMany({
      where: {
        updatedAt: {
          lte: twentyFourHoursAgo
        },
        items: {
          some: {} // Has at least one item
        }
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            phone: true,
            email: true
          }
        },
        items: {
          include: {
            product: {
              select: {
                name: true,
                price: true
              }
            }
          }
        }
      }
    });

    console.log(`Found ${abandonedCarts.length} abandoned carts`);

    // Send SMS to each customer
    for (const cart of abandonedCarts) {
      if (!cart.user.phone) continue; // Skip if no phone number

      const itemCount = cart.items.length;
      const cartTotal = cart.subtotal || 0;
      const customerName = `${cart.user.firstName} ${cart.user.lastName}`;

      try {
        await smsService.sendAbandonedCartSMS(
          cart.user.phone,
          customerName,
          itemCount,
          cartTotal.toFixed(2)
        );
        console.log(`Sent abandoned cart SMS to ${cart.user.email}`);
      } catch (error) {
        console.error(`Failed to send SMS to ${cart.user.email}:`, error.message);
      }
    }

    console.log('Abandoned cart job completed');
  } catch (error) {
    console.error('Abandoned cart job error:', error);
  }
});

module.exports = abandonedCartJob;