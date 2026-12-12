const express = require('express');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const cors = require('cors');

const authRouter = require('./routes/authRoutes');
const profileRouter = require('./routes/profileRoutes');
const userRouter = require('./routes/userRoutes');
const jobRouter = require('./routes/jobRoutes');
const applicationRouter = require('./routes/applicationRoutes');
const adminRouter = require('./routes/adminRoutes');
const countdownRouter = require('./routes/countdownRoutes');

// Create an instance of the Express application
const app = express();

// Rate limiting middleware to prevent abuse
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 300, // Limit each IP to 300 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});

// Stricter limit for login and register (slows down password guessing)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 login / register requests per windowMs
  message: 'Too many login attempts, please try again later.'
});

// Use middleware to parse JSON data from request bodies
app.use(express.json());
app.use(cors({
  origin: 'http://localhost:5500',
  credentials: true
}));
app.use(cookieParser());
app.use(limiter); // Apply rate limiting to all requests
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/profile', profileRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/jobs', jobRouter);
app.use('/api/v1/applications', applicationRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/countdown', countdownRouter);

module.exports = {
  app,
};
