/**
 * ai.controller.js
 *
 * Proxies Gemini API for AI chat. API key stays SERVER-SIDE only.
 * Persists chat history in ChatMessage table.
 *
 * If GEMINI_API_KEY is not set, returns a structured "not configured"
 * response so the frontend can fall back gracefully.
 */
const prisma = require('../lib/prisma');

const ok = (res, data) => res.json({ success: true, data });
const err = (res, msg, code = 400) => res.status(code).json({ success: false, message: msg });

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

/**
 * POST /api/ai/chat
 * Body: { messages: [{role, content}], systemPrompt?: string }
 */
exports.chat = async (req, res) => {
  const { messages = [], systemPrompt = '' } = req.body;
  if (!messages.length) return err(res, 'messages array required');

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return res.status(503).json({
      success: false,
      notConfigured: true,
      message: 'Gemini API key not configured. Add GEMINI_API_KEY to backend/.env',
    });
  }

  // Build Gemini request — single-turn with system prompt prepended
  const userMessage = messages[messages.length - 1]?.content || '';
  const fullPrompt = systemPrompt
    ? `${systemPrompt}\n\n---\nStudent: ${userMessage}`
    : userMessage;

  try {
    const response = await fetch(`${GEMINI_URL}?key=${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
        generationConfig: { temperature: 0.5, maxOutputTokens: 800 },
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('[Gemini API] Error:', text);
      return err(res, 'Gemini API error', 502);
    }

    const json = await response.json();
    const reply = json?.candidates?.[0]?.content?.parts?.[0]?.text || 'No response.';

    // Persist both user message and assistant reply
    await prisma.chatMessage.createMany({
      data: [
        { userId: req.user.id, role: 'user', content: userMessage },
        { userId: req.user.id, role: 'assistant', content: reply },
      ],
    });

    ok(res, { reply });
  } catch (e) {
    console.error('[ai.chat]', e.message);
    err(res, 'Failed to get AI response', 502);
  }
};

/**
 * GET /api/ai/history
 * Returns last 50 messages for the user.
 */
exports.getHistory = async (req, res) => {
  try {
    const msgs = await prisma.chatMessage.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });
    ok(res, msgs.map(m => ({ role: m.role, content: m.content, time: m.createdAt })));
  } catch (e) {
    err(res, e.message, 500);
  }
};

/**
 * DELETE /api/ai/history
 * Clears all chat messages for the user.
 */
exports.clearHistory = async (req, res) => {
  try {
    await prisma.chatMessage.deleteMany({ where: { userId: req.user.id } });
    ok(res, { cleared: true });
  } catch (e) {
    err(res, e.message, 500);
  }
};
