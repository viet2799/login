# Advanced Authentication System with Single & Multi-Device Support

A comprehensive NestJS authentication system with support for both single device and multi-device login modes, featuring JWT tokens, Redis session management, and device tracking.

## 🚀 Features

### Authentication Features
- **User Registration & Login**
- **JWT Access & Refresh Tokens**
- **Password Change with Security**
- **Device-based Session Management**

### Device Management
- **Single Device Mode**: Only one active session per user
- **Multi-Device Mode**: Multiple simultaneous sessions
- **Device Information Tracking**: Browser, OS, IP, Location
- **Session Management**: View and terminate active sessions

### Security Features
- **Redis-based Session Storage** for fast lookups
- **Session Validation & Expiration**
- **Login Attempt Logging**
- **Device Fingerprinting**
- **IP-based Tracking**

### Modern Tech Stack
- **NestJS** - Scalable Node.js framework
- **Prisma** - Type-safe database ORM
- **PostgreSQL** - Robust relational database
- **Redis** - In-memory session storage
- **JWT** - Secure token-based authentication
- **bcrypt** - Password hashing
- **TypeScript** - Type safety

## 📋 API Endpoints

### Authentication
```
POST /auth/register        # Register new user
POST /auth/login          # User login
POST /auth/refresh        # Refresh access token
POST /auth/logout         # Logout (single/all devices)
```

### User Management
```
GET  /auth/profile        # Get user profile
PUT  /auth/change-password # Change password
PUT  /auth/device-mode    # Switch between single/multi device
```

### Session Management
```
GET    /auth/sessions           # Get active sessions
DELETE /auth/sessions/:id       # Terminate specific session
GET    /auth/login-attempts     # View login history
```

## 🗄️ Database Schema

### User Model
```prisma
model User {
  id              String    @id @default(uuid())
  email           String    @unique
  username        String    @unique
  password        String
  firstName       String?
  lastName        String?
  isActive        Boolean   @default(true)
  isEmailVerified Boolean   @default(false)
  singleDevice    Boolean   @default(false)  // Single device mode
  sessions        UserSession[]
  refreshTokens   RefreshToken[]
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
}
```

### Session Model
```prisma
model UserSession {
  id            String    @id @default(uuid())
  userId        String
  deviceId      String    // Unique device identifier
  deviceName    String?   // "iPhone 13", "Chrome Browser"
  deviceType    String?   // mobile, desktop, tablet
  browserName   String?
  osName        String?
  ipAddress     String?
  accessToken   String    @unique
  refreshToken  String    @unique
  isActive      Boolean   @default(true)
  lastActivity  DateTime  @default(now())
  expiresAt     DateTime
  createdAt     DateTime  @default(now())
}
```

## 🔧 Installation & Setup

### 1. Clone and Install
```bash
git clone <repository>
cd test_login
npm install
```

### 2. Environment Setup
Create `.env` file:
```env
# Database
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/test_login?schema=public"

# JWT Secrets
JWT_SECRET="your-super-secret-jwt-key"
JWT_REFRESH_SECRET="your-super-secret-refresh-jwt-key"

# JWT Expiry
JWT_EXPIRATION_TIME="15m"
JWT_REFRESH_EXPIRATION_TIME="7d"

# Redis Configuration
REDIS_HOST="localhost"
REDIS_PORT="6379"
REDIS_PASSWORD=""

# App Configuration
PORT=3000
NODE_ENV="development"
```

### 3. Database Setup
```bash
# Generate Prisma client
npm run prisma:generate

# Run database migrations
npm run prisma:migrate

# (Optional) Open Prisma Studio
npm run prisma:studio
```

### 4. Start Services
```bash
# Start PostgreSQL (if using Docker)
docker run --name postgres -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres

# Start Redis (if using Docker)
docker run --name redis -p 6379:6379 -d redis

# Start the application
npm run start:dev
```

## 🧪 Testing the API

### Register a User
```bash
curl -X POST http://localhost:3000/auth/register 
  -H "Content-Type: application/json" 
  -d '{
    "email": "user@example.com",
    "username": "testuser",
    "password": "password123",
    "firstName": "John",
    "lastName": "Doe",
    "singleDevice": false
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/auth/login 
  -H "Content-Type: application/json" 
  -d '{
    "login": "user@example.com",
    "password": "password123"
  }'
```

### Get Active Sessions
```bash
curl -X GET http://localhost:3000/auth/sessions 
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### Switch to Single Device Mode
```bash
curl -X PUT http://localhost:3000/auth/device-mode 
  -H "Content-Type: application/json" 
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" 
  -d '{
    "singleDevice": true
  }'
```

## 🏗️ Architecture

### Single Device Mode
- User can only have **one active session**
- New login **automatically terminates** previous sessions
- Ideal for **high-security** applications

### Multi-Device Mode
- User can have **multiple simultaneous sessions**
- Each device gets its **own session**
- Sessions are **independently manageable**

### Session Management Flow
1. **Login** → Create session in DB + Redis
2. **Request** → Validate token in Redis (fast lookup)
3. **Activity** → Update last activity timestamp
4. **Logout** → Remove from DB + Redis
5. **Cleanup** → Automatic expired session cleanup

### Security Measures
- **Token Rotation**: New tokens on refresh
- **Device Tracking**: Browser, OS, IP logging
- **Session Validation**: DB + Redis verification
- **Login Attempts**: Failed login tracking
- **Password Security**: bcrypt hashing

## 🔒 Security Best Practices

1. **Environment Variables**: Never commit secrets
2. **HTTPS Only**: Use SSL in production
3. **Rate Limiting**: Implement API rate limiting
4. **Input Validation**: Validate all inputs
5. **Session Timeout**: Configure appropriate timeouts
6. **Device Verification**: Optional 2FA for new devices

## 🚀 Advanced Features (Future)

- **WebSocket Support**: Real-time session notifications
- **GraphQL API**: Alternative to REST
- **Device Verification**: Email/SMS verification for new devices
- **Geolocation**: Location-based security
- **Admin Dashboard**: Session management interface
- **Audit Logs**: Comprehensive activity logging

## 📝 Project Structure

```
src/
├── auth/
│   ├── dto/           # Data Transfer Objects
│   ├── guards/        # JWT Authentication Guards
│   ├── auth.service.ts
│   ├── auth.controller.ts
│   └── auth.module.ts
├── users/
│   ├── entities/      # User Entity
│   ├── users.service.ts
│   └── users.module.ts
├── sessions/
│   ├── sessions.service.ts
│   └── sessions.module.ts
├── common/
│   ├── prisma.service.ts
│   └── redis.service.ts
├── config/
│   └── configuration.ts
└── app.module.ts
```

This authentication system provides a solid foundation for any application requiring secure, scalable user authentication with flexible device management options.
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
