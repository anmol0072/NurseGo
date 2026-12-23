import { Router } from 'express';
import { chatWithAI, getAIStatus } from '../controllers/ai.controller';

const router = Router();

router.get('/status', getAIStatus);
router.post('/chat', chatWithAI);

export default router;
