require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { MONGO_URI, JWT_SECRET, CLIENT_URL, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) throw new Error('Set MONGO_URI and JWT_SECRET in .env');

const app = express();
app.use(cors({ origin: CLIENT_URL || 'http://localhost:5173' }), express.json({ limit: '20kb' }));
app.use('/api', require('./routes'));
app.use((req, res) => res.status(404).json({ success: false, message: 'Not found' }));
app.use((err, req, res, next) => {
  const status = err.code === 11000 ? 409 : ['ValidationError', 'CastError'].includes(err.name) ? 400 : err.status || 500;
  const message = err.code === 11000 ? 'That slot or email is already taken' : status === 500 ? 'Server error' : err.message;
  if (status === 500) console.error(err);
  res.status(status).json({ success: false, message });
});
mongoose.connect(MONGO_URI).then(() => app.listen(PORT, () => console.log(`API on ${PORT}`)));
