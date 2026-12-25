const express = require('express');
const { getDashboard, listActivity } = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

router.get('/', getDashboard);
router.get('/activity', listActivity);

module.exports = router;
