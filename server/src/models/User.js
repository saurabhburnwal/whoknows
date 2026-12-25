import mongoose from 'mongoose';
import { nameCollation } from './System.js';

export const demoName = 'Demo manager';

const userSchema = new mongoose.Schema({
  name: {
    type: String, trim: true,
    required: [true, 'Name is required'],
    maxlength: [100, 'Name can be at most 100 characters'],
  },
  // The demo account has no password. It is opened with one click.
  passwordHash: String,
  demo: Boolean,
  role: { type: String, enum: ['manager', 'member'], default: 'member' },
});

// "Priya" and "priya" are the same person, as everywhere else in the app.
userSchema.index({ name: 1 }, { unique: true, collation: nameCollation });

const User = mongoose.model('User', userSchema);

// Safe to run at every start: it adds the account only when it is missing.
export async function addDemoUser() {
  await User.updateOne({ demo: true }, { $setOnInsert: { name: demoName, role: 'manager' } }, { upsert: true });
}

export default User;
