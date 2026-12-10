import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema({
  property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true, index: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  guestName: { type: String, trim: true, maxlength: 100 },
  guestEmail: { type: String, lowercase: true, trim: true },
  guestPhone: { type: String, trim: true, maxlength: 30 },
  date: { type: Date, required: true },
  time: { type: String, required: true },
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled'], default: 'pending', index: true }
}, { timestamps: true });

appointmentSchema.index({ property: 1, date: 1, time: 1 });
export default mongoose.model('Appointment', appointmentSchema);
