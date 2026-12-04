import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

function safeTimingEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function parseJsonBody(rawBody: unknown): Record<string, unknown> {
  if (!rawBody) return {};
  if (typeof rawBody === 'string') {
    try {
      const parsed = JSON.parse(rawBody);
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (Buffer.isBuffer(rawBody)) {
    try {
      const parsed = JSON.parse(rawBody.toString('utf8'));
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof rawBody === 'object') {
    return rawBody as Record<string, unknown>;
  }
  return {};
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, message: 'Method not allowed.' });
    return;
  }

  try {
    const body = parseJsonBody(req.body);
    const password = typeof body.password === 'string' ? body.password : '';
    const clientGasUrl = typeof body.gasUrl === 'string' ? body.gasUrl.trim() : '';
    const envGasUrl = (
      process.env.GAS_WEB_APP_URL ||
      process.env.VITE_GAS_WEB_APP_URL ||
      ''
    ).trim();
    const gasUrl = clientGasUrl || envGasUrl;
    const authMode = body.mode === 'review' ? 'review' : 'edit';

    if (password.trim().length === 0) {
      res.status(400).json({ ok: false, message: 'Password wajib diisi.' });
      return;
    }

    if (gasUrl.length > 0) {
      let parsedGasUrl: URL;
      try {
        parsedGasUrl = new URL(gasUrl);
      } catch {
        res.status(400).json({ ok: false, message: 'Format URL Apps Script tidak valid.' });
        return;
      }

      if (
        parsedGasUrl.protocol !== 'https:' ||
        parsedGasUrl.hostname.toLowerCase() !== 'script.google.com'
      ) {
        res.status(400).json({
          ok: false,
          message: 'URL Apps Script harus menggunakan domain resmi https://script.google.com.',
        });
        return;
      }

      const action = authMode === 'review' ? 'verifyReviewPassword' : 'verifyPassword';
      const response = await fetch(parsedGasUrl.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, password }),
      });
      const text = await response.text();
      let parsed: { ok?: boolean; message?: string } = {};
      try {
        parsed = JSON.parse(text);
      } catch {
        res.status(502).json({ ok: false, message: 'Respons Apps Script tidak valid.' });
        return;
      }

      if (parsed.ok) {
        res.status(200).json({ ok: true, source: 'gas', mode: authMode });
      } else {
        res.status(401).json({
          ok: false,
          message:
            parsed.message ||
            (authMode === 'review'
              ? 'Password Mode Review Google Apps Script salah.'
              : 'Password Mode Edit Google Apps Script salah.'),
        });
      }
      return;
    }

    if (authMode === 'review') {
      const expectedReview = (process.env.REVIEW_MODE_PASSWORD || '').trim();
      if (!expectedReview) {
        res.status(503).json({
          ok: false,
          message:
            'REVIEW_MODE_PASSWORD belum diatur di server Vercel dan URL Google Apps Script belum terhubung.',
        });
        return;
      }
      if (safeTimingEqual(password, expectedReview)) {
        res.status(200).json({ ok: true, source: 'env', mode: 'review' });
      } else {
        res.status(401).json({ ok: false, message: 'Password Mode Review tidak sesuai.' });
      }
      return;
    }

    const expectedEdit = (process.env.ADMIN_EDIT_PASSWORD || '').trim();
    if (!expectedEdit) {
      res.status(503).json({
        ok: false,
        message:
          'ADMIN_EDIT_PASSWORD belum diatur di server Vercel dan URL Google Apps Script belum terhubung.',
      });
      return;
    }

    if (safeTimingEqual(password, expectedEdit)) {
      res.status(200).json({ ok: true, source: 'env', mode: 'edit' });
    } else {
      res.status(401).json({
        ok: false,
        message: 'Password tidak sesuai. Periksa kembali sandi Mode Edit.',
      });
    }
  } catch (err) {
    res.status(500).json({
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal memverifikasi password.',
    });
  }
}
