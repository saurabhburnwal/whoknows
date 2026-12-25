import { Router } from 'express';
import { createLeave, deleteLeave, listLeaves } from '../controllers/leaves.js';
import { requireUser } from '../middleware/auth.js';

const router = Router();

router.route('/').get(listLeaves).post(requireUser, createLeave);
router.route('/:id').delete(requireUser, deleteLeave);

export default router;
