import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import dotenv from 'dotenv';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);

function resolveUploadsDir(): string {
  const preferred = path.resolve(process.cwd(), 'uploads', 'apks');
  try {
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch {
    const fallback = path.resolve(os.tmpdir(), 'jaidi-labs-uploads', 'apks');
    fs.mkdirSync(fallback, { recursive: true });
    return fallback;
  }
}

const UPLOADS_DIR = resolveUploadsDir();

function sanitizeBaseName(name: string): string {
  const base = path.basename(name, path.extname(name));
  const cleaned = base.replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  return (cleaned || 'jaidi-app').slice(0, 64);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safeBase = sanitizeBaseName(file.originalname);
    const unique = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    cb(null, `${safeBase}-${unique}.apk`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 150 * 1024 * 1024, // 150 MB max APK size
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.apk') {
      cb(new Error('Only .apk Android package files are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function computeSha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

function isSafeFilename(name: string): boolean {
  return /^[a-zA-Z0-9_.-]+\.apk$/i.test(name) && !name.includes('..');
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'jaidi-labs-distribution' });
  });

  // Direct ZIP download of the clean project source (no node_modules / .env)
  app.get('/api/download-project', async (_req: Request, res: Response) => {
    const zipPath = path.resolve(process.cwd(), 'uploads', 'jaidilabs-website.zip');
    try {
      const stat = await fs.promises.stat(zipPath);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="jaidilabs-website.zip"');
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      fs.createReadStream(zipPath).pipe(res);
    } catch {
      res.status(404).json({ error: 'Project ZIP archive not found.' });
    }
  });

  // Upload APK file & automatically calculate real SHA-256 + byte size
  app.post('/api/apks/upload', upload.single('apk'), async (req: Request, res: Response) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'No APK file received.' });
        return;
      }
      const filePath = path.resolve(UPLOADS_DIR, req.file.filename);
      const sha256 = await computeSha256(filePath);
      const stats = await fs.promises.stat(filePath);

      res.status(201).json({
        storedName: req.file.filename,
        originalName: path.basename(req.file.originalname),
        sizeBytes: stats.size,
        sha256,
        downloadUrl: `/api/apks/${req.file.filename}`,
      });
    } catch (error) {
      console.error('APK upload failed:', error);
      res.status(500).json({ error: 'Failed to process APK upload.' });
    }
  });

  // List stored APK files (filename + size only)
  app.get('/api/apks', async (_req: Request, res: Response) => {
    try {
      const files = await fs.promises.readdir(UPLOADS_DIR);
      const results = await Promise.all(
        files
          .filter((name) => isSafeFilename(name))
          .map(async (name) => {
            const fullPath = path.resolve(UPLOADS_DIR, name);
            const stat = await fs.promises.stat(fullPath);
            return {
              storedName: name,
              sizeBytes: stat.size,
              downloadUrl: `/api/apks/${name}`,
              uploadedAt: stat.birthtime.toISOString(),
            };
          })
      );
      res.json({ files: results });
    } catch (error) {
      console.error('APK listing failed:', error);
      res.status(500).json({ error: 'Failed to list APKs.' });
    }
  });

  // Securely download an uploaded APK binary
  app.get('/api/apks/:filename', async (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!filename || !isSafeFilename(filename)) {
      res.status(400).json({ error: 'Invalid APK filename.' });
      return;
    }

    const filePath = path.resolve(UPLOADS_DIR, filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }

    try {
      const stat = await fs.promises.stat(filePath);
      if (!stat.isFile()) {
        res.status(404).json({ error: 'APK file not found.' });
        return;
      }

      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(stat.size));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');

      const stream = fs.createReadStream(filePath);
      stream.pipe(res);
    } catch {
      res.status(404).json({ error: 'APK file not found.' });
    }
  });

  // Delete an uploaded APK binary (admin cleanup)
  app.delete('/api/apks/:filename', async (req: Request, res: Response) => {
    const filename = req.params.filename;
    if (!filename || !isSafeFilename(filename)) {
      res.status(400).json({ error: 'Invalid APK filename.' });
      return;
    }
    const filePath = path.resolve(UPLOADS_DIR, filename);
    if (!filePath.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    try {
      await fs.promises.unlink(filePath);
      res.json({ deleted: true });
    } catch {
      res.status(404).json({ error: 'APK file not found.' });
    }
  });

  // Multer & JSON error handler
  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'APK exceeds maximum allowed size (150 MB).' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err && err.message) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JAIDI LABS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
