import type { Request, Response } from 'express';
import { createApp } from '../src/app';

// Reuse Express app across warm Vercel serverless invocations
const app = createApp();

export default function handler(req: Request, res: Response): void {
  app(req, res);
}
