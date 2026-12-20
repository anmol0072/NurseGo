import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import { getFamilyMembers, addFamilyMember, deleteFamilyMember } from '../controllers/family.controller';

const router = Router();

router.get('/', authMiddleware, getFamilyMembers);
router.post('/', authMiddleware, addFamilyMember);
router.delete('/:id', authMiddleware, deleteFamilyMember);

export default router;
