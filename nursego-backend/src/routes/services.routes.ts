import { Router } from 'express';
import { getServices, addService, updateService, deleteService } from '../controllers/services.controller';
import { adminAuthMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.get('/', getServices);
router.post('/', adminAuthMiddleware, addService);
router.put('/:id', adminAuthMiddleware, updateService);
router.delete('/:id', adminAuthMiddleware, deleteService);

export default router;
