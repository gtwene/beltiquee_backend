// ============================================
// SMS SERVICE FOR E-COMMERCE PLATFORM
// services/sms.service.js
// ============================================

const axios = require('axios');

class SMSService {
  constructor() {
    this.endPoint = 'https://api.mnotify.com/api/sms/quick';
    this.apiKey = process.env.MNOTIFY_API_KEY || '';
    this.sender = 'B-COSMETICS';
  }

  /**
   * Main method to send SMS via mnotify API
   * @param {String|Array} recipients - Phone number(s) to send to
   * @param {String} message - SMS message content
   * @returns {Object} - API response
   */
  async sendSMS(recipients, message) {
    try {
      // Ensure recipients is an array
      const recipientArray = Array.isArray(recipients) ? recipients : [recipients];
      
      // Validate API key
      if (!this.apiKey) {
        console.error('MNOTIFY_API_KEY is not set in environment variables');
        // Don't throw error - just log it and return
        return { success: false, message: 'SMS service not configured' };
      }

      const data = {
        'recipient': recipientArray,
        'sender': this.sender,
        'message': message,
        'is_schedule': 'false',
        'schedule_date': ''
      };

      const url = this.endPoint + '?key=' + this.apiKey;
      
      const axiosConfig = {
        method: 'post',
        url: url,
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        data: data
      };

      console.log(`Sending SMS to ${recipientArray.join(', ')}...`);
      const response = await axios(axiosConfig);
      console.log('SMS sent successfully:', JSON.stringify(response.data));
      return response.data;
    } catch (error) {
      console.error('SMS sending failed:', error.response?.data || error.message);
      // Don't throw - just return failure
      return { success: false, message: 'Failed to send SMS' };
    }
  }

  /**
   * Format phone number to Ghana format (233XXXXXXXXX)
   * @param {String} phoneNumber - Raw phone number
   * @returns {String|null} - Formatted phone number or null
   */
  formatPhoneNumber(phoneNumber) {
    if (!phoneNumber) return null;
    
    // Remove all non-digit characters
    let cleaned = phoneNumber.replace(/[^\d]/g, '');
    
    // Handle Ghana phone numbers
    if (cleaned.startsWith('0')) {
      cleaned = '233' + cleaned.substring(1);
    }
    
    if (!cleaned.startsWith('233')) {
      cleaned = '233' + cleaned;
    }
    
    return cleaned;
  }

  /**
   * Send SMS when order is successfully placed
   * @param {String} phone - Customer phone number
   * @param {String} customerName - Customer's name
   * @param {String} orderNumber - Order ID/Number
   * @param {Number} total - Order total amount
   * @param {Number} itemCount - Number of items
   */
  async sendOrderPlacedSMS(phone, customerName, orderNumber, total, itemCount) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `Hi ${customerName},\n\nYour order #${orderNumber} has been placed successfully!\n\nItems: ${itemCount}\nTotal: GHS ${total}\n\nWe'll notify you when it ships.\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send SMS when payment is successful
   * @param {String} phone - Customer phone number
   * @param {String} customerName - Customer's name
   * @param {String} orderNumber - Order ID/Number
   * @param {Number} amount - Payment amount
   */
  async sendPaymentSuccessSMS(phone, customerName, orderNumber, amount) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `Hi ${customerName},\n\nPayment confirmed for order #${orderNumber}!\n\nAmount: GHS ${amount}\n\nYour order is being processed.\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send SMS when order status changes
   * @param {String} phone - Customer phone number
   * @param {String} customerName - Customer's name
   * @param {String} orderNumber - Order number
   * @param {String} status - New status (PROCESSING, SHIPPED, DELIVERED)
   */
  async sendOrderStatusUpdateSMS(phone, customerName, orderNumber, status) {
    const formattedPhone = this.formatPhoneNumber(phone);
    
    let message = '';
    
    switch(status) {
      case 'PROCESSING':
        message = `Hi ${customerName},\n\nYour order #${orderNumber} is now being processed. We'll pack it with care!\n\nBiney's Cosmetics`;
        break;
      case 'SHIPPED':
        message = `Hi ${customerName},\n\nGreat news! Your order #${orderNumber} has been shipped 📦\n\nExpect delivery within 2-3 days.\n\nBiney's Cosmetics`;
        break;
      case 'DELIVERED':
        message = `Hi ${customerName},\n\nYour order #${orderNumber} has been delivered! 🎉\n\nEnjoy your products and thank you for shopping with us!\n\nBiney's Cosmetics`;
        break;
      case 'CANCELLED':
        message = `Hi ${customerName},\n\nYour order #${orderNumber} has been cancelled.\n\nIf you didn't request this, please contact us.\n\nBiney's Cosmetics`;
        break;
      default:
        message = `Hi ${customerName},\n\nOrder #${orderNumber} status: ${status}\n\nBiney's Cosmetics`;
    }
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send SMS for abandoned cart reminder (items in cart >24 hours)
   * @param {String} phone - Customer phone number
   * @param {String} customerName - Customer's name
   * @param {Number} itemCount - Number of items in cart
   * @param {Number} cartTotal - Total cart value
   */
  async sendAbandonedCartSMS(phone, customerName, itemCount, cartTotal) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `Hi ${customerName},\n\nYou left ${itemCount} item(s) in your cart (GHS ${cartTotal}).\n\nDon't miss out! Complete your order now 🛒\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send security SMS when user logs in
   * @param {String} phone - User phone number
   * @param {String} userName - User's name
   * @param {String} loginTime - Login timestamp
   * @param {String} ipAddress - Optional IP address
   */
  async sendLoginNotificationSMS(phone, userName, loginTime, ipAddress = null) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const ipInfo = ipAddress ? `\nIP: ${ipAddress}` : '';
    const message = `🔐 Security Alert\n\nHi ${userName},\n\nYour account was just accessed.\nTime: ${loginTime}${ipInfo}\n\nNot you? Contact support immediately.\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send SMS when order is ready for pickup
   * @param {String} phone - Customer phone number
   * @param {String} customerName - Customer's name
   * @param {String} orderNumber - Order number
   * @param {String} pickupLocation - Pickup location address
   */
  async sendOrderReadyForPickupSMS(phone, customerName, orderNumber, pickupLocation) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `Hi ${customerName},\n\nYour order #${orderNumber} is ready for pickup!\n\nLocation: ${pickupLocation}\n\nBring your order ID.\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send SMS for low stock alert to admin
   * @param {String} phone - Admin phone number
   * @param {String} productName - Product name
   * @param {Number} currentStock - Current stock level
   */
  async sendLowStockAlertSMS(phone, productName, currentStock) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `⚠️ LOW STOCK ALERT\n\nProduct: ${productName}\nStock: ${currentStock} units\n\nRestock needed!\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send welcome SMS to new customer
   * @param {String} phone - Customer phone number
   * @param {String} customerName - Customer's name
   */
  async sendWelcomeSMS(phone, customerName) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `Welcome ${customerName}! 🎉\n\nThank you for joining Biney's Cosmetics.\n\nEnjoy shopping premium beauty products with fast delivery!\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }

  /**
   * Send SMS for password reset
   * @param {String} phone - User phone number
   * @param {String} userName - User's name
   * @param {String} resetCode - Password reset code
   */
  async sendPasswordResetSMS(phone, userName, resetCode) {
    const formattedPhone = this.formatPhoneNumber(phone);
    const message = `Hi ${userName},\n\nYour password reset code: ${resetCode}\n\nValid for 15 minutes.\n\nDidn't request this? Ignore this message.\n\nBiney's Cosmetics`;
    
    return this.sendSMS(formattedPhone, message);
  }
}

module.exports = new SMSService();