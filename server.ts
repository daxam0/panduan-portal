import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '5mb' }));

function getValidatedEnvGasUrl(): string {
  const raw = (
    process.env.GAS_WEB_APP_URL ||
    process.env.VITE_GAS_WEB_APP_URL ||
    ''
  ).trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      parsed.hostname.toLowerCase() === 'script.google.com'
    ) {
      return parsed.toString();
    }
  } catch {
    // ignore malformed URL
  }
  return '';
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public portal runtime configuration (global Apps Script Web App URL if configured)
app.get('/api/config', (_req, res) => {
  const gasUrl = getValidatedEnvGasUrl();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    gasUrl,
    hasEnvGasUrl: Boolean(gasUrl),
  });
});

// Server-side password verification for Mode Edit and Mode Review (local or GAS relay)
app.post('/api/auth/verify', async (req, res) => {
  try {
    const { password, gasUrl, mode } = req.body as {
      password?: string;
      gasUrl?: string;
      mode?: 'edit' | 'review';
    };
    const authMode = mode === 'review' ? 'review' : 'edit';

    if (typeof password !== 'string' || password.trim().length === 0) {
      res.status(400).json({ ok: false, message: 'Password wajib diisi.' });
      return;
    }

    const effectiveGasUrl =
      typeof gasUrl === 'string' && gasUrl.trim().length > 0
        ? gasUrl.trim()
        : getValidatedEnvGasUrl();

    if (effectiveGasUrl.length > 0) {
      let parsedGasUrl: URL;
      try {
        parsedGasUrl = new URL(effectiveGasUrl);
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
        res.json({ ok: true, source: 'gas', mode: authMode });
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
      const expectedReview = process.env.REVIEW_MODE_PASSWORD || 'review2026';
      if (password === expectedReview) {
        res.json({ ok: true, source: 'local', mode: 'review' });
      } else {
        res.status(401).json({
          ok: false,
          message: 'Password Mode Review tidak sesuai.',
        });
      }
      return;
    }

    const expectedPassword = process.env.ADMIN_EDIT_PASSWORD || 'donatello2026';
    if (password === expectedPassword) {
      res.json({ ok: true, source: 'local', mode: 'edit' });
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
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal Panduan Digital listening on http://localhost:${PORT}`);
  });
}

startServer();
