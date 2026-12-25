import { Router } from 'express';
import { deleteProject } from '../controllers/systems.js';
import { requireManager, requireUser } from '../middleware/auth.js';

const router = Router();
router.delete('/:name', requireUser, requireManager, deleteProject);

export default router;
