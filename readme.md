# Auto CRUD Generator for Node.js

A powerful Node.js application that automatically generates complete CRUD (Create, Read, Update, Delete) operations based on JSON configuration. Supports multiple PostgreSQL databases, dynamic routing, and token authentication.

## Features

- 🚀 **Auto-generated CRUD operations** - No manual coding required
- 🗄️ **Multiple PostgreSQL support** - Connect to multiple databases simultaneously
- 🔐 **JWT Authentication** - Token-based authentication with configurable settings
- ⚡ **Dynamic routing** - REST APIs generated automatically from configuration
- 🔧 **JSON configuration** - Define entities, databases, and field schemas in JSON
- 📊 **Pagination & Search** - Built-in support for filtering and pagination
- 🏗️ **Auto table creation** - Tables created automatically based on configuration
- 🛡️ **Input validation** - Joi validation support (optional)
- 🏥 **Health checks** - Built-in monitoring endpoints

## Quick Start

### 1. Installation

```bash
npm install
```

### 2. Environment Configuration

Copy the example environment file and configure your database connections:

```bash
cp .env.example .env
```

Edit `.env` with your database credentials and JWT secret:

```env
# Main Database
DB_HOST_MAIN=localhost
DB_PORT_MAIN=5432
DB_NAME_MAIN=main_db
DB_USER_MAIN=postgres
DB_PASSWORD_MAIN=your_password

# JWT Authentication Secret
AUTH_JWT_SECRET=your-super-secret-jwt-key

# App Configuration
PORT=3000
NODE_ENV=development
```

### 3. Entity Configuration

Edit `config/entities.json` to define your entities, databases, and authentication settings:

```json
{
  "databases": {
    "main": {
      "host": "DB_HOST_MAIN",
      "port": "DB_PORT_MAIN", 
      "name": "DB_NAME_MAIN",
      "user": "DB_USER_MAIN",
      "password": "DB_PASSWORD_MAIN"
    }
  },
  "entities": {
    "users": {
      "table": "users",
      "database": "main",
      "fields": {
        "id": {
          "type": "SERIAL",
          "primaryKey": true
        },
        "name": {
          "type": "VARCHAR(100)",
          "nullable": false
        },
        "email": {
          "type": "VARCHAR(255)",
          "nullable": false,
          "unique": true
        },
        "password": {
          "type": "VARCHAR(255)",
          "nullable": false
        },
        "created_at": {
          "type": "TIMESTAMP",
          "default": "CURRENT_TIMESTAMP"
        }
      }
    },
    "orders": {
      "table": "orders",
      "database": "main",
      "fields": {
        "id": {
          "type": "SERIAL",
          "primaryKey": true
        },
        "user_id": {
          "type": "INTEGER",
          "nullable": false,
          "references": "users(id)"
        },
        "product_id": {
          "type": "INTEGER",
          "nullable": false
        },
        "quantity": {
          "type": "INTEGER",
          "nullable": false,
          "default": 1
        },
        "total_price": {
          "type": "DECIMAL(10,2)",
          "nullable": false
        },
        "order_date": {
          "type": "TIMESTAMP",
          "default": "CURRENT_TIMESTAMP"
        }
      }
    }
  },
  "authentication": {
    "enabled": true,
    "secret": "AUTH_JWT_SECRET",
    "tokenExpiry": "24h",
    "excludePaths": ["/api/auth/login", "/api/auth/register", "/health"]
  }
}
```

### 4. Start the Application

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

The application will automatically:
- Create database tables if they don't exist
- Generate complete CRUD APIs for all defined entities
- Set up JWT authentication endpoints

## API Endpoints

Based on the configuration above, the following endpoints are automatically generated:

### Authentication Endpoints
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login and receive JWT token

### Users Entity (main database)
- `POST /api/users` - Create a new user (protected)
- `GET /api/users` - Get all users (with pagination, protected)
- `GET /api/users/search` - Search users with filters (protected)
- `GET /api/users/:id` - Get a specific user (protected)
- `PUT /api/users/:id` - Update a user (protected)
- `DELETE /api/users/:id` - Delete a user (protected)

### Orders Entity (main database)
- `POST /api/orders` - Create a new order (protected)
- `GET /api/orders` - Get all orders (with pagination, protected)
- `GET /api/orders/search` - Search orders with filters (protected)
- `GET /api/orders/:id` - Get a specific order (protected)
- `PUT /api/orders/:id` - Update an order (protected)
- `DELETE /api/orders/:id` - Delete an order (protected)

### Health Check
- `GET /health` - Application health status (public)

## Authentication

The system includes JWT token-based authentication:

### Register a User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "securepassword123"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "securepassword123"
  }'
```

### Protected API Calls
```bash
curl -X GET http://localhost:3000/api/users \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Configuration Guide

### Database Configuration

Add new databases by extending the `databases` object in `config/entities.json`:

```json
"databases": {
  "main": { ... },
  "secondary": { ... },
  "analytics": {
    "host": "DB_HOST_ANALYTICS",
    "port": "DB_PORT_ANALYTICS",
    "name": "DB_NAME_ANALYTICS", 
    "user": "DB_USER_ANALYTICS",
    "password": "DB_PASSWORD_ANALYTICS"
  }
}
```

### Entity Field Configuration

Each field can have these properties:

- `type`: PostgreSQL data type (SERIAL, VARCHAR, INTEGER, DECIMAL, TIMESTAMP, etc.)
- `primaryKey`: Boolean indicating if this is the primary key
- `nullable`: Boolean indicating if the field can be null
- `unique`: Boolean indicating if the field must be unique
- `default`: Default value for the field
- `references`: Foreign key reference (e.g., "users(id)")

Example:
```json
"users": {
  "table": "users",
  "database": "main",
  "fields": {
    "id": {
      "type": "SERIAL",
      "primaryKey": true
    },
    "email": {
      "type": "VARCHAR(255)",
      "nullable": false,
      "unique": true
    },
    "created_at": {
      "type": "TIMESTAMP",
      "default": "CURRENT_TIMESTAMP"
    }
  }
}
## Field and entity options

| Option | Level | Effect |
|---|---|---|
| `hidden: true` | field | Never returned by any endpoint and not filterable (e.g. `password`). |
| `hash: true` | field | Value is bcrypt-hashed on create and update. |
| `operations: [...]` | entity | Allowed operations (`create`, `read`, `update`, `delete`, `search`). Others return 405. Default: all. |
| `ownerField: "col"` | entity | Row-level ownership. Rows are limited to the authenticated user's id (`userId` in the JWT). On create the column is set to the caller, and it can't be reassigned on update. Only applies when authentication is enabled. |

Columns omitted on create fall back to their database `DEFAULT`.
