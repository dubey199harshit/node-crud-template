const express = require('express');
const { createControllers } = require('../controllers/crudController');
const { ENTITY_CONFIGS } = require('../constants/crudConfig');
const databaseManager = require('../config/database');

const router = express.Router();

// Create controllers for all entities
const controllers = createControllers(Object.keys(ENTITY_CONFIGS));
databaseManager.initializeTables();
// Generate routes for each entity
Object.keys(controllers).forEach(entityName => {
  const controller = controllers[entityName];
  const basePath = `/${entityName}`;

  // CREATE - POST /entity
  router.post(basePath, controller.create.bind(controller));
  
  // READ ALL - GET /entity
  router.get(basePath, controller.readAll.bind(controller));
  
  // SEARCH - GET /entity/search
  router.get(`${basePath}/search`, controller.search.bind(controller));
  
  // READ ONE - GET /entity/:id
  router.get(`${basePath}/:id`, controller.read.bind(controller));
  
  // UPDATE - PUT /entity/:id
  router.put(`${basePath}/:id`, controller.update.bind(controller));
  
  // DELETE - DELETE /entity/:id
  router.delete(`${basePath}/:id`, controller.delete.bind(controller));
});

module.exports = router;