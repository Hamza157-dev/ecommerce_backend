import express from 'express';
import {
    registerUser,
    loginUser,
    verifyEmail,
    resendOTP,
    forgotPassword,
    resetPassword,
    refreshToken,
    logout,
    logoutAll,
} from '../controllers/auth.controller.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.post('/verify-email', verifyEmail);
router.post('/resend-otp', resendOTP);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.post('/refresh-token', refreshToken);
router.post('/logout', logout);
router.post('/logout-all', auth, logoutAll);

export default router;