// Lost item routes.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");

const router = express.Router();

// Shared query for reading lost items with readable category/reporter names.
function lostItemsQuery() {
  return db("items")
    .join("categories", "items.category_id", "categories.category_id")
    .join("users", "items.user_id", "users.user_id")
    .where("items.item_type", "lost")
    .andWhere("items.status", "active")
    .select(
      "items.item_id",
      "items.user_id",
      "items.category_id",
      "items.item_type",
      "items.title",
      "items.description",
      "items.location",
      "items.event_date",
      "items.image_url",
      "items.status",
      "items.created_at",
      "items.updated_at",
      "categories.name as category_name",
      "users.name as reporter_name",
    );
}

// POST /api/lost-items (protected: valid JWT required)
router.post("/", authenticate, async (req, res) => {
  const { category_id, title, description, location, event_date, image_url } =
    req.body || {};

  if (!category_id || !title || !description || !location || !event_date) {
    return res.status(400).json({
      error:
        "category_id, title, description, location and event_date are required",
    });
  }

  const categoryId = Number(category_id);

  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    return res
      .status(400)
      .json({ error: "category_id must be a positive integer" });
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
    return res
      .status(400)
      .json({ error: "event_date must be in YYYY-MM-DD format" });
  }

  const today = new Date().toISOString().slice(0, 10);

  if (trimmedEventDate > today) {
    return res
      .status(400)
      .json({ error: "event_date cannot be in the future" });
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

// GET /api/lost-items (public)
router.get("/", async (req, res) => {
  try {
    const items = await lostItemsQuery().orderBy([
      { column: "items.created_at", order: "desc" },
      { column: "items.item_id", order: "desc" },
    ]);

    return res.json({ items });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /api/lost-items/:id (public)
router.get("/:id", async (req, res) => {
  const itemId = Number(req.params.id);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({ error: "Invalid item_id" });
  }

  try {
    const item = await lostItemsQuery().where("items.item_id", itemId).first();

    if (!item) {
      return res.status(404).json({ error: "Lost item not found" });
    }

    return res.json({ item });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
