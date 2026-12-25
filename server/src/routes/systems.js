import { Router } from 'express';
import { createSystem, deleteSystem, listSystems, updateSystem } from '../controllers/systems.js';

const router = Router();

router.route('/').get(listSystems).post(createSystem);
router.route('/:id').put(updateSystem).patch(updateSystem).delete(deleteSystem);

export default router;
