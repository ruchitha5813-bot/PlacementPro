const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadsBaseDir = path.join(__dirname, '../uploads');
const resumeDir = path.join(uploadsBaseDir, 'resumes');
const photoDir = path.join(uploadsBaseDir, 'photos');
const offerDir = path.join(uploadsBaseDir, 'offers');

[uploadsBaseDir, resumeDir, photoDir, offerDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'profile_photo') {
      cb(null, photoDir);
    } else if (file.fieldname === 'offer_letter') {
      cb(null, offerDir);
    } else {
      cb(null, resumeDir);
    }
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const cleanBasename = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueSuffix = `${Date.now()}_${Math.round(Math.random() * 1E6)}`;
    cb(null, `${cleanBasename}_${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedDocMimes = ['application/pdf'];
  const allowedImageMimes = ['image/jpeg', 'image/png', 'image/webp'];

  if (file.fieldname === 'profile_photo') {
    if (allowedImageMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid image format. Allowed formats are JPEG, PNG, and WebP.'), false);
    }
  } else {
    if (allowedDocMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid document format. Only PDF files are permitted for resumes and offer letters.'), false);
    }
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.FILE_UPLOAD_MAX_SIZE || '5242880', 10) // 5MB limit
  },
  fileFilter
});

module.exports = {
  upload,
  uploadsBaseDir
};
