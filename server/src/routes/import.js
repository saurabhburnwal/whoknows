import { Router } from 'express';
import { preview } from '../controllers/import.js';

const router = Router();
router.post('/preview', preview);

export default router;
