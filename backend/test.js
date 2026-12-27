// Run: npm test  (needs MongoDB; uses and DROPS the database "medicare_test")
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { spawn, execSync } = require('child_process');
const mongoose = require('mongoose');
const env = { ...process.env, MONGO_URI: 'mongodb://127.0.0.1:27017/medicare_test', JWT_SECRET: 'test-secret', PORT: '5055' };
let server, admin, doctor, patient, other, slot, id;

async function call(method, path, token, body) {
  const res = await fetch(`http://localhost:5055/api${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  return { status: res.status, ...(await res.json()) };
}
const login = async (who) => (await call('POST', '/auth/login', null, { email: `${who}@medicare.test`, password: 'Demo@12345' })).data.token;

before(async () => {
  await mongoose.connect(env.MONGO_URI); await mongoose.connection.dropDatabase(); await mongoose.disconnect();
  execSync('node seed.js', { env });
  server = spawn('node', ['server.js'], { env });
  await new Promise((r) => server.stdout.once('data', r));
  [admin, doctor, patient, other] = await Promise.all(['admin', 'doctor1', 'patient1', 'patient2'].map(login));
  const doctors = (await call('GET', '/doctors', patient)).data;
  const mine = doctors.find((d) => d.userId.email === 'doctor1@medicare.test');
  slot = { doctorId: mine._id, appointmentDate: '2027-01-05', appointmentTime: '11:30', reason: 'Checkup' };
});
after(() => server.kill());

test('authentication', async () => {
  assert.equal((await call('GET', '/doctors')).status, 401);
  assert.equal((await call('POST', '/auth/login', null, { email: 'admin@medicare.test', password: 'wrong' })).status, 401);
  assert.ok(!JSON.stringify(await call('GET', '/patients', admin)).includes('password'));
});
test('role permissions', async () => {
  assert.equal((await call('GET', '/admin/stats', patient)).status, 403);
  assert.equal((await call('GET', '/patients', doctor)).status, 403);
  assert.equal((await call('POST', '/appointments', admin, slot)).status, 403);
});
test('booking, duplicate and concurrent booking', async () => {
  const results = await Promise.all([patient, other].map((t) => call('POST', '/appointments', t, slot)));
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const won = results.findIndex((r) => r.status === 201);
  if (won === 1) [patient, other] = [other, patient];
  id = results[won].data._id;
});
test('availability validation', async () => {
  for (const change of [{ appointmentDate: '2020-01-06' }, { appointmentDate: '2027-01-03' }, { appointmentTime: '20:00' }, { appointmentDate: '2027-02-30' }])
    assert.equal((await call('POST', '/appointments', patient, { ...slot, ...change })).status, 400, JSON.stringify(change));
});
test('cancellation frees the slot', async () => {
  assert.equal((await call('PATCH', `/appointments/${id}/status`, other, { status: 'cancelled' })).status, 409);
  assert.equal((await call('PATCH', `/appointments/${id}/status`, patient, { status: 'cancelled' })).status, 200);
  const again = await call('POST', '/appointments', patient, slot);
  assert.equal(again.status, 201); id = again.data._id;
});
test('consultation', async () => {
  const body = { appointmentId: id, notes: 'n', diagnosis: 'd', prescription: 'demo' };
  assert.equal((await call('POST', '/consultations', doctor, body)).status, 404);
  await call('PATCH', `/appointments/${id}/status`, doctor, { status: 'approved' });
  assert.equal((await call('POST', '/consultations', doctor, body)).status, 201);
  assert.ok(!(await call('GET', '/consultations', other)).data.some((c) => c.appointmentId === id));
});
test('admin statistics and deactivation', async () => {
  const { data } = await call('GET', '/admin/stats', admin);
  assert.equal(data.patients, 5); assert.equal(data.doctors, 3); assert.equal(data.completed, 2);
  await call('PUT', `/doctors/${slot.doctorId}`, admin, { active: false });
  assert.equal((await call('GET', '/appointments', doctor)).status, 401);
});
