import mongoose from 'mongoose';

const propertySchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, maxlength: 5000 },
  city: { type: String, required: true, trim: true, index: true },
  locality: { type: String, required: true, trim: true, index: true },
  price: { type: Number, required: true, min: 1, index: true },
  type: { type: String, enum: ['Apartment', 'Villa', 'Penthouse'], required: true },
  purpose: { type: String, enum: ['Buy', 'Rent'], default: 'Buy', index: true },
  bedrooms: { type: Number, required: true, min: 0 },
  bathrooms: { type: Number, required: true, min: 0 },
  area: { type: Number, required: true, min: 1, index: true },
  images: { type: [{ type: String }], validate: [v => v.length <= 4, 'A property can have up to four images'] },
  amenities: [{ type: String, trim: true }],
  verified: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'archived'], default: 'active', index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }
}, { timestamps: true });

propertySchema.index({ title: 'text', description: 'text', city: 'text', locality: 'text' });
export default mongoose.model('Property', propertySchema);
