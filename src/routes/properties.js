import { Router } from 'express';
import multer from 'multer';
import ImageKit from 'imagekit';
import Property from '../models/Property.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 4 }, fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype)) });
function imageKit() { if (!process.env.IMAGEKIT_PUBLIC_KEY || !process.env.IMAGEKIT_PRIVATE_KEY || !process.env.IMAGEKIT_URL_ENDPOINT) return null; return new ImageKit({ publicKey: process.env.IMAGEKIT_PUBLIC_KEY, privateKey: process.env.IMAGEKIT_PRIVATE_KEY, urlEndpoint: process.env.IMAGEKIT_URL_ENDPOINT }); }
router.get('/', async (req, res, next) => {
  try {
    const { city, locality, type, purpose, minPrice, maxPrice, minArea, maxArea, bedrooms, q, page = 1, limit = 12 } = req.query;
    const filter = { status: 'active' };
    if (city) filter.city = new RegExp(String(city), 'i'); if (locality) filter.locality = new RegExp(String(locality), 'i');
    if (type) filter.type = type; if (purpose) filter.purpose = purpose;
    if (bedrooms) filter.bedrooms = { $gte: Number(bedrooms) };
    filter.price = {}; if (minPrice) filter.price.$gte = Number(minPrice); if (maxPrice) filter.price.$lte = Number(maxPrice); if (!Object.keys(filter.price).length) delete filter.price;
    filter.area = {}; if (minArea) filter.area.$gte = Number(minArea); if (maxArea) filter.area.$lte = Number(maxArea); if (!Object.keys(filter.area).length) delete filter.area;
    if (q) filter.$text = { $search: String(q) };
    const safeLimit = Math.min(48, Math.max(1, Number(limit) || 12)); const safePage = Math.max(1, Number(page) || 1);
    const [items, total] = await Promise.all([Property.find(filter).populate('owner', 'name').sort({ createdAt: -1 }).skip((safePage - 1) * safeLimit).limit(safeLimit), Property.countDocuments(filter)]);
    res.json({ items, page: safePage, pages: Math.ceil(total / safeLimit), total });
  } catch (err) { next(err); }
});
router.get('/mine', requireAuth, async (req, res, next) => { try { res.json({ items: await Property.find({ owner: req.user._id }).sort({ createdAt: -1 }) }); } catch (err) { next(err); } });
router.get('/:id', async (req, res, next) => { try { const p = await Property.findOne({ _id: req.params.id, status: 'active' }).populate('owner', 'name'); if (!p) return res.status(404).json({ message: 'Home not found.' }); res.json({ property: p }); } catch (err) { next(err); } });
router.post('/', requireAuth, upload.array('images', 4), async (req, res, next) => {
  try {
    const files = req.files || []; const kit = imageKit();
    if (files.length && !kit) return res.status(503).json({ message: 'Image uploads are not configured yet. Add ImageKit credentials to the API environment.' });
    const uploadedImages = await Promise.all(files.map(async file => { const result = await kit.upload({ file: file.buffer, fileName: `${Date.now()}-${file.originalname.replace(/[^\w.-]/g, '-')}`, folder: '/properties', useUniqueFileName: true }); return result.url; }));
    const remoteImages = Array.isArray(req.body.images) ? req.body.images.filter(url => typeof url === 'string' && /^https:\/\//i.test(url)) : [];
    const images = [...uploadedImages, ...remoteImages].slice(0, 4);
    const property = await Property.create({ ...req.body, bedrooms: Number(req.body.bedrooms), bathrooms: Number(req.body.bathrooms), area: Number(req.body.area), price: Number(req.body.price), images, amenities: req.body.amenities ? JSON.parse(req.body.amenities) : [], owner: req.user._id });
    res.status(201).json({ property });
  } catch (err) { next(err); }
});
router.patch('/:id', requireAuth, upload.array('images', 4), async (req, res, next) => {
  try {
    const allowed = ['title', 'description', 'city', 'locality', 'price', 'type', 'purpose', 'bedrooms', 'bathrooms', 'area', 'amenities', 'status'];
    const changes = Object.fromEntries(Object.entries(req.body).filter(([k]) => allowed.includes(k)));
    for (const key of ['price', 'bedrooms', 'bathrooms', 'area']) if (changes[key] !== undefined) changes[key] = Number(changes[key]);
    if (typeof changes.amenities === 'string') changes.amenities = JSON.parse(changes.amenities);
    const files = req.files || [];
    if (files.length) {
      const kit = imageKit();
      if (!kit) return res.status(503).json({ message: 'Image uploads are not configured yet. Add ImageKit credentials to the API environment.' });
      changes.images = await Promise.all(files.map(async file => {
        const result = await kit.upload({ file: file.buffer, fileName: `${Date.now()}-${file.originalname.replace(/[^\w.-]/g, '-')}`, folder: '/properties', useUniqueFileName: true });
        return result.url;
      }));
    }
    const property = await Property.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, changes, { new: true, runValidators: true });
    if (!property) return res.status(404).json({ message: 'Home not found or you do not own this listing.' });
    res.json({ property });
  } catch (err) { next(err); }
});
router.delete('/:id', requireAuth, async (req, res, next) => { try { const result = await Property.findOneAndUpdate({ _id: req.params.id, owner: req.user._id }, { status: 'archived' }, { new: true }); if (!result) return res.status(404).json({ message: 'Home not found or you do not own this listing.' }); res.json({ message: 'Listing archived.' }); } catch (err) { next(err); } });
export default router;
