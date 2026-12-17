import { join } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import type { Express } from 'express';
import { dataPreview } from './studioOperations';
import { serve } from '../src/studio/records/server.mjs';

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
export function mountDataStudio(app: Express) {
  const port = Number(process.env.STUDIO_PORT || 3417);
  const origin = 'http://127.0.0.1:' + port;
  const apps = join(process.cwd(), '.debug', 'studio', String(port), 'apps');
  app.post('/api/staging/:id/data', (req, res) => {
    const result = dataPreview(res.locals.directory, apps, req.body);
    res.status(result.status).json(result.data);
  });
  // Only the reviewed starter runs here. Editable project files are never imported.
  app.all(/^\/preview\/([a-f0-9-]{36})\//, async (req, res) => {
    const id = req.params[0];
    const dir = join(apps, id);
    if (!existsSync(join(dir, 'history.json'))) {
      res.sendStatus(404);
      return;
    }
    await serve(
      req,
      res,
      join(dir, 'data.sqlite'),
      '/preview/' + id + '/',
      read(join(dir, 'history.json')).at(-1),
      origin,
    );
  });
}
