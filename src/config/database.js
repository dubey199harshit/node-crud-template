const { Pool } = require('pg');
const _ = require('lodash');
const { ENTITY_CONFIGS } = require('../constants/crudConfig');

class DatabaseManager {
  constructor() {
    this.connections = new Map();
    this.configurations = {};
  }

  // Load database configurations from environment variables
  loadConfigurations() {
    const envVars = process.env;
    const dbConfigs = {};

    // Find all database configurations from environment variables
    Object.keys(envVars).forEach(key => {
      if (key.startsWith('DB_HOST_')) {
        const configName = key.replace('DB_HOST_', '').toLowerCase();
        dbConfigs[configName] = {
          host: envVars[`DB_HOST_${configName.toUpperCase()}`],
          port: parseInt(envVars[`DB_PORT_${configName.toUpperCase()}`] || '5432'),
          database: envVars[`DB_NAME_${configName.toUpperCase()}`],
          user: envVars[`DB_USER_${configName.toUpperCase()}`],
          password: envVars[`DB_PASSWORD_${configName.toUpperCase()}`],
          max: 20,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 2000,
        };
      }
    });

    this.configurations = dbConfigs;
    return dbConfigs;
  }

  // Get or create a database connection
  getConnection(configName = 'main') {
    if (!this.connections.has(configName)) {
      const config = this.configurations[configName];
      if (!config) {
        throw new Error(`Database configuration '${configName}' not found`);
      }
      this.connections.set(configName, new Pool(config));
    }
    return this.connections.get(configName);
  }

  // Execute query on a specific database
  async executeQuery(configName, query, params = []) {
    const client = await this.getConnection(configName).connect();
    try {
      const result = await client.query(query, params);
      return result;
    } finally {
      client.release();
    }
  }

  // Check if table exists
  async tableExists(configName, tableName) {
    try {
      const query = `
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = $1
        );
      `;
      const result = await this.executeQuery(configName, query, [tableName]);
      return result.rows[0].exists;
    } catch (error) {
      console.error(`Error checking if table ${tableName} exists:`, error);
      return false;
    }
  }

  // Create table based on entity configuration
  async createTable(configName, entityName, entityConfig) {
    const tableName = entityConfig.table;
    const fields = entityConfig.fields;

    // Generate column definitions from field configuration
    const columnDefinitions = Object.entries(fields).map(([fieldName, fieldConfig]) => {
      let columnDef = `${fieldName} ${fieldConfig.type}`;
      
      // Add constraints
      if (fieldConfig.primaryKey) {
        columnDef += ' PRIMARY KEY';
      }
      if (fieldConfig.nullable === false) {
        columnDef += ' NOT NULL';
      }
      if (fieldConfig.unique) {
        columnDef += ' UNIQUE';
      }
      if (fieldConfig.default) {
        columnDef += ` DEFAULT ${fieldConfig.default}`;
      }
      if (fieldConfig.references) {
        columnDef += ` REFERENCES ${fieldConfig.references}`;
      }
      
      return columnDef;
    });

    const query = `CREATE TABLE IF NOT EXISTS ${tableName} (${columnDefinitions.join(', ')})`;
    
    try {
      await this.executeQuery(configName, query);
      console.log(`Table ${tableName} created successfully`);
    } catch (error) {
      console.error(`Error creating table ${tableName}:`, error);
      throw error;
    }
  }

  // Initialize all tables based on entity configuration
  async initializeTables() {
    console.log('Initializing database tables...');
    
    for (const [entityName, entityConfig] of Object.entries(ENTITY_CONFIGS)) {
      const configName = entityConfig.database;
      const tableName = entityConfig.table;
      
      try {
        const exists = await this.tableExists(configName, tableName);
        if (!exists) {
          console.log(`Creating table ${tableName} for entity ${entityName}...`);
          await this.createTable(configName, entityName, entityConfig);
        } else {
          console.log(`Table ${tableName} already exists`);
        }
      } catch (error) {
        console.error(`Error initializing table ${tableName}:`, error);
      }
    }
    
    console.log('Database tables initialization completed');
  }

  // Close all connections
  async closeAll() {
    for (const [name, pool] of this.connections) {
      await pool.end();
    }
    this.connections.clear();
  }
}

// Singleton instance
const databaseManager = new DatabaseManager();
module.exports = databaseManager;