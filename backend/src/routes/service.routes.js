const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/service.controller');
const asyncHandler = require('../middleware/asyncHandler');
const { validateCreateService } = require('../middleware/validateRequest');

router.get('/', asyncHandler(serviceController.listServices));
router.post('/', validateCreateService, asyncHandler(serviceController.createService));
router.get('/:id/logs', asyncHandler(serviceController.getServiceLogs));

module.exports = router;
