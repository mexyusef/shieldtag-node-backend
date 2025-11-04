# Shieldtag Holographic Security API

A Node.js backend system for managing holographic product security solutions. This API provides authentication, product management, hologram generation, and verification services for anti-counterfeiting and brand protection.

## Features

- **JWT Authentication** - Secure user authentication with role-based access control
- **Product Management** - CRUD operations for products with categorization
- **Hologram Security** - Generate and manage holographic security tags
- **Verification System** - Public API for hologram authenticity verification
- **API Key Management** - Secure API access with permission-based keys
- **Rate Limiting** - Protection against abuse and DDoS attacks
- **Input Validation** - Comprehensive data validation and sanitization
- **Security Headers** - Enhanced security with proper HTTP headers
- **Comprehensive Testing** - Unit and integration tests with Jest
- **Database Integration** - MySQL/MariaDB with connection pooling
- **Error Handling** - Structured error responses and logging

## Tech Stack

- **Runtime**: Node.js
- **Framework**: Express.js
- **Database**: MySQL/MariaDB
- **Authentication**: JWT (JSON Web Tokens)
- **Password Hashing**: bcryptjs
- **Validation**: express-validator
- **Security**: helmet, cors, express-rate-limit
- **Testing**: Jest, Supertest
- **Environment**: dotenv

## Prerequisites

- Node.js (v14 or higher)
- MySQL or MariaDB
- npm or yarn

## Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/mexyusef/shieldtag-node-backend
   cd shieldtag-node-backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` file with your configuration:
   ```env
   # Server Configuration
   PORT=3000
   NODE_ENV=development
   
   # Database Configuration
   DB_HOST=localhost
   DB_PORT=3306
   DB_NAME=shieldtag_security
   DB_USER=your_db_user
   DB_PASSWORD=your_db_password
   
   # JWT Configuration
   JWT_SECRET=your_super_secret_jwt_key_here
   JWT_EXPIRES_IN=24h
   
   # Security Configuration
   BCRYPT_ROUNDS=12
   RATE_LIMIT_WINDOW_MS=900000
   RATE_LIMIT_MAX_REQUESTS=100
   ```

4. **Start the database service**
   ```bash
   # For MariaDB/MySQL
   sudo service mariadb start
   # or
   sudo systemctl start mariadb
   ```

5. **Run the application**
   ```bash
   # Development mode with auto-reload
   npm run dev
   
   # Production mode
   npm start
   ```

6. **Seed the database (optional)**
   ```bash
   node -e "require('./src/config/seed').seedDatabase()"
   ```

## Testing

Run the test suite:

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## API Documentation

### Base URL
```
http://localhost:3000/api/v1
```

### Authentication Endpoints

#### Register User
```http
POST /auth/register
Content-Type: application/json

{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "SecurePass123",
  "first_name": "John",
  "last_name": "Doe",
  "role": "user"
}
```

#### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "SecurePass123"
}
```

#### Get Profile
```http
GET /auth/profile
Authorization: Bearer <jwt_token>
```

### Product Endpoints

#### Get Products
```http
GET /products?page=1&limit=10&search=electronics&category=Electronics
Authorization: Bearer <jwt_token>
```

#### Create Product (Manager/Admin only)
```http
POST /products
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "name": "Premium Electronics Device",
  "description": "High-end electronic device",
  "sku": "ELEC-001",
  "category": "Electronics",
  "manufacturer": "TechCorp",
  "price": 2500000.00
}
```

### Hologram Endpoints

#### Verify Hologram (Public)
```http
GET /holograms/verify/HOL-ELEC-001-ABC123?security_code=A1B2C3D4E5F6
```

#### Create Hologram (Manager/Admin only)
```http
POST /holograms
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "product_id": 1,
  "hologram_type": "premium",
  "batch_number": "BATCH-2024-001",
  "manufacturing_date": "2024-01-15",
  "expiry_date": "2025-01-15"
}
```

### User Management (Admin only)

#### Get Users
```http
GET /users?page=1&limit=10&role=manager
Authorization: Bearer <admin_jwt_token>
```

#### Create API Key
```http
POST /users/1/api-keys
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "key_name": "Production API Key",
  "permissions": ["read", "write"],
  "expires_at": "2024-12-31T23:59:59Z"
}
```

## Security Features

### Authentication & Authorization
- JWT-based authentication
- Role-based access control (Admin, Manager, User)
- API key authentication for external integrations
- Password strength validation
- Account lockout protection

### Security Headers
- Content Security Policy (CSP)
- X-Frame-Options: DENY
- X-Content-Type-Options: nosniff
- X-XSS-Protection
- Strict-Transport-Security (HSTS)

### Rate Limiting
- Authentication endpoints: 5 attempts per 15 minutes
- General API: 100 requests per 15 minutes
- Verification endpoint: 10 requests per minute

### Data Protection
- Input validation and sanitization
- SQL injection prevention
- XSS protection
- CORS configuration
- Request logging for security monitoring

## Project Structure

```
shieldtag-node-backend/
├── src/
│   ├── config/
│   │   ├── database.js      # Database configuration
│   │   └── seed.js          # Database seeding
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── productController.js
│   │   ├── hologramController.js
│   │   └── userController.js
│   ├── middleware/
│   │   ├── authMiddleware.js
│   │   ├── errorMiddleware.js
│   │   └── validationMiddleware.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── productRoutes.js
│   │   ├── hologramRoutes.js
│   │   └── userRoutes.js
│   ├── utils/
│   │   ├── logger.js
│   │   └── security.js
│   └── server.js            # Main application file
├── tests/
│   ├── unit/
│   │   ├── auth.test.js
│   │   └── products.test.js
│   └── setup.js
├── docs/                    # API documentation
├── logs/                    # Application logs
├── .env.example            # Environment variables template
├── jest.config.js          # Jest configuration
├── package.json
└── README.md
```

## Default Credentials

After seeding the database, you can use these default credentials:

- **Admin**: admin@shieldtag.com / admin123
- **Manager**: manager@shieldtag.com / manager123
- **User**: user@shieldtag.com / user123

## Database Schema

### Users Table
- User authentication and profile information
- Role-based access control
- Activity tracking

### Products Table
- Product catalog management
- SKU-based identification
- Category organization

### Holograms Table
- Holographic security tag records
- QR code data and security codes
- Status tracking and verification counts

### Verification Logs Table
- Audit trail for all verification attempts
- IP tracking and user agent logging
- Result categorization

### API Keys Table
- External API access management
- Permission-based authorization
- Usage tracking and expiration

## API Response Format

### Success Response
```json
{
  "success": true,
  "data": {
    "user": {
      "id": 1,
      "username": "johndoe",
      "email": "john@example.com"
    }
  },
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "success": false,
  "error": {
    "message": "Validation failed",
    "details": [
      {
        "field": "email",
        "message": "Please provide a valid email address",
        "value": "invalid-email"
      }
    ]
  },
  "timestamp": "2024-01-15T10:30:00.000Z",
  "path": "/api/v1/auth/register",
  "method": "POST"
}
```

## Deployment

### Environment Setup
1. Set `NODE_ENV=production`
2. Use strong JWT secrets
3. Configure proper database credentials
4. Set up SSL/TLS certificates
5. Configure reverse proxy (nginx/Apache)

### Production Considerations
- Use PM2 or similar process manager
- Set up database backups
- Configure log rotation
- Monitor application performance
- Set up health checks

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.
