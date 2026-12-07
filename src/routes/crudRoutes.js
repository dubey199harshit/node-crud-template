const express = require('express');
const { createControllers } = require('../controllers/crudController');
const { ENTITY_CONFIGS, DEFAULT_OPERATIONS } = require('../constants/crudConfig');
const databaseManager = require('../config/database');

const router = express.Router();

// Create controllers for all entities
const controllers = createControllers(Object.keys(ENTITY_CONFIGS));
databaseManager.initializeTables();
// Generate routes for each entity
Object.keys(controllers).forEach(entityName => {
  const controller = controllers[entityName];
  const basePath = `/${entityName}`;

  // Per-entity "operations" whitelist (default: all operations allowed)
  const allowed = ENTITY_CONFIGS[entityName].operations || DEFAULT_OPERATIONS;
  const guard = (operation) => (req, res, next) => {
    if (allowed.includes(operation)) return next();
    res.status(405).json({
      success: false,
      message: `Operation '${operation}' is not allowed on ${entityName}`
    });
  };

  // CREATE - POST /entity
  router.post(basePath, guard('create'), controller.create.bind(controller));
  
  // READ ALL - GET /entity
  router.get(basePath, guard('read'), controller.readAll.bind(controller));
  
  // SEARCH - GET /entity/search
  router.get(`${basePath}/search`, guard('search'), controller.search.bind(controller));
  
  // READ ONE - GET /entity/:id
  router.get(`${basePath}/:id`, guard('read'), controller.read.bind(controller));
  
  // UPDATE - PUT /entity/:id
  router.put(`${basePath}/:id`, guard('update'), controller.update.bind(controller));
  
  // DELETE - DELETE /entity/:id
  router.delete(`${basePath}/:id`, guard('delete'), controller.delete.bind(controller));
});

module.exports = router;