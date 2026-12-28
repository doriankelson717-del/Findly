// Category routes.
const express = require("express");
const db = require("../db");

const router = express.Router();

// GET /api/categories (public)
router.get("/", async (req, res) => {
  try {
    const categories = await db("categories")
      .select("category_id", "name")
      .orderBy("category_id", "asc");

    return res.json({ categories });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;
