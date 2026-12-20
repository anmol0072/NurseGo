import { Router } from 'express';
import { authMiddleware } from '../middlewares/auth.middleware';
import {
  createTelehealthRequest,
  getPatientTelehealthRequests,
  getNurseTelehealthRequests,
  acceptTelehealthRequest,
  startTelehealthCall,
  completeTelehealthRequest,
} from '../controllers/telehealth.controller';

const router = Router();

router.post('/', authMiddleware, createTelehealthRequest);
router.get('/patient', authMiddleware, getPatientTelehealthRequests);
router.get('/nurse', authMiddleware, getNurseTelehealthRequests);
router.post('/:id/accept', authMiddleware, acceptTelehealthRequest);
router.post('/:id/start-call', authMiddleware, startTelehealthCall);
router.post('/:id/complete', authMiddleware, completeTelehealthRequest);

export default router;
