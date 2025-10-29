import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import nodemailer from "nodemailer";
import cloudinary from "cloudinary";
import multer from "multer";
import User from "../models/User.js";

const router = express.Router();
const upload = multer({ dest: "uploads/" });

// Cloudinary config
cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.STATIC_EMAIL,
    pass: process.env.EMAIL_APP_PASSWORD
  }
});

// Register
router.post("/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ username, email, password: hashed });
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ error: "User not found" });
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(400).json({ error: "Wrong password" });
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  res.json({ success: true, token, user });
});

// Upload profile or cover photo
router.post("/upload/:type", upload.single("image"), async (req, res) => {
  const { type } = req.params;
  const { userId } = req.body;
  try {
    const result = await cloudinary.v2.uploader.upload(req.file.path);
    const updateField = type === "cover" ? { coverPhoto: result.secure_url } : { profilePic: result.secure_url };
    await User.findByIdAndUpdate(userId, updateField);
    res.json({ success: true, image: result.secure_url });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Verification request
router.post("/verify-request", async (req, res) => {
  const { username, email } = req.body;
  try {
    await transporter.sendMail({
      from: process.env.STATIC_EMAIL,
      to: process.env.ADMIN_EMAIL,
      subject: "New Verification Request",
      text: `User ${username} (${email}) has requested verification.`
    });
    res.json({ success: true, message: "Verification request sent" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;