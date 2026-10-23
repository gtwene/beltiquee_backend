const axios = require('axios');
const paystackConfig = require('../config/paystack');
const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
// const { AppError } = require('../middlewares/errorHandler');

class PaymentService {
  constructor() {
    this.baseUrl = paystackConfig.baseUrl;
    this.secretKey = paystackConfig.secretKey;
    this.headers = {
      Authorization: `Bearer ${this.secretKey}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Initialize Paystack payment
   * @param {Object} data - Payment data
   * @returns {Promise<Object>} Payment initialization response
   */
  async initializePayment(data) {
    const { orderId, email, amount, metadata } = data;

    try {
      const response = await axios.post(
        `${this.baseUrl}/transaction/initialize`,
        {
          email,
          amount: Math.round(amount * 100), // Convert to kobo (Paystack expects amount in kobo)
          currency: 'GHS', // Ghana Cedis
          reference: orderId,
          callback_url: paystackConfig.callbackUrl,
          metadata: {
            orderId,
            ...metadata,
          },
        },
        { headers: this.headers }
      );

      return {
        success: true,
        authorizationUrl: response.data.data.authorization_url,
        accessCode: response.data.data.access_code,
        reference: response.data.data.reference,
      };
    } catch (error) {
      console.error('Paystack initialization error:', error.response?.data || error.message);
      throw new AppErrorr(
        error.response?.data?.message || 'Failed to initialize payment',
        400
      );
    }
  }

  /**
   * Verify Paystack payment
   * @param {String} reference - Payment reference
   * @returns {Promise<Object>} Payment verification response
   */
  async verifyPayment(reference) {
    try {
      const response = await axios.get(
        `${this.baseUrl}/transaction/verify/${reference}`,
        { headers: this.headers }
      );

      const { data } = response.data;

      return {
        success: data.status === 'success',
        reference: data.reference,
        amount: data.amount / 100, // Convert from kobo to cedis
        currency: data.currency,
        paidAt: data.paid_at,
        channel: data.channel,
        customer: data.customer,
        metadata: data.metadata,
      };
    } catch (error) {
      console.error('Paystack verification error:', error.response?.data || error.message);
      throw new AppError(
        error.response?.data?.message || 'Failed to verify payment',
        400
      );
    }
  }

  /**
   * Verify payment and update order status
   * @param {String} reference - Payment reference (order number)
   * @returns {Promise<Object>} Verification result with updated order
   */
  async verifyAndUpdateOrder(reference) {
    // Verify payment with Paystack
    const verification = await this.verifyPayment(reference);

    if (!verification.success) {
      throw new AppError('Payment verification failed', 400);
    }

    // Get order by reference (orderNumber)
    const order = await prisma.order.findUnique({
      where: { orderNumber: reference },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    // Only update if payment is not already completed
    if (order.paymentStatus !== 'COMPLETED') {
      await prisma.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: 'COMPLETED',
          status: order.status === 'PENDING' ? 'PROCESSING' : order.status,
        },
      });
    }

    return verification;
  }

  /**
   * Process payment for an order
   * @param {String} userId - User ID
   * @param {String} orderId - Order ID
   * @returns {Promise<Object>} Payment initialization response
   */
  async processOrderPayment(userId, orderId) {
    // Get order details
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: {
          select: {
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    // Verify order belongs to user
    if (order.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    // Check if order is already paid
    if (order.paymentStatus === 'COMPLETED') {
      throw new AppError('Order is already paid', 400);
    }

    // Check if order is cancelled
    if (order.status === 'CANCELLED') {
      throw new AppError('Cannot pay for cancelled order', 400);
    }

    // Initialize payment
    const paymentData = await this.initializePayment({
      orderId: order.orderNumber,
      email: order.user.email,
      amount: parseFloat(order.total),
      metadata: {
        orderId: order.id,
        orderNumber: order.orderNumber,
        customerName: `${order.user.firstName} ${order.user.lastName}`,
      },
    });

    // Update order with payment reference
    await prisma.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: 'PENDING',
      },
    });

    return paymentData;
  }

  /**
   * Handle payment callback/webhook
   * @param {Object} data - Callback data
   * @returns {Promise<Object>} Updated order
   */
  async handlePaymentCallback(data) {
    const { reference } = data;

    // Verify payment with Paystack
    const verification = await this.verifyPayment(reference);

    if (!verification.success) {
      throw new AppError('Payment verification failed', 400);
    }

    // Get order by reference (orderNumber)
    const order = await prisma.order.findUnique({
      where: { orderNumber: reference },
    });

    if (!order) {
      throw new AppError('Order not found', 404);
    }

    // Update order payment status
    const updatedOrder = await prisma.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: 'COMPLETED',
        status: order.status === 'PENDING' ? 'PROCESSING' : order.status,
      },
      include: {
        items: {
          include: {
            product: true,
          },
        },
        address: true,
        user: {
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
          },
        },
      },
    });

    return {
      order: updatedOrder,
      payment: verification,
    };
  }

  /**
   * Get payment channels
   * @returns {Promise<Array>} Available payment channels
   */
  async getPaymentChannels() {
    return [
      {
        name: 'Mobile Money',
        code: 'mobile_money',
        description: 'Pay with MTN, Vodafone, or AirtelTigo',
      },
      {
        name: 'Card',
        code: 'card',
        description: 'Pay with Visa, Mastercard, or Verve',
      },
      {
        name: 'Bank Transfer',
        code: 'bank',
        description: 'Pay via bank transfer',
      },
    ];
  }

  /**
   * Refund payment
   * @param {String} reference - Payment reference
   * @param {Number} amount - Amount to refund (optional, defaults to full refund)
   * @returns {Promise<Object>} Refund response
   */
  async refundPayment(reference, amount = null) {
    try {
      const payload = {
        transaction: reference,
      };

      if (amount) {
        payload.amount = Math.round(amount * 100); // Convert to kobo
      }

      const response = await axios.post(
        `${this.baseUrl}/refund`,
        payload,
        { headers: this.headers }
      );

      return {
        success: true,
        message: response.data.message,
        data: response.data.data,
      };
    } catch (error) {
      console.error('Paystack refund error:', error.response?.data || error.message);
      throw new AppError(
        error.response?.data?.message || 'Failed to process refund',
        400
      );
    }
  }
}

module.exports = new PaymentService();