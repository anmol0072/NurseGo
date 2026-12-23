import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();
const UPLOAD_DIR = path.join(__dirname, '../../uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Configure multer storage
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname || '.bin'));
  },
});

const upload = multer({ storage, limits: { fileSize: 15 * 1024 * 1024 } });

// Upload endpoint (supports 'prescription' or 'file' multipart fields)
router.post('/', upload.any(), (req: Request, res: Response) => {
  try {
    const files = (req.files as Express.Multer.File[]) || [];
    const file = files[0] || req.file;
    if (!file) {
      res.status(400).json({ success: false, message: 'No file uploaded' });
      return;
    }

    const forwardedProto = req.headers['x-forwarded-proto'];
    const protocol = (typeof forwardedProto === 'string' ? forwardedProto.split(',')[0]?.trim() : req.protocol) || 'https';
    const host = req.get('host');
    const fileUrl = `${protocol}://${host}/uploads/${file.filename}`;

    res.json({ success: true, url: fileUrl });
  } catch (error) {
    console.error('File upload error:', error);
    res.status(500).json({ success: false, message: 'Error uploading file' });
  }
});

export default router;
