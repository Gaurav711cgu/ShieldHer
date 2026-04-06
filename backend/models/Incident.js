const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  type: {
    type: String,
    enum: ['harassment', 'theft', 'assault', 'stalking', 'unsafe_area', 'poor_lighting', 'other'],
    required: true,
  },
  severity: { type: Number, min: 1, max: 5, default: 3 },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
    address: { type: String },
    area: { type: String },
    city: { type: String, default: 'Delhi' },
  },
  description: { type: String, maxlength: 500 },
  timeOfIncident: { type: Date, default: Date.now },
  timeOfDay: {
    type: String,
    enum: ['morning', 'afternoon', 'evening', 'night', 'late_night'],
    default: 'evening',
  },
  anonymous: { type: Boolean, default: true },
  verified: { type: Boolean, default: false },
  upvotes: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

incidentSchema.index({ location: '2dsphere' });
incidentSchema.index({ type: 1, severity: -1 });
incidentSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Incident', incidentSchema);
