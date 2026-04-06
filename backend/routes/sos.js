const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const SOS = require('../models/SOS');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { sendSOSAlert, sendResolutionMessage } = require('../services/twilioService');
const { getRedis } = require('../config/redis');

// POST /api/sos/trigger
// Main SOS trigger endpoint
router.post('/trigger', protect, async (req, res, next) => {
  try {
    const { coordinates, address, triggerType = 'manual', audioClip } = req.body;

    if (!coordinates || coordinates.length !== 2) {
      return res.status(400).json({ error: 'Valid coordinates [lng, lat] required' });
    }

    const user = await User.findById(req.user._id);

    // Check for existing active SOS
    const existing = await SOS.findOne({ user: req.user._id, status: 'active' });
    if (existing) {
      return res.status(409).json({ error: 'You already have an active SOS', sosId: existing._id });
    }

    const shareLink = crypto.randomBytes(8).toString('hex');

    const sos = await SOS.create({
      user: req.user._id,
      triggerType,
      startLocation: { type: 'Point', coordinates, address },
      currentLocation: { type: 'Point', coordinates, timestamp: new Date() },
      locationHistory: [{ coordinates, timestamp: new Date() }],
      shareLink,
      audioClip: audioClip || '',
    });

    // Send SMS to all guardians
    const notificationResults = await sendSOSAlert(
      user.guardians,
      user.name,
      sos._id,
      address
    );

    sos.notifiedGuardians = notificationResults.map((r) => ({
      name: r.guardian,
      phone: r.phone,
      method: 'sms',
      delivered: r.delivered,
    }));
    await sos.save();

    // Cache active SOS in Redis
    const redis = getRedis();
    await redis.set(
      `sos:active:${req.user._id}`,
      JSON.stringify({ sosId: sos._id, coordinates }),
      { EX: 3600 }
    );

    // Broadcast to guardians via socket
    const io = req.app.get('io');
    io.to(`user:${req.user._id}`).emit('sos:triggered', {
      sosId: sos._id,
      status: 'active',
      triggerType,
      location: { coordinates, address },
    });

    // Notify guardian room
    user.guardians.forEach((g) => {
      io.to(`guardian:${g.phone}`).emit('sos:alert', {
        sosId: sos._id,
        userName: user.name,
        userPhone: user.phone,
        location: { coordinates, address },
        shareLink: `${process.env.CLIENT_URL}/track/${shareLink}`,
      });
    });

    res.status(201).json({
      message: 'SOS triggered successfully',
      sosId: sos._id,
      shareLink: `${process.env.CLIENT_URL || 'https://shieldher.app'}/track/${shareLink}`,
      notified: notificationResults.filter((r) => r.delivered).length,
      total: user.guardians.length,
    });
  } catch (error) {
    next(error);
  }
});

// PUT /api/sos/:id/location
// Real-time location update during active SOS
router.put('/:id/location', protect, async (req, res, next) => {
  try {
    const { coordinates, accuracy } = req.body;
    const sos = await SOS.findOne({ _id: req.params.id, user: req.user._id, status: 'active' });

    if (!sos) return res.status(404).json({ error: 'Active SOS not found' });

    sos.currentLocation = { type: 'Point', coordinates, timestamp: new Date() };
    sos.locationHistory.push({ coordinates, timestamp: new Date(), accuracy });

    // Keep last 200 location points
    if (sos.locationHistory.length > 200) {
      sos.locationHistory = sos.locationHistory.slice(-200);
    }
    await sos.save();

    // Update Redis cache
    const redis = getRedis();
    await redis.set(`sos:active:${req.user._id}`, JSON.stringify({ sosId: sos._id, coordinates }), { EX: 3600 });

    // Broadcast location update
    const io = req.app.get('io');
    io.to(`sos:${sos._id}`).emit('location:update', { coordinates, timestamp: new Date(), accuracy });

    res.json({ updated: true });
  } catch (error) {
    next(error);
  }
});

// PUT /api/sos/:id/resolve
// User or guardian marks SOS as resolved
router.put('/:id/resolve', protect, async (req, res, next) => {
  try {
    const { resolvedBy = 'user' } = req.body;
    const sos = await SOS.findOne({ _id: req.params.id, user: req.user._id });

    if (!sos) return res.status(404).json({ error: 'SOS not found' });
    if (sos.status !== 'active') return res.status(400).json({ error: 'SOS is not active' });

    sos.status = 'resolved';
    sos.resolvedAt = new Date();
    sos.resolvedBy = resolvedBy;
    await sos.save();

    // Clear Redis
    const redis = getRedis();
    await redis.del(`sos:active:${req.user._id}`);

    // Notify guardians of resolution
    const user = await User.findById(req.user._id);
    await Promise.allSettled(
      user.guardians.map((g) => sendResolutionMessage({ to: g.phone, userName: user.name }))
    );

    const io = req.app.get('io');
    io.to(`sos:${sos._id}`).emit('sos:resolved', { sosId: sos._id, resolvedBy, timestamp: new Date() });

    res.json({ message: 'SOS resolved', sos });
  } catch (error) {
    next(error);
  }
});

// GET /api/sos/active
router.get('/active', protect, async (req, res, next) => {
  try {
    const sos = await SOS.findOne({ user: req.user._id, status: 'active' });
    res.json({ active: !!sos, sos });
  } catch (error) {
    next(error);
  }
});

// GET /api/sos/history
router.get('/history', protect, async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;
    const history = await SOS.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));
    const total = await SOS.countDocuments({ user: req.user._id });
    res.json({ history, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (error) {
    next(error);
  }
});

// GET /api/sos/track/:shareLink — public tracking page endpoint
router.get('/track/:shareLink', async (req, res, next) => {
  try {
    const sos = await SOS.findOne({ shareLink: req.params.shareLink })
      .populate('user', 'name phone profilePhoto');
    if (!sos) return res.status(404).json({ error: 'Tracking link not found or expired' });
    res.json({
      userName: sos.user.name,
      status: sos.status,
      currentLocation: sos.currentLocation,
      startLocation: sos.startLocation,
      startedAt: sos.createdAt,
      resolvedAt: sos.resolvedAt,
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
