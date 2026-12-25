import { connectDb, disconnectDb } from './config/db.js';
import { env } from './config/env.js';
import System from './models/System.js';

const examples = [
  { name: 'Payroll', description: 'Monthly pay run', people: ['Sam'] },
  { name: 'Backups', people: ['Asha'], guideUrl: 'https://example.com/guides/backups' },
  { name: 'Billing', people: ['Sam', 'Lee'] },
  { name: 'Support inbox', people: ['Lee', 'Maya', 'Sam'] },
  { name: 'Deployments', people: ['Asha', 'Maya'], guideUrl: 'https://example.com/guides/deploy' },
  { name: 'Onboarding', people: ['Maya', 'Lee'], guideUrl: 'https://example.com/guides/onboarding' },
];

try {
  await connectDb(env.mongoUri);
  await System.init();
  for (const example of examples) {
    await System.updateOne({ name: example.name }, { $setOnInsert: example }, {
      upsert: true, runValidators: true,
    });
  }
  console.log('Six example systems are available');
} finally {
  await disconnectDb();
}
