// Lost item routes.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");

const router = express.Router();

// POST /api/lost-items (protected: valid JWT required)
router.post("/", authenticate, async (req, res) => {
  const { category_id, title, description, location, event_date, image_url } =
    req.body || {};

  if (!category_id || !title || !description || !location || !event_date) {
    return res.status(400).json({
      error: "category_id, title, description, location and event_date are required",
    });
  }

  const categoryId = Number(category_id);

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res.status(400).json({ error: "category_id must be a positive integer" });
  }

  const trimmedTitle = String(title).trim();
  const trimmedDescription = String(description).trim();
  const trimmedLocation = String(location).trim();
  const trimmedEventDate = String(event_date).trim();

  if (!trimmedTitle || !trimmedDescription || !trimmedLocation) {
    return res.status(400).json({
      error: "title, description and location must not be empty",
    });
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmedEventDate)) {
    return res.status(400).json({ error: "event_date must be in YYYY-MM-DD format" });
  }

  const today = new Date().toISOString().slice(0, 10);

  if (trimmedEventDate > today) {
    return res.status(400).json({ error: "event_date cannot be in the future" });
  }

  try {
    const category = await db("categories")
      .where({ category_id: categoryId })
      .first();

    if (!category) {
      return res.status(400).json({ error: "Invalid category_id" });
    }

    const [item] = await db("items")
      .insert({
        user_id: req.user.user_id,
        category_id: categoryId,
        item_type: "lost",
        title: trimmedTitle,
        description: trimmedDescription,
        location: trimmedLocation,
        event_date: trimmedEventDate,
        image_url: image_url ? String(image_url).trim() || null : null,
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
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
