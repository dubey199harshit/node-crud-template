const { createCRUDServices } = require('../utils/crudGenerator');
const { ENTITY_CONFIGS } = require('../constants/crudConfig');

// Create CRUD services for all defined entities
const services = createCRUDServices(ENTITY_CONFIGS);

module.exports = services;