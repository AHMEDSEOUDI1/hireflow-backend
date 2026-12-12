const express = require('express');
const { getDashboardStats } = require('../controllers/adminController');
const { verifyAdmin } = require('../middlewares/authMiddlewares');

const adminRouter = express.Router();

adminRouter.use(verifyAdmin);

adminRouter.get('/stats', getDashboardStats);   // Dashboard numbers

module.exports = adminRouter;
