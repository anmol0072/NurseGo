import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { getAddresses, createAddress, deleteAddress } from '../controllers/addresses.controller';

const router = Router();

router.get('/', authMiddleware, getAddresses);
router.post('/', authMiddleware, createAddress);
router.delete('/:id', authMiddleware, deleteAddress);

export default router;
