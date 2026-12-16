import express from 'express';
import { 
  login, 
  getMe, 
  getUsers, 
  createUser, 
  deleteUser, 
  updateProfile, 
  getEmployeePerformance,
  forgotPassword,
  verifyResetToken,
  resetPassword
} from '../controllers/authController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.get('/verify-reset-token/:token', verifyResetToken);
router.post('/reset-password', resetPassword);

router.get('/me', authenticateToken, getMe);
router.put('/profile', authenticateToken, updateProfile);
router.get('/users', authenticateToken, getUsers);
router.get('/performance', authenticateToken, getEmployeePerformance);
router.post('/users', authenticateToken, createUser);
router.delete('/users/:id', authenticateToken, deleteUser);

export default router;
