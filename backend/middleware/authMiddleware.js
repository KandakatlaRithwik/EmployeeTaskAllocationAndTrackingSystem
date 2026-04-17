const jwt = require('jsonwebtoken');
const User = require('../models/User');

const protect = async (req, res, next) => {
  let token = req.headers.authorization;
  if (token && token.startsWith('Bearer')) {
    try {
      token = token.split(' ')[1];
      if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET not defined");
}

const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Fetch the full user from DB so req.user always has _id, name, role, employeeId, etc.
      const user = await User.findById(decoded.id).select('-password');
      if (!user) return res.status(401).json({ message: 'Not authorized, user not found' });

      req.user = user;   // mongoose doc: user._id, user.id, user.name, user.role, etc.
      next();
    } catch (error) {
      res.status(401).json({ message: 'Not authorized, token failed' });
    }
  } else {
    res.status(401).json({ message: 'Not authorized, no token' });
  }
};

module.exports = { protect };

