// Claim routes.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");

const router = express.Router();

// Shared query for reading claims with related item, claimant and item-owner details.
function claimsQuery() {
  return db("claims")
    .join("items", "claims.item_id", "items.item_id")
    .join("users as claimant", "claims.claimant_id", "claimant.user_id")
    .join("users as item_owner", "items.user_id", "item_owner.user_id")
    .select(
      "claims.claim_id",
      "claims.item_id",
      "claims.claimant_id",
      "claims.status",
      "claims.message",
      "claims.reviewed_at",
      "claims.created_at",
      "claims.updated_at",
      "items.title as item_title",
      "items.item_type",
      "items.status as item_status",
      "items.description as item_description",
      "items.location as item_location",
      "items.event_date as item_event_date",
      "items.image_url as item_image_url",
      "items.category_id",
      "items.user_id as item_owner_id",
      "claimant.name as claimant_name",
      "claimant.email as claimant_email",
      "item_owner.name as item_owner_name"
    );
}

// Only the reporter/item owner may see the claimant email, and only after approval.
// The claimant never receives the reporter's email through claim responses.
function claimForViewer(claim, userId) {
  const result = { ...claim };

  delete result.item_owner_email;

  if (claim.status !== "approved" || claim.item_owner_id !== userId) {
    delete result.claimant_email;
  }

  return result;
}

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

// GET /api/claims/mine (protected: claims I submitted)
router.get("/mine", authenticate, async (req, res) => {
  try {
    const claims = await claimsQuery()
      .where("claims.claimant_id", req.user.user_id)
      .orderBy([
        { column: "claims.created_at", order: "desc" },
        { column: "claims.claim_id", order: "desc" },
      ]);

    return res.json({
      claims: claims.map((claim) => claimForViewer(claim, req.user.user_id)),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /api/claims/received (protected: claims on items I own)
router.get("/received", authenticate, async (req, res) => {
  try {
    const claims = await claimsQuery()
      .where("items.user_id", req.user.user_id)
      .orderBy([
        { column: "claims.created_at", order: "desc" },
        { column: "claims.claim_id", order: "desc" },
      ]);

    return res.json({
      claims: claims.map((claim) => claimForViewer(claim, req.user.user_id)),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// GET /api/claims/:id (protected: claimant or item owner only)
router.get("/:id", authenticate, async (req, res) => {
  const claimId = Number(req.params.id);

  if (!Number.isInteger(claimId) || claimId <= 0) {
    return res.status(400).json({ error: "Invalid claim_id" });
  }

  try {
    const claim = await claimsQuery()
      .where("claims.claim_id", claimId)
      .first();

    if (!claim) {
      return res.status(404).json({ error: "Claim not found" });
    }

    if (
      claim.claimant_id !== req.user.user_id &&
      claim.item_owner_id !== req.user.user_id
    ) {
      return res.status(403).json({
        error: "You can only view your own claims or claims on your items",
      });
    }

    return res.json({ claim: claimForViewer(claim, req.user.user_id) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// PATCH /api/claims/:id/status (protected: only the item owner can approve/reject a pending claim)
router.patch("/:id/status", authenticate, async (req, res) => {
  const claimId = Number(req.params.id);

  if (!Number.isInteger(claimId) || claimId <= 0) {
    return res.status(400).json({ error: "Invalid claim_id" });
  }

  const { status } = req.body || {};

  if (status !== "approved" && status !== "rejected") {
    return res.status(400).json({ error: "Status must be approved or rejected" });
  }

  const httpError = (statusCode, message) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
  };

  try {
    await db.transaction(async (trx) => {
      const claimRow = await trx("claims").where({ claim_id: claimId }).first();

      if (!claimRow) {
        throw httpError(404, "Claim not found");
      }

      const item = await trx("items")
        .where({ item_id: claimRow.item_id })
        .forUpdate()
        .first();

      if (!item) {
        throw httpError(404, "Item not found");
      }

      if (item.user_id !== req.user.user_id) {
        throw httpError(403, "Only the item owner can review this claim");
      }

      const lockedClaim = await trx("claims")
        .where({ claim_id: claimId })
        .forUpdate()
        .first();

      if (!lockedClaim || lockedClaim.status !== "pending") {
        throw httpError(409, "Claim already reviewed");
      }

      if (item.status !== "active") {
        throw httpError(409, "Only claims on active items can be reviewed");
      }

      await trx("claims")
        .where({ claim_id: claimId, status: "pending" })
        .update({
          status,
          reviewed_at: trx.fn.now(),
          updated_at: trx.fn.now(),
        });

      if (status === "approved") {
        await trx("items")
          .where({ item_id: item.item_id, status: "active" })
          .update({
            status: "claimed",
            updated_at: trx.fn.now(),
          });

        await trx("claims")
          .where({ item_id: item.item_id, status: "pending" })
          .update({
            status: "rejected",
            reviewed_at: trx.fn.now(),
            updated_at: trx.fn.now(),
          });
      }
    });

    const claim = await claimsQuery().where("claims.claim_id", claimId).first();

    return res.json({ claim });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
