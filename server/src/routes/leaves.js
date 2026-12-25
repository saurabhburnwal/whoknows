import { Router } from 'express';
import { createLeave, deleteLeave, listLeaves } from '../controllers/leaves.js';

const router = Router();

router.route('/').get(listLeaves).post(createLeave);
router.route('/:id').delete(deleteLeave);

export default router;
