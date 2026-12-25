import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  user: { type: mongoose.ObjectId, ref: 'User', required: true },
  // MongoDB deletes a session by itself once this time has passed.
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export default mongoose.model('Session', sessionSchema);
