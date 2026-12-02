
const express = require("express");

const {
  getCurrentUser,
  registerUser,
  loginUser,
} = require("../controllers/authController");

const router = express.Router();

router.get("/me", require("../middleware/authMiddleware"), getCurrentUser);
router.post("/register", registerUser);
router.post("/login", loginUser);

module.exports = router;