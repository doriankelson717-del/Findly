// Claim routes.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");

const router = express.Router();

// POST /api/claims (protected: valid JWT required)
router.post("/", authenticate, async (req, res) => {
  const { item_id, message } = req.body || {};

  if (item_id === undefined || item_id === null || item_id === "") {
    return res.status(400).json({ error: "item_id is required" });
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
      return res.status(403).json({ error: "You cannot claim your own item" });
    }

    if (item.status !== "active") {
      return res.status(409).json({ error: "Only active items can be claimed" });
    }

    const existingClaim = await db("claims")
      .where({
        item_id: itemId,
        claimant_id: req.user.user_id,
        status: "pending",
      })
      .first();

    if (existingClaim) {
      return res
        .status(409)
        .json({ error: "You already have a pending claim for this item" });
    }

    const [claim] = await db("claims")
      .insert({
        item_id: itemId,
        claimant_id: req.user.user_id,
        message: message ? String(message).trim() || null : null,
      })
      .returning([
        "claim_id",
        "item_id",
        "claimant_id",
        "status",
        "message",
        "reviewed_at",
        "created_at",
        "updated_at",
      ]);

    return res.status(201).json({ claim });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
