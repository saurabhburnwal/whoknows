import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import healthRouter from './routes/health.js';
import systemsRouter from './routes/systems.js';
import projectsRouter from './routes/projects.js';
import importRouter from './routes/import.js';
import leavesRouter from './routes/leaves.js';
import authRouter from './routes/auth.js';

const app = express();
// The live site is behind one proxy, which tells us the visitor's address and whether they used HTTPS.
app.set('trust proxy', 1);

app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/systems', systemsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/import', importRouter);
app.use('/api/leaves', leavesRouter);
app.use('/api/auth', authRouter);

// The live site runs as one service, so the API also sends the built React page.
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(fileURLToPath(new URL('../../client/dist', import.meta.url))));
}

app.use(notFound);
app.use(errorHandler);

export default app;
