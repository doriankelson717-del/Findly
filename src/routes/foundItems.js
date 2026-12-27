// Found item routes.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");
const {
  uploadImage,
  removeUpload,
} = require("../middleware/upload");

const router = express.Router();

// Shared validation/normalization for found-item payloads.
function parseFoundItemPayload(body) {
  const { category_id, title, description, location, event_date, image_url } =
    body || {};

  if (!category_id || !title || !description || !location || !event_date) {
    return {
      error:
        "category_id, title, description, location and event_date are required",
    };
  }

  const categoryId = Number(category_id);

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return { error: "category_id must be a positive integer" };
  }

  const trimmedTitle = String(title).trim();
  const trimmedDescription = String(description).trim();
  const trimmedLocation = String(location).trim();
  const trimmedEventDate = String(event_date).trim();

  if (!trimmedTitle || !trimmedDescription || !trimmedLocation) {
    return { error: "title, description and location must not be empty" };
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedEventDate)) {
    return { error: "event_date must be in YYYY-MM-DD format" };
  }

  const today = new Date().toISOString().slice(0, 10);

  if (trimmedEventDate > today) {
    return { error: "event_date cannot be in the future" };
  }

  return {
    categoryId,
    title: trimmedTitle,
    description: trimmedDescription,
    location: trimmedLocation,
    eventDate: trimmedEventDate,
    imageUrl: image_url ? String(image_url).trim() || null : null,
  };
}

// POST /api/found-items (protected: valid JWT required)
router.post("/", authenticate, uploadImage, async (req, res) => {
  const parsed = parseFoundItemPayload(req.body);

  if (parsed.error) {
    await removeUpload(req);
    return res.status(400).json({ error: parsed.error });
  }

  try {
    const category = await db("categories")
      .where({ category_id: parsed.categoryId })
      .first();

    if (!category) {
      await removeUpload(req);
      return res.status(400).json({ error: "Invalid category_id" });
    }

    const [item] = await db("items")
      .insert({
        user_id: req.user.user_id,
        category_id: parsed.categoryId,
        item_type: "found",
        title: parsed.title,
        description: parsed.description,
        location: parsed.location,
        event_date: parsed.eventDate,
        image_url: req.file ? `/uploads/${req.file.filename}` : parsed.imageUrl,
      })
      .returning([
        "item_id",
        "user_id",
        "category_id",
        "item_type",
        "title",
        "description",
        "location",
        "event_date",
        "image_url",
        "status",
        "created_at",
        "updated_at",
      ]);

    return res.status(201).json({ item });
  } catch (err) {
    await removeUpload(req);
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
