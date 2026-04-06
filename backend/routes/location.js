const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { getAdmin } = require('../config/firebase');

// POST /api/location/update
// Push live location to Firebase Realtime DB for guardian tracking
router.post('/update', protect, async (req, res, next) => {
  try {
    const { coordinates, accuracy, heading, speed } = req.body;
    if (!coordinates || coordinates.length !== 2) {
      return res.status(400).json({ error: 'Valid coordinates required' });
    }

    const locationData = {
      lat: coordinates[1],
      lng: coordinates[0],
      accuracy: accuracy || 0,
      heading: heading || 0,
      speed: speed || 0,
      timestamp: Date.now(),
      userId: req.user._id.toString(),
      userName: req.user.name,
    };

    try {
      const admin = getAdmin();
      await admin.database()
        .ref(`locations/${req.user._id}`)
        .set(locationData);
    } catch (firebaseError) {
      // Firebase not configured — emit via socket only
      const io = req.app.get('io');
      io.to(`user:${req.user._id}`).emit('location:live', locationData);
    }

    // Broadcast to all guardians watching this user
    const io = req.app.get('io');
    io.to(`watching:${req.user._id}`).emit('location:update', locationData);

    res.json({ updated: true });
  } catch (error) {
    next(error);
  }
});

// GET /api/location/:userId
// Guardian fetches current location of a user
router.get('/:userId', protect, async (req, res, next) => {
  try {
    try {
      const admin = getAdmin();
      const snapshot = await admin.database()
        .ref(`locations/${req.params.userId}`)
        .once('value');
      const location = snapshot.val();
      if (!location) return res.status(404).json({ error: 'No location data found' });
      res.json({ location });
    } catch (firebaseError) {
      res.status(503).json({ error: 'Location service unavailable', detail: firebaseError.message });
    }
  } catch (error) {
    next(error);
  }
});

// DELETE /api/location/clear
// Stop sharing location
router.delete('/clear', protect, async (req, res, next) => {
  try {
    const admin = getAdmin();
    await admin.database().ref(`locations/${req.user._id}`).remove();
    res.json({ cleared: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
