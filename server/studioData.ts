import { randomUUID } from 'node:crypto';
import { readFileSync, existsSync, mkdirSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import type { Express } from 'express';
import { openStore } from '../src/studio/records/records.mjs';
import { serve } from '../src/studio/records/server.mjs';

type Config = { title: string; heading: string; label: string };
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'));
const valid = (id: unknown) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);

export function mountDataStudio(app: Express) {
  const port = Number(process.env.STUDIO_PORT || 3417);
  const origin = 'http://127.0.0.1:' + port;
  const apps = join(process.cwd(), '.debug', 'studio', String(port), 'apps');
  app.post('/api/staging/:id/data', (req, res) => {
    const directory = res.locals.directory;
    const pointer = join(directory, 'preview');
    const { operation, config, login, password } = req.body;
    const id = existsSync(pointer) ? read(pointer) : randomUUID();
    if (!valid(id)) throw Error('Invalid preview');
    const dir = join(apps, id);
    const file = join(dir, 'data.sqlite');
    const history = join(dir, 'history.json');
    let versions: Config[] = existsSync(history) ? read(history) : [];
    if (operation !== 'status' && req.body.version !== versions.length) {
      res.status(409).json({ error: 'The preview changed. Reconnect staging before continuing.' });
      return;
    }
    if (operation === 'create' || operation === 'update') {
      if ((operation === 'create') !== !versions.length) {
        res.status(409).json({ error: 'Refresh project status before applying.' });
        return;
      }
      if (
        ![config?.title, config?.heading, config?.label].every(
          (v) => typeof v === 'string' && v.trim() && v.length <= 120,
        )
      ) {
        res
          .status(400)
          .json({ error: 'Enter a title, heading and field label of up to 120 characters each.' });
        return;
      }
      if (!versions.length) {
        if (
          typeof login !== 'string' ||
          !/^[a-z][a-z0-9_-]{2,29}$/i.test(login) ||
          typeof password !== 'string' ||
          password.length < 12 ||
          password.length > 128
        ) {
          res.status(400).json({ error: 'Check your manager username and password.' });
          return;
        }
        mkdirSync(directory, { recursive: true });
        mkdirSync(dir, { recursive: true });
        openStore(file, { login, password }).db.close();
        writeFileSync(pointer, JSON.stringify(id), { flag: 'wx' });
      }
      versions = [...versions, { title: config.title, heading: config.heading, label: config.label }];
    } else if (operation === 'rollback' && versions.length > 1) versions = versions.slice(0, -1);
    else if (operation !== 'status') {
      res.status(409).json({ error: 'No previous revision.' });
      return;
    }
    if (operation !== 'status') {
      writeFileSync(history + '.tmp', JSON.stringify(versions));
      renameSync(history + '.tmp', history);
    }
    res.json({
      path: versions.length ? '/preview/' + id + '/' : '',
      config: versions.at(-1),
      version: versions.length,
    });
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
