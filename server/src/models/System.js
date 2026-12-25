import mongoose from 'mongoose';
import { calculateRisk } from '../utils/risk.js';

function validGuideUrl(value) {
  if (value == null) return true;
  return /^https?:\/\/[^/\\\s]/i.test(value) && !/[\\\s]/.test(value) && URL.canParse(value);
}

export const nameCollation = { locale: 'en', strength: 2 };
// Compares two names in the same way as the database.
export function sameName(a, b) {
  return a.localeCompare(b, 'en', { sensitivity: 'accent' }) === 0;
}
export const defaultProject = 'My team';
// GitHub allows 39 characters for an owner and 100 for a repository, plus the slash.
export const projectLimit = 140;
const peopleRequired = 'At least one person must know the system';

export const sharesMessage = 'Commit shares must be whole numbers from 1 to 100, one for each person';

const systemSchema = new mongoose.Schema({
  project: {
    type: String, cast: false, default: defaultProject,
    set: value => typeof value === 'string' ? value.trim() || defaultProject : value,
    required: [true, 'Project must be text'],
    maxlength: [projectLimit, 'Project can be at most 140 characters'],
  },
  name: {
    type: String, cast: false, trim: true,
    required: [true, 'Name is required'],
    maxlength: [60, 'Name can be at most 60 characters'],
  },
  description: {
    type: String, cast: false, trim: true,
    maxlength: [200, 'Description can be at most 200 characters'],
  },
  people: {
    type: [{
      type: String, cast: false, trim: true,
      required: [true, 'Names of people cannot be blank'],
      maxlength: [100, 'Names of people can be at most 100 characters'],
    }],
    castNonArrays: false,
    required: [true, peopleRequired],
    validate: [
      {
        validator: names => names.length > 0,
        message: peopleRequired,
      },
      { validator: names => names.length <= 100, message: 'A system can have at most 100 people' },
      {
        validator: names => new Set(names.map(name => name?.toLowerCase())).size === names.length,
        message: 'People must have distinct names, ignoring case',
      },
    ],
  },
  // Percent of the sampled commits, in the same order as people. Only imported folders have it.
  shares: {
    type: [{
      type: Number, cast: false,
      validate: { validator: share => Number.isInteger(share) && share >= 1 && share <= 100, message: sharesMessage },
    }],
    castNonArrays: false,
    default: undefined,
    validate: {
      validator(shares) { return shares == null || shares.length === this.people?.length; },
      message: sharesMessage,
    },
  },
  guideUrl: {
    type: String,
    cast: false,
    set: value => typeof value === 'string' ? value.trim() || undefined : value,
    validate: { validator: validGuideUrl, message: 'Guide URL must be a valid HTTP or HTTPS link' },
  },
}, { toJSON: { virtuals: true }, id: false });

systemSchema.index({ project: 1, name: 1 }, {
  name: 'unique_project_system_name_ignore_case',
  unique: true,
  collation: nameCollation,
});

systemSchema.virtual('risk').get(function () {
  return calculateRisk(this);
});

export default mongoose.model('System', systemSchema);
