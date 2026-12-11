const express = require('express');
const {
    getProfile,
    updateProfile,
    changePassword,
    deleteOwnAccount
} = require('../controllers/profileController');

const { verifyToken } = require('../middlewares/authMiddlewares');

const profileRouter = express.Router();

profileRouter.use(verifyToken);

profileRouter.get('/', getProfile);              // View own profile
profileRouter.put('/', updateProfile);           // Update own profile
profileRouter.put('/password', changePassword);  // Change own password
profileRouter.delete('/', deleteOwnAccount);     // Delete own account

module.exports = profileRouter;
