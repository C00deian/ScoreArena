import { Router } from 'express';
import {
  getUser,
  googleLogin,
  startPhoneLogin,
  verifyPhoneLogin,
} from '../controllers/authController';
import { requireAuth } from '../middleware/auth';

export const authRoutes = Router();

authRoutes.get('/users/:uid', requireAuth, getUser);
authRoutes.post('/google', googleLogin);
authRoutes.post('/phone/start', startPhoneLogin);
authRoutes.post('/phone/verify', verifyPhoneLogin);
