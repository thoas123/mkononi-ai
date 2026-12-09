
const express = require("express");
const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
    getCustomers,
    getCustomer,
    addCustomer,
    editCustomer,
    changeCustomerStatus,
    removeCustomer
} = require("../controllers/customerController");

// All customer routes require authentication
router.use(protect);

// GET ALL CUSTOMERS
router.get("/:businessId", getCustomers);

// GET SINGLE CUSTOMER
router.get("/:businessId/:customerId", getCustomer);

// CREATE CUSTOMER
router.post("/:businessId", addCustomer);

// UPDATE CUSTOMER DETAILS
router.put("/:businessId/:customerId", editCustomer);

// UPDATE CUSTOMER STATUS
router.patch(
    "/:businessId/:customerId/status",
    changeCustomerStatus
);

// DELETE CUSTOMER
router.delete("/:businessId/:customerId", removeCustomer);

module.exports = router;
