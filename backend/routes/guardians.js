const express = require('express');
const router = express.Router();
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// GET /api/guardians
router.get('/', protect, async (req, res) => {
  const user = await User.findById(req.user._id);
  res.json({ guardians: user.guardians });
});

// POST /api/guardians
router.post('/', protect, async (req, res, next) => {
  try {
    const { name, phone, email, relation } = req.body;
    if (!name || !phone) return res.status(400).json({ error: 'Name and phone required' });

    const user = await User.findById(req.user._id);
    if (user.guardians.length >= 5) {
      return res.status(400).json({ error: 'Maximum 5 guardians allowed' });
    }

    user.guardians.push({ name, phone, email, relation });
    await user.save();

    res.status(201).json({ message: 'Guardian added', guardians: user.guardians });
  } catch (error) {
    next(error);
  }
});

// PUT /api/guardians/:guardianId
router.put('/:guardianId', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const guardian = user.guardians.id(req.params.guardianId);
    if (!guardian) return res.status(404).json({ error: 'Guardian not found' });

    Object.assign(guardian, req.body);
    await user.save();
    res.json({ message: 'Guardian updated', guardians: user.guardians });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/guardians/:guardianId
router.delete('/:guardianId', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    user.guardians = user.guardians.filter((g) => g._id.toString() !== req.params.guardianId);
    await user.save();
    res.json({ message: 'Guardian removed', guardians: user.guardians });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
