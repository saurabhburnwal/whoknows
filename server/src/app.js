import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import healthRouter from './routes/health.js';
import systemsRouter from './routes/systems.js';
import projectsRouter from './routes/projects.js';
import importRouter from './routes/import.js';

const app = express();

app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

app.use('/api/health', healthRouter);
app.use('/api/systems', systemsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/import', importRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
