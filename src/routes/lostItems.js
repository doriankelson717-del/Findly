// Lost item routes.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");
const {
  uploadImage,
  removeUpload,
  removeStoredImage,
} = require("../middleware/upload");

const router = express.Router();

// Shared query for reading lost items with readable category/reporter names.
function lostItemsQuery({ activeOnly = true } = {}) {
  const query = db("items")
    .join("categories", "items.category_id", "categories.category_id")
    .join("users", "items.user_id", "users.user_id")
    .where("items.item_type", "lost");

  if (activeOnly) {
    query.andWhere("items.status", "active");
  }

  return query.select(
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

// Shared validation/normalization for POST (create) and PUT (full update).
function parseLostItemPayload(body) {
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

// POST /api/lost-items (protected: valid JWT required)
router.post("/", authenticate, uploadImage, async (req, res) => {
  const parsed = parseLostItemPayload(req.body);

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
        item_type: "lost",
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

// PUT /api/lost-items/:id (protected: only the owner can update an active lost item)
router.put("/:id", authenticate, uploadImage, async (req, res) => {
  const itemId = Number(req.params.id);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    await removeUpload(req);
    return res.status(400).json({ error: "Invalid item_id" });
  }

  const parsed = parseLostItemPayload(req.body);

  if (parsed.error) {
    await removeUpload(req);
    return res.status(400).json({ error: parsed.error });
  }

  try {
    const existingItem = await db("items").where({ item_id: itemId }).first();

    if (!existingItem) {
      await removeUpload(req);
      return res.status(404).json({ error: "Lost item not found" });
    }

    if (existingItem.user_id !== req.user.user_id) {
      await removeUpload(req);
      return res
        .status(403)
        .json({ error: "You can only update your own lost item" });
    }

    if (existingItem.item_type !== "lost" || existingItem.status !== "active") {
      await removeUpload(req);
      return res
        .status(409)
        .json({ error: "Only active lost items can be updated" });
    }

    const category = await db("categories")
      .where({ category_id: parsed.categoryId })
      .first();

    if (!category) {
      await removeUpload(req);
      return res.status(400).json({ error: "Invalid category_id" });
    }

    const finalImageUrl = req.file
      ? `/uploads/${req.file.filename}`
      : parsed.imageUrl || existingItem.image_url;

    const [item] = await db("items")
      .where({
        item_id: itemId,
        user_id: req.user.user_id,
        item_type: "lost",
        status: "active",
      })
      .update({
        category_id: parsed.categoryId,
        title: parsed.title,
        description: parsed.description,
        location: parsed.location,
        event_date: parsed.eventDate,
        image_url: finalImageUrl,
        updated_at: db.fn.now(),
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

    if (!item) {
      await removeUpload(req);
      return res
        .status(409)
        .json({ error: "Only active lost items can be updated" });
    }

    if (req.file && existingItem.image_url !== finalImageUrl) {
      await removeStoredImage(existingItem.image_url);
    }

    return res.json({ item });
  } catch (err) {
    await removeUpload(req);
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// DELETE /api/lost-items/:id (protected: only the owner can delete an active lost item)
router.delete("/:id", authenticate, async (req, res) => {
  const itemId = Number(req.params.id);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({ error: "Invalid item_id" });
  }

  try {
    const existingItem = await db("items").where({ item_id: itemId }).first();

    if (!existingItem) {
      return res.status(404).json({ error: "Lost item not found" });
    }

    if (existingItem.user_id !== req.user.user_id) {
      return res
        .status(403)
        .json({ error: "You can only delete your own lost item" });
    }

    if (existingItem.item_type !== "lost" || existingItem.status !== "active") {
      return res
        .status(409)
        .json({ error: "Only active lost items can be deleted" });
    }

    const deletedCount = await db("items")
      .where({
        item_id: itemId,
        user_id: req.user.user_id,
        item_type: "lost",
        status: "active",
      })
      .del();

    if (!deletedCount) {
      return res
        .status(409)
        .json({ error: "Only active lost items can be deleted" });
    }

    return res.json({ message: "Lost item deleted successfully" });
  } catch (err) {
    // Postgres error 23503 = foreign_key_violation (related claims exist).
    if (err.code === "23503") {
      return res.status(409).json({
        error: "This item has related claims and cannot be deleted",
      });
    }
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /api/lost-items (public; optional ?category_id= and ?q= search)
router.get("/", async (req, res) => {
  try {
    const query = lostItemsQuery();

    if (req.query.category_id !== undefined) {
      const categoryId = Number(req.query.category_id);

      if (!Number.isInteger(categoryId) || categoryId <= 0) {
        return res.status(400).json({ error: "Invalid category_id" });
      }

      query.andWhere("items.category_id", categoryId);
    }

    const search = req.query.q ? String(req.query.q).trim() : "";

    if (search) {
      const escaped = search
        .replace(/\\/g, "\\\\")
        .replace(/%/g, "\\%")
        .replace(/_/g, "\\_")
        .toLowerCase();
      const pattern = `%${escaped}%`;

      query.andWhere(function () {
        this.whereRaw("LOWER(items.title) LIKE ?", [pattern])
          .orWhereRaw("LOWER(items.description) LIKE ?", [pattern])
          .orWhereRaw("LOWER(items.location) LIKE ?", [pattern]);
      });
    }

    const items = await query.orderBy([
      { column: "items.created_at", order: "desc" },
      { column: "items.item_id", order: "desc" },
    ]);

    return res.json({ items });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /api/lost-items/mine (protected: my lost items, all statuses)
router.get("/mine", authenticate, async (req, res) => {
  try {
    const items = await lostItemsQuery({ activeOnly: false })
      .where("items.user_id", req.user.user_id)
      .orderBy([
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
