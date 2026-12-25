import { Router } from 'express';
import { showSession, signIn, signInDemo, signOut, signUp } from '../controllers/auth.js';

const router = Router();

router.post('/users', signUp);
router.post('/demo', signInDemo);
router.route('/session').get(showSession).post(signIn).delete(signOut);

export default router;
