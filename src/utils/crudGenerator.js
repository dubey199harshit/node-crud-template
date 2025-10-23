const databaseManager = require('../config/database');
const _ = require('lodash');

class CRUDGenerator {
  constructor(entityConfig) {
    this.entityConfig = entityConfig;
    this.table = entityConfig.table;
    this.database = entityConfig.database;
    this.fields = Object.keys(entityConfig.fields);
    this.primaryKey = Object.keys(entityConfig.fields).find(field => 
      entityConfig.fields[field].primaryKey
    ) || 'id';
  }

  // Generate CREATE operation
  async create(data) {
    const fields = this.fields.filter(field => {
      const fieldConfig = this.entityConfig.fields[field];
      return !fieldConfig.primaryKey || fieldConfig.type !== 'SERIAL';
    });
    
    const fieldNames = fields.join(', ');
    const placeholders = fields.map((_, index) => `$${index + 1}`).join(', ');
    
    const values = fields.map(field => data[field]);
    const query = `INSERT INTO ${this.table} (${fieldNames}) VALUES (${placeholders}) RETURNING *`;
    
    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows[0];
  }

  // Generate READ operation (get by id)
  async read(id) {
    const query = `SELECT * FROM ${this.table} WHERE ${this.primaryKey} = $1`;
    const result = await databaseManager.executeQuery(this.database, query, [id]);
    return result.rows[0];
  }

  // Generate READ ALL operation
  async readAll(limit = 100, offset = 0) {
    const query = `SELECT * FROM ${this.table} LIMIT $1 OFFSET $2`;
    const result = await databaseManager.executeQuery(this.database, query, [limit, offset]);
    return result.rows;
  }

  // Generate UPDATE operation
  async update(id, data) {
    const updateFields = Object.keys(data)
      .filter(key => this.fields.includes(key) && key !== this.primaryKey);
    
    if (updateFields.length === 0) {
      throw new Error('No valid fields to update');
    }

    const setClause = updateFields.map((field, index) => `${field} = $${index + 2}`).join(', ');
    const values = updateFields.map(field => data[field]);
    values.unshift(id);

    const query = `UPDATE ${this.table} SET ${setClause} WHERE ${this.primaryKey} = $1 RETURNING *`;
    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows[0];
  }

  // Generate DELETE operation
  async delete(id) {
    const query = `DELETE FROM ${this.table} WHERE ${this.primaryKey} = $1 RETURNING *`;
    const result = await databaseManager.executeQuery(this.database, query, [id]);
    return result.rows[0];
  }

  // Generate SEARCH operation
  async search(filters = {}, limit = 100, offset = 0) {
    const validFilters = _.pick(filters, this.fields);
    const whereConditions = [];
    const values = [];
    
    Object.keys(validFilters).forEach((field, index) => {
      whereConditions.push(`${field} like '%'||$${index + 1}||'%'`);
      values.push(validFilters[field]);
    });

    let query = `SELECT * FROM ${this.table}`;
    if (whereConditions.length > 0) {
      query += ` WHERE ${whereConditions.join(' AND ')}`;
    }
    
    query += ` LIMIT $${values.length + 1} OFFSET $${values.length + 2}`;
    values.push(limit, offset);

    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows;
  }

  // Generate COUNT operation
  async count(filters = {}) {
    const validFilters = _.pick(filters, this.fields);
    const whereConditions = [];
    const values = [];
    
    Object.keys(validFilters).forEach((field, index) => {
      whereConditions.push(`${field} = $${index + 1}`);
      values.push(validFilters[field]);
    });

    let query = `SELECT COUNT(*) FROM ${this.table}`;
    if (whereConditions.length > 0) {
      query += ` WHERE ${whereConditions.join(' AND ')}`;
    }

    const result = await databaseManager.executeQuery(this.database, query, values);
    return parseInt(result.rows[0].count);
  }
}

// Factory function to create CRUD services for all entities
function createCRUDServices(entityConfigs) {
  const services = {};
  
  Object.keys(entityConfigs).forEach(entityName => {
    services[entityName] = new CRUDGenerator(entityConfigs[entityName]);
  });
  
  return services;
}

module.exports = { CRUDGenerator, createCRUDServices };