const mongoose = require('mongoose');

const sosSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: {
    type: String,
    enum: ['active', 'resolved', 'false_alarm', 'expired'],
    default: 'active',
  },
  triggerType: {
    type: String,
    enum: ['manual', 'audio', 'shake', 'timer', 'safe_word', 'offline'],
    default: 'manual',
  },
  startLocation: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true },
    address: { type: String },
  },
  currentLocation: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number] },
    timestamp: { type: Date },
  },
  locationHistory: [{
    coordinates: [Number],
    timestamp: { type: Date, default: Date.now },
    accuracy: Number,
  }],
  notifiedGuardians: [{
    name: String,
    phone: String,
    notifiedAt: { type: Date, default: Date.now },
    method: { type: String, enum: ['sms', 'call', 'push'] },
    delivered: { type: Boolean, default: false },
  }],
  audioClip: { type: String, default: '' },
  notes: { type: String, default: '' },
  resolvedAt: { type: Date },
  resolvedBy: { type: String, enum: ['user', 'guardian', 'system', 'timeout'] },
  shareLink: { type: String, unique: true, sparse: true },
}, { timestamps: true });

sosSchema.index({ startLocation: '2dsphere' });
sosSchema.index({ user: 1, status: 1 });
sosSchema.index({ createdAt: -1 });

module.exports = mongoose.model('SOS', sosSchema);
