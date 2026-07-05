/**
 * src/controllers/note.controller.js
 */
const noteService                       = require('../services/note.service');
const { successResponse, paginatedResponse } = require('../utils/response');
const asyncHandler                      = require('../utils/asyncHandler');

const list      = asyncHandler(async (req, res) => {
  const { notes, page, limit, total } = await noteService.listNotes(req.user.id, req.query);
  return paginatedResponse(res, { data: notes, page, limit, total });
});
const create    = asyncHandler(async (req, res) => {
  const note = await noteService.createNote(req.user.id, req.body);
  return successResponse(res, { message: 'Note created', data: note, statusCode: 201 });
});
const get       = asyncHandler(async (req, res) => {
  return successResponse(res, { data: await noteService.getNote(req.user.id, req.params.id) });
});
const update    = asyncHandler(async (req, res) => {
  return successResponse(res, { message: 'Note updated', data: await noteService.updateNote(req.user.id, req.params.id, req.body) });
});
const togglePin = asyncHandler(async (req, res) => {
  return successResponse(res, { message: 'Pin toggled', data: await noteService.togglePin(req.user.id, req.params.id) });
});
const remove    = asyncHandler(async (req, res) => {
  await noteService.deleteNote(req.user.id, req.params.id);
  return successResponse(res, { message: 'Note deleted' });
});

module.exports = { list, create, get, update, togglePin, remove };
