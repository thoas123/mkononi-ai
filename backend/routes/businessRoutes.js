
const express = require("express");

const router = express.Router();

const {
    registerBusiness,
    getBusiness,
    getMyBusinesses,
    editBusiness
} = require("../controllers/businessController");

const {
    protect
} = require("../middleware/authMiddleware");

// REGISTER BUSINESS
router.post("/", protect, registerBusiness);

// GET MY BUSINESSES
router.get("/my-businesses", protect, getMyBusinesses);

// GET BUSINESS BY ID
router.get("/:businessId", protect, getBusiness);

// UPDATE BUSINESS PROFILE
router.put("/:businessId", protect, editBusiness);

module.exports = router;