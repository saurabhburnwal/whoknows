import { connectDb, disconnectDb } from './config/db.js';
import { env } from './config/env.js';
import System, { defaultProject, nameCollation } from './models/System.js';
import Leave from './models/Leave.js';

function localDate(base, days = 0) {
  const date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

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

  const today = new Date();
  const todayIso = localDate(today);
  const sampleLeaves = [
    { person: 'Priya', from: localDate(today, 3), to: localDate(today, 5) },
    { person: 'Arjun', from: localDate(today, 10), to: localDate(today, 11) },
  ];
  for (const leave of sampleLeaves) {
    const existing = await Leave.exists({ person: leave.person, to: { $gte: todayIso } })
      .collation(nameCollation);
    if (!existing) await Leave.create(leave);
  }
  console.log('Sample leaves are available');
} finally {
  await disconnectDb();
}
