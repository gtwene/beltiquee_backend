const express = require('express');
const router = express.Router();
const addressController = require('../controllers/address.controller');
const { authenticate } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const {
  createAddressValidator,
  updateAddressValidator,
  getAddressValidator,
  deleteAddressValidator,
} = require('../validators/address.validator');

// All address routes require authentication
router.use(authenticate);

router.get('/', addressController.getAddresses);
router.post('/', createAddressValidator, validate, addressController.createAddress);
router.get('/:id', getAddressValidator, validate, addressController.getAddressById);
router.put('/:id', updateAddressValidator, validate, addressController.updateAddress);
router.delete('/:id', deleteAddressValidator, validate, addressController.deleteAddress);
router.patch('/:id/default', getAddressValidator, validate, addressController.setDefaultAddress);

module.exports = router;