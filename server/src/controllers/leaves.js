import mongoose from 'mongoose';
import Leave from '../models/Leave.js';
import { sameName } from '../models/System.js';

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

// People change their own leave. A manager can change everyone's.
function checkOwner(user, leave) {
  if (user.role === 'manager' || sameName(user.name, leave.person)) return;
  throw httpError(403, 'You can change only your own leave');
}

export async function listLeaves(req, res) {
  res.json(await Leave.find().sort({ from: 1, to: 1 }));
}

export async function createLeave(req, res) {
  const leave = new Leave(leaveInput(req.body));
  await leave.validate();
  checkOwner(req.user, leave);
  await leave.save();
  res.status(201).json(leave);
}

export async function deleteLeave(req, res) {
  const leave = await Leave.findById(leaveId(req.params.id));
  if (!leave) throw httpError(404, 'Leave not found');
  checkOwner(req.user, leave);
  await leave.deleteOne();
  res.status(204).end();
}
