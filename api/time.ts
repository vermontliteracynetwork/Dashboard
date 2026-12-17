import type { VercelRequest, VercelResponse } from '@vercel/node';

// V2 Phase 2 (Build Queue 986): the server's clock, so Learn mode (Monday to Friday, 7am to 3pm) cannot be
// skipped by changing the iPad's date or time.
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ now: Date.now() });
}
