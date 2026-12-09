import jwt from 'jsonwebtoken';
import ChatMessage from '../models/ChatMessage.js';
import User from '../models/User.js';

/**
 * Resolves the chat session from a Bearer token (if valid) or a client-supplied sessionId.
 */
const resolveSession = async (req, rawSessionId) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_KEY);
      const user = await User.findById(decoded.id).select('_id');
      if (user) {
        return { sessionId: `user:${user._id}`, userId: user._id };
      }
    } catch {
      // Fall through to guest sessionId when token is expired or invalid
    }
  }

  const cleaned = String(rawSessionId ?? '').trim();
  if (!cleaned || cleaned.length > 120) {
    return null;
  }
  return { sessionId: `guest:${cleaned}`, userId: null };
};

// GET /chat/messages?sessionId=...
export const getMessages = async (req, res) => {
  try {
    const resolved = await resolveSession(req, req.query.sessionId);
    if (!resolved) {
      return res.status(400).json({ success: false, message: 'Valid sessionId or login is required' });
    }

    const messages = await ChatMessage.find({ sessionId: resolved.sessionId })
      .sort({ createdAt: 1 })
      .limit(200);

    return res.status(200).json({ success: true, data: messages });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /chat/messages
export const sendMessage = async (req, res) => {
  try {
    const text = String(req.body.text ?? '').trim();
    if (!text) {
      return res.status(400).json({ success: false, message: 'Message text is required' });
    }

    const resolved = await resolveSession(req, req.body.sessionId);
    if (!resolved) {
      return res.status(400).json({ success: false, message: 'Valid sessionId or login is required' });
    }

    const created = await ChatMessage.create({
      sessionId: resolved.sessionId,
      user: resolved.userId,
      sender: 'user',
      text: text.slice(0, 1000),
    });

    return res.status(201).json({ success: true, data: created });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// GET /chat/admin/threads (protected, admin)
export const getAdminThreads = async (req, res) => {
  try {
    const threads = await ChatMessage.aggregate([
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: '$sessionId',
          lastMessage: { $first: '$text' },
          lastSender: { $first: '$sender' },
          lastAt: { $first: '$createdAt' },
          userId: { $first: '$user' },
          count: { $sum: 1 },
        },
      },
      { $sort: { lastAt: -1 } },
      { $limit: 100 },
    ]);

    return res.status(200).json({ success: true, data: threads });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

// POST /chat/admin/reply (protected, admin)
export const sendAdminReply = async (req, res) => {
  try {
    const sessionId = String(req.body.sessionId ?? '').trim();
    const text = String(req.body.text ?? '').trim();
    if (!sessionId || !text) {
      return res.status(400).json({ success: false, message: 'sessionId and text are required' });
    }

    const reply = await ChatMessage.create({
      sessionId,
      sender: 'support',
      text: text.slice(0, 1000),
    });

    return res.status(201).json({ success: true, data: reply });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};
