const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/service.controller');
const asyncHandler = require('../middleware/asyncHandler');
const requireAdminKey = require('../middleware/requireAdminKey');
const { validateCreateService } = require('../middleware/validateRequest');

router.get('/', asyncHandler(serviceController.listServices));
router.post('/', requireAdminKey, validateCreateService, asyncHandler(serviceController.createService));
router.delete('/:id', requireAdminKey, asyncHandler(serviceController.deleteService));
router.get('/:id/logs', asyncHandler(serviceController.getServiceLogs));

module.exports = router;
