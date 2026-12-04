import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
}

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

export default function handler(_req: IncomingMessage, res: VercelResponse): void {
  const gasUrl = getValidatedEnvGasUrl();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    gasUrl,
    hasEnvGasUrl: Boolean(gasUrl),
  });
}
