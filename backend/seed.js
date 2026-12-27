require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const M = require('./models');
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (await M.User.countDocuments()) { console.log('Database not empty; seed skipped'); return mongoose.disconnect(); }
  await Promise.all(Object.values(M).map((m) => m.init()));
  const password = await bcrypt.hash('Demo@12345', 10);
  const user = (name, email, role) => M.User.create({ name, email, role, password });
  await user('Demo Admin', 'admin@medicare.test', 'admin');
  const doctors = [], patients = [];
  for (const [i, s] of ['Cardiology', 'Dermatology', 'Pediatrics'].entries()) {
    const u = await user(`Dr. Demo ${i + 1}`, `doctor${i + 1}@medicare.test`, 'doctor');
    doctors.push(await M.Doctor.create({ userId: u._id, specialization: s, department: s, fee: 400 + i * 100 }));
  }
  for (let i = 1; i <= 5; i++) {
    const u = await user(`Patient ${i}`, `patient${i}@medicare.test`, 'patient');
    patients.push(await M.Patient.create({ userId: u._id, phone: `900000000${i}`, dob: '2000-01-01', gender: 'other' }));
  }
  for (const [i, status] of ['completed', 'approved', 'pending'].entries()) {
    const a = await M.Appointment.create({ patientId: patients[i]._id, doctorId: doctors[i]._id, appointmentDate: i ? '2027-01-04' : '2026-12-21', appointmentTime: '10:00', reason: 'General Consultation', status });
    if (!i) await M.Consultation.create({ appointmentId: a._id, patientId: a.patientId, doctorId: a.doctorId, notes: 'Demo notes', diagnosis: 'Demo diagnosis', prescription: 'Demo only' });
  }
  console.log('Seeded');
  await mongoose.disconnect();
})();
