const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// GET /api/users/profile
router.get('/profile', protect, async (req, res) => {
  res.json({ user: req.user.toSafeObject() });
});

// PUT /api/users/profile
router.put('/profile', protect, async (req, res, next) => {
  try {
    const allowed = ['name', 'phone', 'profilePhoto', 'homeLocation', 'safeWord'];
    const updates = {};
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });
    res.json({ message: 'Profile updated', user: user.toSafeObject() });
  } catch (error) {
    next(error);
  }
});

// PUT /api/users/settings
router.put('/settings', protect, async (req, res, next) => {
  try {
    const { audioMonitoring, shakeToSOS, shareLocationWithGuardians, sosCountdown } = req.body;
    const user = await User.findById(req.user._id);

    if (audioMonitoring !== undefined) user.settings.audioMonitoring = audioMonitoring;
    if (shakeToSOS !== undefined) user.settings.shakeToSOS = shakeToSOS;
    if (shareLocationWithGuardians !== undefined) user.settings.shareLocationWithGuardians = shareLocationWithGuardians;
    if (sosCountdown !== undefined) user.settings.sosCountdown = Math.max(0, Math.min(30, sosCountdown));

    await user.save();
    res.json({ message: 'Settings updated', settings: user.settings });
  } catch (error) {
    next(error);
  }
});

// PUT /api/users/change-password
router.put('/change-password', protect, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Both passwords required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'New password must be 6+ characters' });
    }

    const user = await User.findById(req.user._id);
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) return res.status(401).json({ error: 'Current password incorrect' });

    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
