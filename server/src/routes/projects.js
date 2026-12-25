import { Router } from 'express';
import { deleteProject } from '../controllers/systems.js';

const router = Router();
router.delete('/:name', deleteProject);

export default router;
