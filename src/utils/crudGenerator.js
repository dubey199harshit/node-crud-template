const databaseManager = require('../config/database');
const _ = require('lodash');
const bcrypt = require('bcrypt');

class CRUDGenerator {
  constructor(entityConfig) {
    this.entityConfig = entityConfig;
    this.table = entityConfig.table;
    this.database = entityConfig.database;
    this.fields = Object.keys(entityConfig.fields);
    this.primaryKey = this.fields.find(field =>
      entityConfig.fields[field].primaryKey
    ) || 'id';

    // Fields flagged "hidden" are never returned; "hash" fields are bcrypt-hashed on write
    this.hiddenFields = this.fields.filter(f => entityConfig.fields[f].hidden);
    this.hashFields = this.fields.filter(f => entityConfig.fields[f].hash);
    this.columns = this.fields.filter(f => !this.hiddenFields.includes(f)).join(', ');

    // Optional row-level ownership: rows are limited to scope.value on this column
    this.ownerField = entityConfig.ownerField || null;
  }

  // Hash configured fields in a payload (returns a copy)
  async _prepare(data) {
    const payload = { ...data };
    for (const field of this.hashFields) {
      if (payload[field] === undefined || payload[field] === null) continue;
      if (typeof payload[field] !== 'string' || payload[field] === '') {
        throw new Error(`Field '${field}' must be a non-empty string`);
      }
      payload[field] = await bcrypt.hash(payload[field], 10);
    }
    return payload;
  }

  // Append the ownership condition (if any) to conditions/values
  _applyScope(scope, conditions, values) {
    if (this.ownerField && scope) {
      values.push(scope.value);
      conditions.push(`${this.ownerField} = $${values.length}`);
    }
  }

  // Generate CREATE operation
  async create(data, scope) {
    const payload = await this._prepare(data);
    if (this.ownerField && scope) {
      payload[this.ownerField] = scope.value; // owner is always the caller
    }

    // Only send provided fields so database DEFAULTs apply to the rest
    const fields = this.fields.filter(field => {
      const fieldConfig = this.entityConfig.fields[field];
      const isAutoPk = fieldConfig.primaryKey && fieldConfig.type === 'SERIAL';
      return !isAutoPk && payload[field] !== undefined;
    });

    let query;
    const values = fields.map(field => payload[field]);
    if (fields.length === 0) {
      query = `INSERT INTO ${this.table} DEFAULT VALUES RETURNING ${this.columns}`;
    } else {
      const placeholders = fields.map((_, index) => `$${index + 1}`).join(', ');
      query = `INSERT INTO ${this.table} (${fields.join(', ')}) VALUES (${placeholders}) RETURNING ${this.columns}`;
    }

    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows[0];
  }

  // Generate READ operation (get by id)
  async read(id, scope) {
    const values = [id];
    const conditions = [`${this.primaryKey} = $1`];
    this._applyScope(scope, conditions, values);
    const query = `SELECT ${this.columns} FROM ${this.table} WHERE ${conditions.join(' AND ')}`;
    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows[0];
  }

  // Generate READ ALL operation
  async readAll(limit = 100, offset = 0, scope) {
    const values = [];
    const conditions = [];
    this._applyScope(scope, conditions, values);
    let query = `SELECT ${this.columns} FROM ${this.table}`;
    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }
    query += ` LIMIT $${values.length + 1} OFFSET $${values.length + 2}`;
    values.push(limit, offset);
    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows;
  }

  // Generate UPDATE operation
  async update(id, data, scope) {
    const payload = await this._prepare(data);
    const updateFields = Object.keys(payload).filter(key =>
      this.fields.includes(key) &&
      key !== this.primaryKey &&
      key !== this.ownerField // ownership can't be reassigned
    );

    if (updateFields.length === 0) {
      throw new Error('No valid fields to update');
    }

    const setClause = updateFields.map((field, index) => `${field} = $${index + 2}`).join(', ');
    const values = [id, ...updateFields.map(field => payload[field])];
    const conditions = [`${this.primaryKey} = $1`];
    this._applyScope(scope, conditions, values);

    const query = `UPDATE ${this.table} SET ${setClause} WHERE ${conditions.join(' AND ')} RETURNING ${this.columns}`;
    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows[0];
  }

  // Generate DELETE operation
  async delete(id, scope) {
    const values = [id];
    const conditions = [`${this.primaryKey} = $1`];
    this._applyScope(scope, conditions, values);
    const query = `DELETE FROM ${this.table} WHERE ${conditions.join(' AND ')} RETURNING ${this.columns}`;
    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows[0];
  }

  // Filters can only target visible, non-owner columns
  _filterable(filters) {
    return _.pick(filters, this.fields.filter(f =>
      !this.hiddenFields.includes(f) && f !== this.ownerField
    ));
  }

  // Generate SEARCH operation
  async search(filters = {}, limit = 100, offset = 0, scope) {
    const validFilters = this._filterable(filters);
    const whereConditions = [];
    const values = [];

    Object.keys(validFilters).forEach(field => {
      values.push(validFilters[field]);
      whereConditions.push(`${field} like '%'||$${values.length}||'%'`);
    });
    this._applyScope(scope, whereConditions, values);

    let query = `SELECT ${this.columns} FROM ${this.table}`;
    if (whereConditions.length > 0) {
      query += ` WHERE ${whereConditions.join(' AND ')}`;
    }

    query += ` LIMIT $${values.length + 1} OFFSET $${values.length + 2}`;
    values.push(limit, offset);

    const result = await databaseManager.executeQuery(this.database, query, values);
    return result.rows;
  }

  // Generate COUNT operation
  async count(filters = {}, scope) {
    const validFilters = this._filterable(filters);
    const whereConditions = [];
    const values = [];

    Object.keys(validFilters).forEach(field => {
      values.push(validFilters[field]);
      whereConditions.push(`${field} = $${values.length}`);
    });
    this._applyScope(scope, whereConditions, values);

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