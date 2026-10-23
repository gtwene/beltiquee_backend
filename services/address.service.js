const prisma = require('../config/database');
const { AppError } = require('../middlewares/errorhandler');
// const { AppError } = require('../middlewares/errorHandler');

class AddressService {
  /**
   * Create a new address
   * @param {String} userId - User ID
   * @param {Object} data - Address data
   * @returns {Promise<Object>} Created address
   */
  async createAddress(userId, data) {
    const {
      fullName,
      phone,
      address1,
      address2,
      city,
      state,
      country,
      postalCode,
      isDefault,
    } = data;

    // If this is set as default, unset other default addresses
    if (isDefault) {
      await prisma.address.updateMany({
        where: {
          userId,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    const address = await prisma.address.create({
      data: {
        userId,
        fullName,
        phone,
        address1,
        address2,
        city,
        state,
        country,
        postalCode,
        isDefault: isDefault ?? false,
      },
    });

    return address;
  }

  /**
   * Get all user addresses
   * @param {String} userId - User ID
   * @returns {Promise<Array>} User addresses
   */
  async getAddresses(userId) {
    const addresses = await prisma.address.findMany({
      where: { userId },
      orderBy: [
        { isDefault: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    return addresses;
  }

  /**
   * Get address by ID
   * @param {String} userId - User ID
   * @param {String} addressId - Address ID
   * @returns {Promise<Object>} Address
   */
  async getAddressById(userId, addressId) {
    const address = await prisma.address.findUnique({
      where: { id: addressId },
    });

    if (!address) {
      throw new AppError('Address not found', 404);
    }

    // Verify address belongs to user
    if (address.userId !== userId) {
      throw new AppError('Unauthorized', 403);
    }

    return address;
  }

  /**
   * Update address
   * @param {String} userId - User ID
   * @param {String} addressId - Address ID
   * @param {Object} data - Update data
   * @returns {Promise<Object>} Updated address
   */
  async updateAddress(userId, addressId, data) {
    const {
      fullName,
      phone,
      address1,
      address2,
      city,
      state,
      country,
      postalCode,
      isDefault,
    } = data;

    // Check if address exists and belongs to user
    const address = await this.getAddressById(userId, addressId);

    // If this is set as default, unset other default addresses
    if (isDefault && !address.isDefault) {
      await prisma.address.updateMany({
        where: {
          userId,
          isDefault: true,
        },
        data: {
          isDefault: false,
        },
      });
    }

    const updatedAddress = await prisma.address.update({
      where: { id: addressId },
      data: {
        ...(fullName && { fullName }),
        ...(phone && { phone }),
        ...(address1 && { address1 }),
        ...(address2 !== undefined && { address2 }),
        ...(city && { city }),
        ...(state && { state }),
        ...(country && { country }),
        ...(postalCode && { postalCode }),
        ...(isDefault !== undefined && { isDefault }),
      },
    });

    return updatedAddress;
  }

  /**
   * Delete address
   * @param {String} userId - User ID
   * @param {String} addressId - Address ID
   * @returns {Promise<Boolean>} Success status
   */
  async deleteAddress(userId, addressId) {
    // Check if address exists and belongs to user
    await this.getAddressById(userId, addressId);

    await prisma.address.delete({
      where: { id: addressId },
    });

    return true;
  }

  /**
   * Set default address
   * @param {String} userId - User ID
   * @param {String} addressId - Address ID
   * @returns {Promise<Object>} Updated address
   */
  async setDefaultAddress(userId, addressId) {
    // Check if address exists and belongs to user
    await this.getAddressById(userId, addressId);

    // Unset other default addresses
    await prisma.address.updateMany({
      where: {
        userId,
        isDefault: true,
      },
      data: {
        isDefault: false,
      },
    });

    // Set this address as default
    const address = await prisma.address.update({
      where: { id: addressId },
      data: { isDefault: true },
    });

    return address;
  }
}

module.exports = new AddressService();