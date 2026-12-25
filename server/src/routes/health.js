import { Router } from 'express';
import mongoose from 'mongoose';

const router = Router();

router.get('/', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
  res.json({ status: 'ok', database: isDbConnected ? 'connected' : 'disconnected' });
});

export default router;
