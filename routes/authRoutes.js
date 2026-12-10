const express = require('express');
const {
    registerUser,
    loginUser,
    logoutUser,
    getCurrentUser
} = require('../controllers/authController');

const { verifyToken } = require('../middlewares/authMiddlewares');

const authRouter = express.Router();

// Register a new user
authRouter.post('/register', registerUser);

// Login a user
authRouter.post('/login', loginUser);

// Logout a user
authRouter.post('/logout', logoutUser);

// Who is logged in?
authRouter.get('/me', verifyToken, getCurrentUser);

module.exports = authRouter;
