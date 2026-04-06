const express = require('express');
const router = express.Router();
const axios = require('axios');
const Incident = require('../models/Incident');
const { protect } = require('../middleware/auth');

// GET /api/route/safe?originLat=&originLng=&destLat=&destLng=
router.get('/safe', protect, async (req, res, next) => {
  try {
    const { originLat, originLng, destLat, destLng } = req.query;

    if (!originLat || !originLng || !destLat || !destLng) {
      return res.status(400).json({ error: 'Origin and destination coordinates required' });
    }

    const origin = `${originLat},${originLng}`;
    const destination = `${destLat},${destLng}`;

    // Fetch routes from Google Maps
    let routes = [];
    if (process.env.GOOGLE_MAPS_API_KEY) {
      const mapsResponse = await axios.get(
        `https://maps.googleapis.com/maps/api/directions/json`,
        {
          params: {
            origin,
            destination,
            alternatives: true,
            mode: 'walking',
            key: process.env.GOOGLE_MAPS_API_KEY,
          },
        }
      );
      routes = mapsResponse.data.routes || [];
    }

    // Score each route based on nearby incidents
    const scoredRoutes = await Promise.all(
      routes.map(async (route, index) => {
        // Sample points along the route
        const steps = route.legs[0]?.steps || [];
        const samplePoints = steps
          .filter((_, i) => i % 3 === 0)
          .map((s) => ({
            lat: s.start_location.lat,
            lng: s.start_location.lng,
          }));

        // Count incidents within 200m of route
        let incidentScore = 0;
        for (const point of samplePoints) {
          const count = await Incident.countDocuments({
            isActive: true,
            location: {
              $near: {
                $geometry: { type: 'Point', coordinates: [point.lng, point.lat] },
                $maxDistance: 200,
              },
            },
          });
          incidentScore += count;
        }

        return {
          index,
          summary: route.summary,
          distance: route.legs[0]?.distance?.text,
          duration: route.legs[0]?.duration?.text,
          incidentScore,
          safetyRating: Math.max(1, 5 - Math.floor(incidentScore / 2)),
          polyline: route.overview_polyline?.points,
          steps: route.legs[0]?.steps?.map((s) => ({
            instruction: s.html_instructions?.replace(/<[^>]*>/g, ''),
            distance: s.distance?.text,
            start: s.start_location,
            end: s.end_location,
          })),
        };
      })
    );

    // Sort by safety (fewest incidents first)
    scoredRoutes.sort((a, b) => a.incidentScore - b.incidentScore);

    // Fallback if no Google Maps
    if (scoredRoutes.length === 0) {
      return res.json({
        message: 'Route data unavailable — configure GOOGLE_MAPS_API_KEY',
        routes: [],
        safest: null,
      });
    }

    res.json({
      routes: scoredRoutes,
      safest: scoredRoutes[0],
      recommendation: scoredRoutes[0].safetyRating >= 4 ? 'safe' : scoredRoutes[0].safetyRating >= 2 ? 'caution' : 'avoid',
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/route/danger-zones?lat=&lng=&radius=
router.get('/danger-zones', protect, async (req, res, next) => {
  try {
    const { lat, lng, radius = 2000 } = req.query;

    const hotspots = await Incident.aggregate([
      {
        $match: {
          isActive: true,
          location: {
            $geoWithin: {
              $centerSphere: [[parseFloat(lng), parseFloat(lat)], parseFloat(radius) / 6371000],
            },
          },
        },
      },
      {
        $group: {
          _id: {
            lat: { $round: [{ $arrayElemAt: ['$location.coordinates', 1] }, 3] },
            lng: { $round: [{ $arrayElemAt: ['$location.coordinates', 0] }, 3] },
          },
          count: { $sum: 1 },
          avgSeverity: { $avg: '$severity' },
          types: { $addToSet: '$type' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 20 },
    ]);

    res.json({ hotspots });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
