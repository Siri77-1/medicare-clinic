const router = require('express').Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const limit = require('express-rate-limit');
const { User, Doctor, Patient, Appointment, Consultation } = require('./models');
const { auth, fail } = require('./auth');

const ok = (res, data, status = 200) => res.status(status).json({ success: true, data });
const str = (v, name) => (typeof v === 'string' && v.trim()) ? v.trim() : fail(400, `${name} is required`);
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
const DOC = ['specialization', 'department', 'fee', 'days', 'start', 'end', 'active'];
const PAT = ['phone', 'dob', 'gender'];
const NAME = { path: 'userId', select: 'name email' };
const POP = [{ path: 'doctorId', populate: NAME }, { path: 'patientId', populate: NAME }];
const profile = (user) => (user.role === 'doctor' ? Doctor : Patient).findOne({ userId: user._id });

async function createAccount(body, role, Model, keys) {
  const password = str(body.password, 'password');
  if (password.length < 8) fail(400, 'Password needs at least 8 characters');
  const user = new User({ name: str(body.name, 'name'), email: str(body.email, 'email'), role, password: await bcrypt.hash(password, 10) });
  const record = new Model({ ...pick(body, keys), userId: user._id });
  await user.validate(); await record.validate();
  await user.save(); await record.save();
  return record.populate(NAME);
}

const authLimit = limit({ windowMs: 15 * 60 * 1000, limit: 30 });
router.post('/auth/register', authLimit, async (req, res) => ok(res, await createAccount(req.body, 'patient', Patient, PAT), 201));
router.post('/auth/login', authLimit, async (req, res) => {
  const user = await User.findOne({ email: str(req.body.email, 'email').toLowerCase() }).select('+password');
  if (!user || !user.active || !(await bcrypt.compare(str(req.body.password, 'password'), user.password))) fail(401, 'Invalid email or password');
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '8h' });
  ok(res, { token, user: { id: user._id, name: user.name, role: user.role } });
});

router.get('/doctors', auth(), async (req, res) =>
  ok(res, await Doctor.find(req.user.role === 'admin' ? {} : { active: true }).populate(NAME)));
router.post('/doctors', auth('admin'), async (req, res) => ok(res, await createAccount(req.body, 'doctor', Doctor, DOC), 201));
router.put('/doctors/:id', auth('admin'), async (req, res) => {
  const doc = await Doctor.findByIdAndUpdate(req.params.id, pick(req.body, DOC), { new: true, runValidators: true });
  if (!doc) fail(404, 'Doctor not found');
  const change = { active: doc.active };
  if (req.body.name) change.name = str(req.body.name, 'name');
  await User.findByIdAndUpdate(doc.userId, change);
  ok(res, await doc.populate(NAME));
});

router.get('/patients', auth('admin'), async (req, res) => ok(res, await Patient.find().populate(NAME)));
router.get('/patients/me', auth('patient'), async (req, res) => ok(res, await (await profile(req.user)).populate(NAME)));
router.put('/patients/me', auth('patient'), async (req, res) => {
  if (req.body.name) await User.findByIdAndUpdate(req.user._id, { name: str(req.body.name, 'name') });
  ok(res, await Patient.findOneAndUpdate({ userId: req.user._id }, pick(req.body, PAT), { new: true, runValidators: true }).populate(NAME));
});

const scope = async (user) => user.role === 'admin' ? {} : { [`${user.role}Id`]: (await profile(user))._id };

router.get('/appointments', auth(), async (req, res) => {
  const filter = await scope(req.user);
  if (typeof req.query.status === 'string') filter.status = req.query.status;
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const [items, total] = await Promise.all([
    Appointment.find(filter).sort('-createdAt').skip((page - 1) * 20).limit(20).populate(POP),
    Appointment.countDocuments(filter)
  ]);
  ok(res, { items, total, page });
});
router.post('/appointments', auth('patient'), async (req, res) => {
  const date = str(req.body.appointmentDate, 'appointmentDate');
  const time = str(req.body.appointmentTime, 'appointmentTime');
  const doc = await Doctor.findOne({ _id: str(req.body.doctorId, 'doctorId'), active: true });
  if (!doc) fail(404, 'Doctor not available');
  const when = new Date(`${date}T${time}:00+05:30`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):(00|30)$/.test(time) || isNaN(when)) fail(400, 'Use YYYY-MM-DD and a 30-minute slot (HH:MM)');
  if (new Date(date).toISOString().slice(0, 10) !== date) fail(400, 'Invalid date');
  if (when <= new Date()) fail(400, 'Choose a future slot');
  if (!doc.days.includes(new Date(date).getUTCDay()) || time < doc.start || time >= doc.end) fail(400, 'Doctor is unavailable at that time');
  const patient = await profile(req.user);
  ok(res, await Appointment.create({ patientId: patient._id, doctorId: doc._id, appointmentDate: date, appointmentTime: time, reason: str(req.body.reason, 'reason') }), 201);
});

const NEXT = { approved: ['pending'], rejected: ['pending'], cancelled: ['pending', 'approved'], completed: ['approved'] };
const MAY = { admin: ['approved', 'rejected', 'cancelled'], doctor: ['approved', 'rejected', 'completed'], patient: ['cancelled'] };
router.patch('/appointments/:id/status', auth(), async (req, res) => {
  const status = str(req.body.status, 'status');
  if (!MAY[req.user.role].includes(status)) fail(403, 'You cannot set that status');
  const item = await Appointment.findOneAndUpdate(
    { ...(await scope(req.user)), _id: req.params.id, status: { $in: NEXT[status] } },
    { status, slotHeld: !['rejected', 'cancelled'].includes(status) }, { new: true });
  if (!item) fail(409, 'Appointment not found or cannot be changed');
  ok(res, item);
});

router.get('/consultations', auth('doctor', 'patient'), async (req, res) =>
  ok(res, await Consultation.find(await scope(req.user)).sort('-createdAt').populate(POP)));
router.post('/consultations', auth('doctor'), async (req, res) => {
  const me = await profile(req.user);
  const a = await Appointment.findOne({ _id: str(req.body.appointmentId, 'appointmentId'), doctorId: me._id, status: 'approved' });
  if (!a) fail(404, 'No approved appointment found');
  const record = await Consultation.create({ ...pick(req.body, ['notes', 'diagnosis', 'prescription']), appointmentId: a._id, patientId: a.patientId, doctorId: me._id });
  a.status = 'completed'; await a.save();
  ok(res, record, 201);
});

router.get('/admin/stats', auth('admin'), async (req, res) => {
  const [patients, doctors, appointments, pending, completed, recent] = await Promise.all([
    Patient.countDocuments(), Doctor.countDocuments(), Appointment.countDocuments(),
    Appointment.countDocuments({ status: 'pending' }), Appointment.countDocuments({ status: 'completed' }),
    Appointment.find().sort('-updatedAt').limit(5).populate(POP)
  ]);
  ok(res, { patients, doctors, appointments, pending, completed, recent });
});
module.exports = router;
