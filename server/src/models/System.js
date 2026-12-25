import mongoose from 'mongoose';
import { calculateRisk } from '../utils/risk.js';

function validGuideUrl(value) {
  if (value == null) return true;
  return /^https?:\/\/[^/\\\s]/i.test(value) && !/[\\\s]/.test(value) && URL.canParse(value);
}

const systemSchema = new mongoose.Schema({
  name: { type: String, cast: false, trim: true, required: true, unique: true, maxlength: 60 },
  description: { type: String, cast: false, trim: true, maxlength: 200 },
  people: {
    type: [{ type: String, cast: false, trim: true, required: true }],
    castNonArrays: false,
    required: true,
    validate: [
      {
        validator: names => names.length > 0,
        message: 'At least one person must know the system',
      },
      {
        validator: names => new Set(names.map(name => name?.toLowerCase())).size === names.length,
        message: 'People must have distinct names, ignoring case',
      },
    ],
  },
  guideUrl: {
    type: String,
    cast: false,
    set: value => typeof value === 'string' ? value.trim() || undefined : value,
    validate: { validator: validGuideUrl, message: 'guideUrl must be a valid HTTP or HTTPS URL' },
  },
}, { toJSON: { virtuals: true }, id: false });

systemSchema.virtual('risk').get(function () {
  return calculateRisk(this);
});

export default mongoose.model('System', systemSchema);
