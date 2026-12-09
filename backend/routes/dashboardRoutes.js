
const express = require("express");

const router = express.Router();

const {
    getDashboardOverview
} = require("../controllers/dashboardController");

const {
    protect
} = require("../middleware/authMiddleware");


// GET BUSINESS DASHBOARD OVERVIEW
router.get(
    "/:businessId",
    protect,
    getDashboardOverview
);


module.exports = router;
