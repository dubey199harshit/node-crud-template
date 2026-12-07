const services = require('../services');
const { ENTITY_CONFIGS } = require('../constants/crudConfig');

class CRUDController {
  constructor(entityName) {
    this.entityName = entityName;
    this.service = services[entityName];
    if (!this.service) {
      throw new Error(`Service for entity '${entityName}' not found`);
    }
  }

  // Row-level scope: when the entity has an ownerField, limit rows to the caller
  scope(req) {
    const ownerField = ENTITY_CONFIGS[this.entityName].ownerField;
    if (!ownerField || !req.user) return undefined;
    return { value: req.user.userId };
  }

  // Create operation
  async create(req, res) {
    try {
      const data = req.body;
      const result = await this.service.create(data, this.scope(req));
      res.status(201).json({
        success: true,
        data: result,
        message: `${this.entityName} created successfully`
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // Read operation (single item)
  async read(req, res) {
    try {
      const id = req.params.id;
      const result = await this.service.read(id, this.scope(req));
      if (!result) {
        return res.status(404).json({
          success: false,
          message: `${this.entityName} not found`
        });
      }
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // Read all operation
  async readAll(req, res) {
    try {
      const limit = parseInt(req.query.limit) || 100;
      const offset = parseInt(req.query.offset) || 0;
      const result = await this.service.readAll(limit, offset, this.scope(req));
      res.json({
        success: true,
        data: result,
        pagination: {
          limit,
          offset,
          total: await this.service.count({}, this.scope(req))
        }
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // Update operation
  async update(req, res) {
    try {
      const id = req.params.id;
      const data = req.body;
      const result = await this.service.update(id, data, this.scope(req));
      if (!result) {
        return res.status(404).json({
          success: false,
          message: `${this.entityName} not found`
        });
      }
      res.json({
        success: true,
        data: result,
        message: `${this.entityName} updated successfully`
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // Delete operation
  async delete(req, res) {
    try {
      const id = req.params.id;
      const result = await this.service.delete(id, this.scope(req));
      if (!result) {
        return res.status(404).json({
          success: false,
          message: `${this.entityName} not found`
        });
      }
      res.json({
        success: true,
        data: result,
        message: `${this.entityName} deleted successfully`
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }

  // Search operation
  async search(req, res) {
    try {
      const filters = req.query;
      const limit = parseInt(req.query.limit) || 100;
      const offset = parseInt(req.query.offset) || 0;
      
      // Remove pagination params from filters
      const searchFilters = { ...filters };
      delete searchFilters.limit;
      delete searchFilters.offset;

      const result = await this.service.search(searchFilters, limit, offset, this.scope(req));
      res.json({
        success: true,
        data: result,
        pagination: {
          limit,
          offset,
          total: await this.service.count(searchFilters, this.scope(req))
        }
      });
    } catch (error) {
      res.status(400).json({
        success: false,
        message: error.message
      });
    }
  }
}

// Factory function to create controllers for all entities
function createControllers(entityNames) {
  const controllers = {};
  
  entityNames.forEach(entityName => {
    controllers[entityName] = new CRUDController(entityName);
  });
  
  return controllers;
}

module.exports = { CRUDController, createControllers };