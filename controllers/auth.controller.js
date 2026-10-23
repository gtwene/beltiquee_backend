const { asyncHandler } = require('../middlewares/errorhandler');
const authService = require('../services/auth.service');
const smsService = require('../services/sms.service');
const { sendSuccess } = require('../utils/response');
// const { asyncHandler } = require('../middlewares/errorHandler');

class AuthController {
  /**
   * Register a new user
   * POST /api/auth/register
   */
  register = asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    
    sendSuccess(res, 201, 'User registered successfully', result);
  });

  /**
   * Login user
   * POST /api/auth/login
   */
  login = asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    
    // Send login security SMS
    if (result.user.phone) {
      try {
        const loginTime = new Date().toLocaleString('en-GB', {
          timeZone: 'Africa/Accra',
          dateStyle: 'short',
          timeStyle: 'short'
        });
        
        const ipAddress = req.ip || req.connection.remoteAddress || 'Unknown';
        
        await smsService.sendLoginNotificationSMS(
          result.user.phone,
          `${result.user.firstName} ${result.user.lastName}`,
          loginTime,
          ipAddress
        );
      } catch (smsError) {
        console.error('Failed to send login SMS:', smsError.message);
      }
    }
    
    sendSuccess(res, 200, 'Login successful', result);
  });

  /**
   * Get user profile
   * GET /api/auth/profile
   */
  getProfile = asyncHandler(async (req, res) => {
    const user = await authService.getProfile(req.user.id);
    
    sendSuccess(res, 200, 'Profile retrieved successfully', user);
  });

  /**
   * Update user profile
   * PUT /api/auth/profile
   */
  updateProfile = asyncHandler(async (req, res) => {
    const user = await authService.updateProfile(req.user.id, req.body);
    
    sendSuccess(res, 200, 'Profile updated successfully', user);
  });

  /**
   * Change password
   * POST /api/auth/change-password
   */
  changePassword = asyncHandler(async (req, res) => {
    await authService.changePassword(req.user.id, req.body);
    
    sendSuccess(res, 200, 'Password changed successfully');
  });
}

module.exports = new AuthController();