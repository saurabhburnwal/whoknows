import { Router } from 'express';
import { createSystem, deleteSystem, listSystems, updateSystem } from '../controllers/systems.js';
import { requireManager, requireUser } from '../middleware/auth.js';

const router = Router();

// Adding stays open, so the VS Code extension can save a folder without a login.
router.route('/').get(listSystems).post(createSystem);
router.route('/:id')
  .put(requireUser, updateSystem)
  .patch(requireUser, updateSystem)
  .delete(requireUser, requireManager, deleteSystem);

export default router;
