// Image upload middleware (Multer): validates and saves one uploaded image.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

const uploadsDir = path.join(__dirname, "../../uploads");
fs.mkdirSync(uploadsDir, { recursive: true });

const allowedTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (req, file, cb) => {
      const extension = allowedTypes[file.mimetype] || "";
      cb(null, `${Date.now()}-${crypto.randomUUID()}${extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (allowedTypes[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG, WebP and GIF images are allowed"));
    }
  },
});

// Accepts one file from the "image" form field; JSON requests pass through unchanged.
function uploadImage(req, res, next) {
  upload.single("image")(req, res, (err) => {
    if (err) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "Image must be 5MB or smaller" });
      }
      return res.status(400).json({ error: err.message });
    }
    return next();
  });
}

// Deletes a just-uploaded file (used when validation/authorization later fails).
async function removeUpload(req) {
  if (req.file && req.file.path) {
    try {
      await fs.promises.unlink(req.file.path);
    } catch (err) {
      // File may already be gone; cleanup is best-effort.
    }
  }
}

// Deletes a previously stored local image such as "/uploads/123.png".
async function removeStoredImage(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith("/uploads/")) {
    return;
  }
  try {
    await fs.promises.unlink(path.join(uploadsDir, path.basename(imageUrl)));
  } catch (err) {
    // File may already be gone; cleanup is best-effort.
  }
}

module.exports = { uploadImage, removeUpload, removeStoredImage, uploadsDir };
