// Report routes: students flag suspicious or inappropriate listings.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");

const router = express.Router();

// POST /api/reports (protected: valid JWT required)
router.post("/", authenticate, async (req, res) => {
  const { item_id, reason } = req.body || {};

  if (item_id === undefined || item_id === null || item_id === "") {
    return res.status(400).json({ error: "item_id is required" });
  }

  if (!reason || !String(reason).trim()) {
    return res.status(400).json({ error: "reason is required" });
  }

  const itemId = Number(item_id);

  if (!Number.isInteger(itemId) || itemId <= 0) {
    return res.status(400).json({ error: "Invalid item_id" });
  }

  try {
    const item = await db("items").where({ item_id: itemId }).first();

    if (!item) {
      return res.status(404).json({ error: "Item not found" });
    }

    if (item.user_id === req.user.user_id) {
      return res.status(403).json({ error: "You cannot report your own item" });
    }

    if (item.status !== "active") {
      return res.status(409).json({ error: "Only active items can be reported" });
    }

    const existingReport = await db("reports")
      .where({
        item_id: itemId,
        reporter_id: req.user.user_id,
        status: "pending",
      })
      .first();

    if (existingReport) {
      return res
        .status(409)
        .json({ error: "You already have a pending report for this item" });
    }

    const [report] = await db("reports")
      .insert({
        item_id: itemId,
        reporter_id: req.user.user_id,
        reason: String(reason).trim(),
      })
      .returning([
        "report_id",
        "item_id",
        "reporter_id",
        "reason",
        "status",
        "reviewed_by",
        "reviewed_at",
        "created_at",
        "updated_at",
      ]);

    return res.status(201).json({ report });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
