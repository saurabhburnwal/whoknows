import { previewRepository } from '../services/github.js';
import { calculateRisk } from '../utils/risk.js';

export async function preview(req, res) {
  const folders = await previewRepository(req.body?.repo);
  res.json(folders.map(folder => ({ ...folder, risk: calculateRisk(folder) })));
}
