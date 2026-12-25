import mongoose from 'mongoose';
import System from '../models/System.js';

const fields = ['name', 'description', 'people', 'guideUrl'];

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
  system.set(input);
  await system.save();
  res.json(system);
}

export async function deleteSystem(req, res) {
  const system = await System.findByIdAndDelete(systemId(req.params.id));
  if (!system) throw httpError(404, 'System not found');
  res.status(204).end();
}
