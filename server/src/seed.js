import { connectDb, disconnectDb } from './config/db.js';
import { env } from './config/env.js';
import System, { defaultProject, nameCollation } from './models/System.js';

const examples = [
  { name: 'Payments', people: ['Priya'] },
  { name: 'Login', people: ['Priya'] },
  { name: 'Search', people: ['Arjun', 'Meera'] },
  { name: 'Email alerts', people: ['Priya', 'Arjun'] },
  { name: 'Deployments', people: ['Arjun', 'Meera'], guideUrl: 'https://example.com/guides/deploy' },
  { name: 'Backups', people: ['Meera'], guideUrl: 'https://example.com/guides/backups' },
];

try {
  await connectDb(env.mongoUri);
  await System.init();
  for (const example of examples) {
    const key = { project: defaultProject, name: example.name };
    await System.updateOne(key, { $setOnInsert: { ...example, ...key } }, {
      upsert: true, runValidators: true, collation: nameCollation,
    });
  }
  console.log('Six example systems are available');
} finally {
  await disconnectDb();
}
