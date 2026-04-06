const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  phone: { type: String, required: true },
  password: { type: String, required: true, minlength: 6 },
  firebaseUid: { type: String, sparse: true },
  profilePhoto: { type: String, default: '' },
  guardians: [{
    name: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    relation: { type: String, enum: ['parent', 'sibling', 'friend', 'partner', 'other'], default: 'other' },
    notifyBySMS: { type: Boolean, default: true },
    notifyByCall: { type: Boolean, default: false },
  }],
  homeLocation: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
    address: { type: String, default: '' },
  },
  safeWord: { type: String, default: '' },
  isActive: { type: Boolean, default: true },
  lastSeen: { type: Date, default: Date.now },
  sosHistory: [{ type: mongoose.Schema.Types.ObjectId, ref: 'SOS' }],
  settings: {
    audioMonitoring: { type: Boolean, default: false },
    shakeToSOS: { type: Boolean, default: true },
    shareLocationWithGuardians: { type: Boolean, default: true },
    sosCountdown: { type: Number, default: 5 },
  },
}, { timestamps: true });

userSchema.index({ homeLocation: '2dsphere' });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
