import { Router } from 'express';
import Appointment from '../models/Appointment.js';
import Property from '../models/Property.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';

const router = Router();
router.post('/guest', optionalAuth, async (req, res, next) => create(req, res, next, false));
router.post('/', requireAuth, async (req, res, next) => create(req, res, next, true));
async function create(req, res, next, signedIn) {
  try {
    const { propertyId, date, time } = req.body;
    if (!propertyId || !date || !time) return res.status(400).json({ message: 'Choose a home, date and time.' });
    if (!signedIn && (!req.body.guestName?.trim() || !/^\S+@\S+\.\S+$/.test(req.body.guestEmail || ''))) return res.status(400).json({ message: 'Guests need to provide a name and valid email.' });
    const property = await Property.findOne({ _id: propertyId, status: 'active' }); if (!property) return res.status(404).json({ message: 'Home not found.' });
    const when = new Date(date); if (Number.isNaN(when.getTime()) || when < new Date(new Date().setHours(0, 0, 0, 0))) return res.status(400).json({ message: 'Choose a future date.' });
    const appointment = await Appointment.create({ property: property._id, user: signedIn ? req.user._id : null, guestName: signedIn ? undefined : req.body.guestName, guestEmail: signedIn ? undefined : req.body.guestEmail, guestPhone: req.body.guestPhone, date: when, time });
    res.status(201).json({ appointment });
  } catch (err) { next(err); }
}
router.get('/mine', requireAuth, async (req, res, next) => { try { res.json({ items: await Appointment.find({ user: req.user._id }).populate('property').sort({ date: 1 }) }); } catch (err) { next(err); } });
router.patch('/:id/cancel', optionalAuth, async (req, res, next) => { try { const filter = { _id: req.params.id, status: { $in: ['pending', 'confirmed'] } }; if (req.user) filter.user = req.user._id; else if (req.body.guestEmail) filter.guestEmail = String(req.body.guestEmail).toLowerCase(); else return res.status(401).json({ message: 'Sign in or provide the booking email to cancel.' }); const appointment = await Appointment.findOneAndUpdate(filter, { status: 'cancelled' }, { new: true }); if (!appointment) return res.status(404).json({ message: 'Viewing not found or it has already been cancelled.' }); res.json({ appointment }); } catch (err) { next(err); } });
export default router;
