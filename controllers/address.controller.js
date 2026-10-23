const { asyncHandler } = require('../middlewares/errorhandler');
const addressService = require('../services/address.service');
const { sendSuccess } = require('../utils/response');
// const { asyncHandler } = require('../middlewares/errorHandler');

class AddressController {
  /**
   * Create a new address
   * POST /api/addresses
   */
  createAddress = asyncHandler(async (req, res) => {
    const address = await addressService.createAddress(req.user.id, req.body);
    
    sendSuccess(res, 201, 'Address created successfully', address);
  });

  /**
   * Get all user addresses
   * GET /api/addresses
   */
  getAddresses = asyncHandler(async (req, res) => {
    const addresses = await addressService.getAddresses(req.user.id);
    
    sendSuccess(res, 200, 'Addresses retrieved successfully', addresses);
  });

  /**
   * Get address by ID
   * GET /api/addresses/:id
   */
  getAddressById = asyncHandler(async (req, res) => {
    const address = await addressService.getAddressById(req.user.id, req.params.id);
    
    sendSuccess(res, 200, 'Address retrieved successfully', address);
  });

  /**
   * Update address
   * PUT /api/addresses/:id
   */
  updateAddress = asyncHandler(async (req, res) => {
    const address = await addressService.updateAddress(req.user.id, req.params.id, req.body);
    
    sendSuccess(res, 200, 'Address updated successfully', address);
  });

  /**
   * Delete address
   * DELETE /api/addresses/:id
   */
  deleteAddress = asyncHandler(async (req, res) => {
    await addressService.deleteAddress(req.user.id, req.params.id);
    
    sendSuccess(res, 200, 'Address deleted successfully');
  });

  /**
   * Set default address
   * PATCH /api/addresses/:id/default
   */
  setDefaultAddress = asyncHandler(async (req, res) => {
    const address = await addressService.setDefaultAddress(req.user.id, req.params.id);
    
    sendSuccess(res, 200, 'Default address set successfully', address);
  });
}

module.exports = new AddressController();