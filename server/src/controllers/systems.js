import mongoose from 'mongoose';
import System, { defaultProject, nameCollation, projectLimit } from '../models/System.js';

const fields = ['name', 'project', 'description', 'people', 'shares', 'guideUrl'];

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function systemInput(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) {
    throw httpError(400, 'Provide a non-empty system object');
  }
  if (Object.keys(body).some(key => !fields.includes(key))) {
    throw httpError(400, `Allowed fields are ${fields.join(', ')}`);
  }
  return body;
}

function systemId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw httpError(400, 'Invalid system id');
  }
  return id;
}

// Someone added by hand has no commit share, so the list then has none at all.
function keepShares(system, before) {
  if (!Array.isArray(system.people)) return;
  const shares = system.people.map(name => before.get(name?.toLowerCase()));
  system.shares = shares.every(Boolean) ? shares : undefined;
}

export async function listSystems(req, res) {
  res.json(await System.find());
}

export async function createSystem(req, res) {
  const system = await System.create(systemInput(req.body));
  res.status(201).json(system);
}

export async function updateSystem(req, res) {
  const input = systemInput(req.body);
  const system = await System.findById(systemId(req.params.id));
  if (!system) throw httpError(404, 'System not found');
  const before = new Map(system.people.map((name, i) => [name.toLowerCase(), system.shares?.[i]]));
  system.set(input);
  if (!('shares' in input)) keepShares(system, before);
  await system.save();
  res.json(system);
}

export async function deleteSystem(req, res) {
  const system = await System.findByIdAndDelete(systemId(req.params.id));
  if (!system) throw httpError(404, 'System not found');
  res.status(204).end();
}

export async function deleteProject(req, res) {
  const project = req.params.name.trim();
  if (!project || project.length > projectLimit) throw httpError(400, 'Invalid project name');
  if (project.localeCompare(defaultProject, 'en', { sensitivity: 'accent' }) === 0) {
    throw httpError(400, 'My team cannot be removed');
  }
  const result = await System.deleteMany({ project }).collation(nameCollation);
  if (!result.deletedCount) throw httpError(404, 'Project not found');
  res.status(204).end();
}
