const express = require('express');
const router = express.Router();
const Incident = require('../models/Incident');
const { protect } = require('../middleware/auth');

// GET /api/incidents/heatmap?lat=&lng=&radius=
router.get('/heatmap', async (req, res, next) => {
  try {
    const { lat = 28.6139, lng = 77.2090, radius = 5000, limit = 500 } = req.query;

    const incidents = await Incident.find({
      isActive: true,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: parseFloat(radius),
        },
      },
    })
      .select('type severity location timeOfDay createdAt')
      .limit(Number(limit))
      .lean();

    // Format for Leaflet heatmap
    const heatmapData = incidents.map((inc) => ({
      lat: inc.location.coordinates[1],
      lng: inc.location.coordinates[0],
      intensity: inc.severity,
      type: inc.type,
      time: inc.timeOfDay,
    }));

    res.json({ count: heatmapData.length, data: heatmapData });
  } catch (error) {
    next(error);
  }
});

// POST /api/incidents/report
router.post('/report', protect, async (req, res, next) => {
  try {
    const { type, severity, coordinates, address, description, timeOfDay, anonymous = true } = req.body;

    if (!type || !coordinates) {
      return res.status(400).json({ error: 'Type and coordinates required' });
    }

    const incident = await Incident.create({
      reportedBy: anonymous ? undefined : req.user._id,
      type,
      severity: severity || 3,
      location: { type: 'Point', coordinates, address },
      description,
      timeOfDay,
      anonymous,
      timeOfIncident: new Date(),
    });

    // Broadcast to all users in area via socket
    const io = req.app.get('io');
    io.emit('incident:new', {
      lat: coordinates[1],
      lng: coordinates[0],
      type,
      severity,
      timeOfDay,
    });

    res.status(201).json({ message: 'Incident reported. Thank you for keeping the community safe.', incident });
  } catch (error) {
    next(error);
  }
});

// GET /api/incidents/nearby?lat=&lng=&radius=
router.get('/nearby', async (req, res, next) => {
  try {
    const { lat, lng, radius = 1000 } = req.query;
    if (!lat || !lng) return res.status(400).json({ error: 'lat and lng required' });

    const incidents = await Incident.find({
      isActive: true,
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          $maxDistance: parseFloat(radius),
        },
      },
    })
      .select('type severity location timeOfDay description createdAt')
      .limit(50)
      .lean();

    res.json({ incidents });
  } catch (error) {
    next(error);
  }
});

// GET /api/incidents/stats
router.get('/stats', async (req, res, next) => {
  try {
    const total = await Incident.countDocuments({ isActive: true });
    const byType = await Incident.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$type', count: { $sum: 1 }, avgSeverity: { $avg: '$severity' } } },
      { $sort: { count: -1 } },
    ]);
    const byTimeOfDay = await Incident.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$timeOfDay', count: { $sum: 1 } } },
    ]);
    res.json({ total, byType, byTimeOfDay });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
