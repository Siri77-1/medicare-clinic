const jwt = require('jsonwebtoken');
const { User } = require('./models');
const fail = (status, message) => { throw Object.assign(new Error(message), { status }); };
const auth = (...roles) => async (req, res, next) => {
  let id;
  try { id = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), process.env.JWT_SECRET).id; }
  catch { fail(401, 'Please log in'); }
  const user = await User.findById(id);
  if (!user || !user.active) fail(401, 'Account unavailable');
  if (roles.length && !roles.includes(user.role)) fail(403, 'Access denied');
  req.user = user;
  next();
};
module.exports = { auth, fail };
