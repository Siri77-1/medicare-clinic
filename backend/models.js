const { Schema, model } = require('mongoose');
const opt = { timestamps: true };
const ref = (r) => ({ type: Schema.Types.ObjectId, ref: r, required: true });
const text = { type: String, trim: true, maxlength: 1000 };
const req = { ...text, required: true };

const User = model('User', new Schema({
  name: req, email: { ...req, unique: true, lowercase: true, match: /^\S+@\S+\.\S+$/ },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['admin', 'doctor', 'patient'], default: 'patient' },
  active: { type: Boolean, default: true }
}, opt));

const Doctor = model('Doctor', new Schema({
  userId: { ...ref('User'), unique: true }, specialization: req, department: req,
  fee: { type: Number, required: true, min: 0 },
  days: { type: [Number], default: [1, 2, 3, 4, 5] }, // 0=Sunday
  start: { type: String, default: '09:00' }, end: { type: String, default: '17:00' },
  active: { type: Boolean, default: true }
}, opt));

const Patient = model('Patient', new Schema({
  userId: { ...ref('User'), unique: true }, phone: req,
  dob: { type: Date, required: true },
  gender: { type: String, enum: ['male', 'female', 'other'], required: true }
}, opt));

const appt = new Schema({
  patientId: ref('Patient'), doctorId: ref('Doctor'),
  appointmentDate: req, appointmentTime: req, reason: req,
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'cancelled', 'completed'], default: 'pending' },
  slotHeld: { type: Boolean, default: true }
}, opt);
// database-level duplicate booking protection
appt.index({ doctorId: 1, appointmentDate: 1, appointmentTime: 1 }, { unique: true, partialFilterExpression: { slotHeld: true } });
appt.index({ patientId: 1, createdAt: -1 });

const Consultation = model('Consultation', new Schema({
  appointmentId: { ...ref('Appointment'), unique: true }, patientId: ref('Patient'), doctorId: ref('Doctor'),
  notes: req, diagnosis: req, prescription: text
}, opt));

module.exports = { User, Doctor, Patient, Appointment: model('Appointment', appt), Consultation };
