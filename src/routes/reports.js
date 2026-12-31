// Report routes: students flag suspicious or inappropriate listings.
const express = require("express");
const db = require("../db");
const authenticate = require("../middleware/auth");
const requireAdmin = require("../middleware/admin");

const router = express.Router();

// Shared query for reading reports with related item, reporter and reviewer details.
function reportsQuery() {
  return db("reports")
    .join("items", "reports.item_id", "items.item_id")
    .join("users as reporter", "reports.reporter_id", "reporter.user_id")
    .join("users as item_owner", "items.user_id", "item_owner.user_id")
    .leftJoin("users as reviewer", "reports.reviewed_by", "reviewer.user_id")
    .select(
      "reports.report_id",
      "reports.item_id",
      "reports.reporter_id",
      "reports.reason",
      "reports.status",
      "reports.reviewed_by",
      "reports.reviewed_at",
      "reports.created_at",
      "reports.updated_at",
      "items.title as item_title",
      "items.item_type",
      "items.status as item_status",
      "items.description as item_description",
      "items.location as item_location",
      "items.event_date as item_event_date",
      "items.image_url as item_image_url",
      "items.category_id",
      "items.user_id as item_owner_id",
      "reporter.name as reporter_name",
      "reporter.email as reporter_email",
      "item_owner.name as item_owner_name",
      "reviewer.name as reviewer_name"
    );
}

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

// GET /api/reports (admin only; optional ?status=pending|resolved|dismissed)
router.get("/", authenticate, requireAdmin, async (req, res) => {
  try {
    const query = reportsQuery();

    if (req.query.status !== undefined) {
      const validStatuses = ["pending", "resolved", "dismissed"];

      if (!validStatuses.includes(req.query.status)) {
        return res.status(400).json({ error: "Invalid status filter" });
      }

      query.where("reports.status", req.query.status);
    }

    const reports = await query.orderBy([
      { column: "reports.created_at", order: "desc" },
      { column: "reports.report_id", order: "desc" },
    ]);

    return res.json({ reports });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

// PATCH /api/reports/:id/status (admin only; resolve removes the item, dismiss leaves it unchanged)
router.patch("/:id/status", authenticate, requireAdmin, async (req, res) => {
  const reportId = Number(req.params.id);

  if (!Number.isInteger(reportId) || reportId <= 0) {
    return res.status(400).json({ error: "Invalid report_id" });
  }

  const { status } = req.body || {};

  if (status !== "resolved" && status !== "dismissed") {
    return res
      .status(400)
      .json({ error: "Status must be resolved or dismissed" });
  }

  const httpError = (statusCode, message) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
  };

  try {
    await db.transaction(async (trx) => {
      const reportRow = await trx("reports")
        .where({ report_id: reportId })
        .first();

      if (!reportRow) {
        throw httpError(404, "Report not found");
      }

      const item = await trx("items")
        .where({ item_id: reportRow.item_id })
        .forUpdate()
        .first();

      if (!item) {
        throw httpError(404, "Item not found");
      }

      const lockedReport = await trx("reports")
        .where({ report_id: reportId })
        .forUpdate()
        .first();

      if (!lockedReport || lockedReport.status !== "pending") {
        throw httpError(409, "Report already reviewed");
      }

      await trx("reports")
        .where({ report_id: reportId, status: "pending" })
        .update({
          status,
          reviewed_by: req.user.user_id,
          reviewed_at: trx.fn.now(),
          updated_at: trx.fn.now(),
        });

      if (status === "resolved") {
        await trx("items")
          .where({ item_id: item.item_id })
          .update({
            status: "removed",
            updated_at: trx.fn.now(),
          });

        await trx("reports")
          .where({ item_id: item.item_id, status: "pending" })
          .update({
            status: "dismissed",
            reviewed_by: req.user.user_id,
            reviewed_at: trx.fn.now(),
            updated_at: trx.fn.now(),
          });
      }
    });

    const report = await reportsQuery()
      .where("reports.report_id", reportId)
      .first();

    return res.json({ report });
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
