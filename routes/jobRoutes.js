const express = require('express');
const {
    retrieveOpenJobs,
    retrieveAllJobs,
    retrieveJobById,
    getLastViewedJob,
    createJob,
    updateJob,
    deleteJob
} = require('../controllers/jobController');

const { verifyToken, verifyAdmin } = require('../middlewares/authMiddlewares');

const jobRouter = express.Router();

// Fixed paths first, so "/all" is not read as an id
jobRouter.get('/all', verifyAdmin, retrieveAllJobs);          // Admin: open and closed jobs
jobRouter.get('/last-viewed', verifyToken, getLastViewedJob); // Last job the user opened

jobRouter.get('/', retrieveOpenJobs);      // Public: open jobs
jobRouter.get('/:id', retrieveJobById);    // Public: one job

jobRouter.post('/', verifyAdmin, createJob);
jobRouter.put('/:id', verifyAdmin, updateJob);
jobRouter.delete('/:id', verifyAdmin, deleteJob);

module.exports = jobRouter;
