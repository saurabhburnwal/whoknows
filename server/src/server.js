import app from './app.js';
import { connectDb } from './config/db.js';
import { env } from './config/env.js';
import System from './models/System.js';

try {
  await connectDb(env.mongoUri);
  await System.init();
  app.listen(env.port, () => console.log(`API running on http://localhost:${env.port}`));
} catch (err) {
  console.error('Could not start the API:', err.message);
  process.exit(1);
}
