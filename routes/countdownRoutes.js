const express = require('express');
const { getCountdown } = require('../controllers/countdownController');

const countdownRouter = express.Router();

// Public: time left until Avengers: Doomsday in Egypt
countdownRouter.get('/', getCountdown);

module.exports = countdownRouter;
