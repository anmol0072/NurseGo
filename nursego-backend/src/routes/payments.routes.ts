import { Router } from 'express';
import { createOrder, verifyPayment, getWallet, topupWallet, subscribeCarePlus, getPaymentStatus } from '../controllers/payments.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.get('/status', getPaymentStatus as any);
router.post('/create-order', createOrder as any);
router.post('/verify', verifyPayment as any);
router.get('/wallet', authMiddleware, getWallet as any);
router.post('/wallet/topup', authMiddleware, topupWallet as any);
router.post('/subscribe', authMiddleware, subscribeCarePlus as any);

export default router;
