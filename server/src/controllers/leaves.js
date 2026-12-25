import mongoose from 'mongoose';
import Leave from '../models/Leave.js';

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function leaveInput(body) {
  const { person, from, to } = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  return { person, from, to };
}

function leaveId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw httpError(400, 'Invalid leave id');
  }
  return id;
}

export async function listLeaves(req, res) {
  res.json(await Leave.find().sort({ from: 1, to: 1 }));
}

export async function createLeave(req, res) {
  const leave = await Leave.create(leaveInput(req.body));
  res.status(201).json(leave);
}

export async function deleteLeave(req, res) {
  const leave = await Leave.findByIdAndDelete(leaveId(req.params.id));
  if (!leave) throw httpError(404, 'Leave not found');
  res.status(204).end();
}
