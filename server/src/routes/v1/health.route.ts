import { Router, Request, Response } from 'express';
import { isDbConnected, getDbState } from '../../config/database';

const router = Router();

// ─── GET /api/health (and /api/v1/health, /health) ───────────────────────────
// Lightweight health-check endpoint for uptime monitors (e.g. UptimeRobot, Render)
// Returns HTTP 200 without DB connection or sensitive information.
router.get('/', (_req: Request, res: Response): void => {
  res.status(200).json({
    status: 'ok',
    service: 'VASTRON API',
    success: true,
    message: 'API is running',
    timestamp: new Date().toISOString(),
  });
});

// ─── GET /api/v1/health/db ────────────────────────────────────────────────────
router.get('/db', async (_req: Request, res: Response): Promise<void> => {
  const { checkDbConnection } = await import('../../config/database');
  const connected = await checkDbConnection();
  const state = getDbState();

  if (connected) {
    res.status(200).json({
      success: true,
      message: 'Database is connected',
      data: {
        database: 'postgresql',
        state,
        ready: true,
      },
      timestamp: new Date().toISOString(),
    });
  } else {
    // 503 — server is alive but the database is not yet ready
    res.status(503).json({
      success: false,
      message: 'Database is not connected',
      data: {
        database: 'postgresql',
        state,
        ready: false,
      },
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
