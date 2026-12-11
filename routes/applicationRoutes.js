const express = require('express');
const {
    applyForJob,
    getMyApplications,
    withdrawApplication,
    retrieveAllApplications,
    retrieveApplicationById,
    updateApplicationStatus,
    deleteApplication
} = require('../controllers/applicationController');

const { verifyToken, verifyUser, verifyAdmin } = require('../middlewares/authMiddlewares');

const applicationRouter = express.Router();

// Candidate
applicationRouter.post('/', verifyUser, applyForJob);
applicationRouter.get('/mine', verifyUser, getMyApplications);
applicationRouter.put('/:id/withdraw', verifyUser, withdrawApplication);

// Admin (HR)
applicationRouter.get('/', verifyAdmin, retrieveAllApplications);
applicationRouter.put('/:id/status', verifyAdmin, updateApplicationStatus);
applicationRouter.delete('/:id', verifyAdmin, deleteApplication);

// Admin or the owner
applicationRouter.get('/:id', verifyToken, retrieveApplicationById);

module.exports = applicationRouter;
