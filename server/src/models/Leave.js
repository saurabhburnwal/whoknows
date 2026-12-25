import mongoose from 'mongoose';
import { nameCollation } from './System.js';

const dateMessage = 'Choose a real date';

function trimText(value) {
  return typeof value === 'string' ? value.trim() : undefined;
}

function isRealDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const leaveSchema = new mongoose.Schema({
  person: {
    type: String,
    set: trimText,
    required: [true, 'Person is required'],
    maxlength: [100, 'Person can be at most 100 characters'],
  },
  // Store dates as YYYY-MM-DD strings so time zones cannot shift them.
  from: {
    type: String,
    set: trimText,
    required: [true, dateMessage],
    validate: { validator: isRealDate, message: dateMessage },
  },
  to: {
    type: String,
    set: trimText,
    required: [true, dateMessage],
    validate: [
      { validator: isRealDate, message: dateMessage },
      {
        validator(value) {
          return !isRealDate(this.from) || !isRealDate(value) || value >= this.from;
        },
        message: 'The last day cannot be before the first day',
      },
    ],
  },
});

// The same leave can only be added once. "Priya" and "priya" are the same person.
leaveSchema.index({ person: 1, from: 1, to: 1 }, { unique: true, collation: nameCollation });

export default mongoose.model('Leave', leaveSchema);
