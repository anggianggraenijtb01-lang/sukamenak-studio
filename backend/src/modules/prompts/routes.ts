import { Router } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/errors.js';
import { created, ok, pageMeta } from '../../lib/response.js';
import { requireAuth } from '../../middleware/auth.js';
import { receiveFile } from '../../middleware/upload.js';
import { createRateLimiter } from '../../middleware/rateLimit.js';
import { getValid, validate } from '../../middleware/validate.js';
import {
  analyzeSchemas,
  createPromptSchemas,
  generatePromptSchemas,
  idParams,
  improveSchemas,
  researchSchemas,
  listPromptsSchemas,
  translateSchemas,
  updatePromptSchemas,
  videoPromptSchemas,
} from './schemas.js';
import * as service from './service.js';

export const promptsRouter = Router();

promptsRouter.use(requireAuth);

const improveLimiter = createRateLimiter({ limit: env.IMPROVE_RATE_LIMIT_PER_MINUTE, keyBy: 'user' });

// Registered before `/:id` so "analyze" / "improve" are never parsed as ids.
promptsRouter.post('/analyze', validate(analyzeSchemas), (req, res) => {
  const { body } = getValid(req, analyzeSchemas);
  ok(res, service.analyze(body.text), 'Analisis prompt');
});

promptsRouter.post('/improve', improveLimiter, validate(improveSchemas), async (req, res) => {
  const { body } = getValid(req, improveSchemas);
  ok(res, await service.improve(req.user!.id, body.text), 'Prompt diperbaiki');
});

// The studio translates the creator's description before spending a generation, so the creator can read the
// English text the image model will be given. Same limiter: it calls a provider and writes nothing.
promptsRouter.post('/translate', improveLimiter, validate(translateSchemas), async (req, res) => {
  const { body } = getValid(req, translateSchemas);
  ok(res, await service.translateBrief(body.text), 'Deskripsi siap dipakai model gambar');
});

// A temporary scan: the uploaded image is processed in memory and is never saved as an asset.
promptsRouter.post('/from-image', improveLimiter, receiveFile, async (req, res) => {
  if (!req.file) {
    throw new AppError('VALIDATION_ERROR', 'Pilih gambar pada field "file"');
  }
  ok(res, await service.promptFromImage(req.file.buffer), 'Deskripsi gambar siap digunakan');
});

promptsRouter.post('/research', improveLimiter, validate(researchSchemas), async (req, res) => {
  const { body } = getValid(req, researchSchemas);
  ok(res, await service.researchSubject(body.query), 'Pengetahuan terkait ditemukan');
});

// A video prompt asks the same question as /improve, so it shares that limiter. Nothing is rendered here.
promptsRouter.post('/video', improveLimiter, validate(videoPromptSchemas), async (req, res) => {
  const { body } = getValid(req, videoPromptSchemas);
  ok(res, await service.videoPrompt(body), 'Prompt video siap dipakai');
});

// Prompt generator: every successful result is saved to the account before the response is sent.
promptsRouter.post('/generate', improveLimiter, validate(generatePromptSchemas), async (req, res) => {
  const { body } = getValid(req, generatePromptSchemas);
  ok(res, await service.generateAndSavePrompt(req.user!.id, body), 'Prompt siap dipakai dan tersimpan');
});

promptsRouter.get('/', validate(listPromptsSchemas), async (req, res) => {
  const { query } = getValid(req, listPromptsSchemas);
  const { items, total } = await service.listUserPrompts(req.user!.id, query.page, query.limit, query.source);
  ok(res, items, 'Prompt tersimpan', pageMeta(query.page, query.limit, total));
});

promptsRouter.post('/', validate(createPromptSchemas), async (req, res) => {
  const { body } = getValid(req, createPromptSchemas);
  created(res, await service.createUserPrompt(req.user!.id, body), 'Prompt disimpan');
});

promptsRouter.get('/:id', validate(idParams), async (req, res) => {
  const { params } = getValid(req, idParams);
  ok(res, await service.getUserPrompt(req.user!.id, params.id), 'Detail prompt');
});

promptsRouter.patch('/:id', validate(updatePromptSchemas), async (req, res) => {
  const { params, body } = getValid(req, updatePromptSchemas);
  ok(res, await service.updateUserPrompt(req.user!.id, params.id, body), 'Prompt diperbarui');
});

promptsRouter.delete('/:id', validate(idParams), async (req, res) => {
  const { params } = getValid(req, idParams);
  await service.deleteUserPrompt(req.user!.id, params.id);
  ok(res, { deleted: true }, 'Prompt dihapus');
});
