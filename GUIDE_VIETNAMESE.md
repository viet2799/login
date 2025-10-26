# Hướng Dẫn Chi Tiết: Hệ Thống Authentication Single & Multi-Device

## 📖 Mục Lục
1. [Hướng Giải Quyết Tổng Quan](#1-hướng-giải-quyết-tổng-quan)
2. [Tư Duy Thiết Kế Database](#2-tư-duy-thiết-kế-database)
3. [Tư Duy Viết Code](#3-tư-duy-viết-code)
4. [Giải Thích Từng Bước](#4-giải-thích-từng-bước)
5. [Flow Hoạt Động](#5-flow-hoạt-động)
6. [Xử Lý Các Trường Hợp Đặc Biệt](#6-xử-lý-các-trường-hợp-đặc-biệt)
7. [Giải Thích Chi Tiết Code Architecture](#7-giải-thích-chi-tiết-code-architecture)

---

## 1. Hướng Giải Quyết Tổng Quan

### 🎯 Vấn Đề Cần Giải Quyết
- **Single Device Login**: Chỉ cho phép 1 thiết bị đăng nhập cùng lúc
- **Multi-Device Login**: Cho phép nhiều thiết bị đăng nhập đồng thời
- **Session Management**: Quản lý session hiệu quả và bảo mật
- **Device Tracking**: Theo dõi thông tin thiết bị chi tiết

### 🧠 Approach Strategy

#### A. Kiến Trúc Hybrid (Database + Redis)
```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   PostgreSQL    │    │      Redis      │    │   Application   │
│   (Persistent)  │◄──►│   (Fast Cache)  │◄──►│    (Logic)      │
│                 │    │                 │    │                 │
│ • User Data     │    │ • Active Tokens │    │ • Validation    │
│ • Session Info  │    │ • Device Cache  │    │ • Business Logic│
│ • Login History │    │ • Temp Data     │    │ • API Routes    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

**Lý do chọn approach này:**
1. **PostgreSQL**: Lưu trữ dài hạn, đảm bảo tính nhất quán
2. **Redis**: Tốc độ truy xuất nhanh cho session validation
3. **JWT Tokens**: Stateless, có thể verify độc lập
4. **Device Fingerprinting**: Nhận diện thiết bị unique

#### B. Strategy cho Single vs Multi-Device
```
Single Device Mode:
User Login → Terminate All Existing Sessions → Create New Session

Multi-Device Mode:
User Login → Check Device Limit → Create New Session → Keep Other Sessions
```

---

## 2. Tư Duy Thiết Kế Database

### 🗄️ Thiết Kế Schema Logic

#### A. Phân Tích Entities Chính
```
User (Người dùng)
├── Thông tin cơ bản (email, username, password)
├── Cài đặt bảo mật (singleDevice mode)
└── Quan hệ với Sessions

UserSession (Phiên đăng nhập)
├── Thông tin thiết bị (device info, browser, OS)
├── Token data (access token, refresh token)
├── Metadata (IP, location, last activity)
└── Lifecycle (created, expires, active status)

RefreshToken (Token làm mới)
├── Liên kết với User và Device
├── Security data (token hash, expiry)
└── Tracking (usage count, last used)

LoginAttempt (Lịch sử đăng nhập)
├── Audit trail (success/failure)
├── Security monitoring (IP, user agent)
└── Analytics data

DeviceInfo (Thông tin thiết bị)
├── Device fingerprinting
├── Trust level management
└── Usage statistics
```

#### B. Relationship Mapping
```sql
User 1:N UserSession    -- Một user có nhiều session
User 1:N RefreshToken   -- Một user có nhiều refresh token
User 1:N LoginAttempt   -- Một user có nhiều lần thử đăng nhập

UserSession 1:1 RefreshToken  -- Mỗi session có 1 refresh token
UserSession N:1 DeviceInfo    -- Nhiều session có thể từ cùng thiết bị
```

#### C. Indexing Strategy
```sql
-- Các index quan trọng cho performance
UserSession:
  - INDEX(userId) -- Tìm session theo user
  - INDEX(accessToken) -- Validate token nhanh
  - INDEX(deviceId) -- Group theo device
  - INDEX(expiresAt) -- Cleanup expired sessions

User:
  - UNIQUE(email) -- Login bằng email
  - UNIQUE(username) -- Login bằng username

LoginAttempt:
  - INDEX(email, createdAt) -- Phân tích security
  - INDEX(ipAddress, createdAt) -- Detect brute force
```

### 🔄 Data Flow Design
```
Registration Flow:
Input → Validation → Hash Password → Create User → Create Initial Session

Login Flow:
Input → Find User → Validate Password → Check Device Mode → Create/Update Session

Session Validation:
Token → Redis Lookup → DB Verification → User Data → Authorization
```

---

## 3. Tư Duy Viết Code

### 🏗️ Architecture Patterns

#### A. Modular Design (NestJS Pattern)
```typescript
src/
├── auth/              // Authentication business logic
│   ├── dto/          // Data Transfer Objects (validation)
│   ├── guards/       // Security guards (JWT validation)
│   ├── strategies/   // Passport strategies
│   └── services/     // Auth business logic
├── users/            // User management
├── sessions/         // Session management
├── common/           // Shared utilities
└── config/           // Configuration management
```

#### B. Layered Architecture
```
Controller Layer (HTTP Interface)
    ↓ (DTO Validation)
Service Layer (Business Logic)
    ↓ (Data Processing)
Repository Layer (Data Access)
    ↓ (ORM/Query)
Database Layer (Storage)
```

#### C. Design Patterns Sử Dụng

**1. Dependency Injection**
```typescript
@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,      // User operations
    private sessionsService: SessionsService, // Session management
    private redisService: RedisService,      // Cache operations
    private prisma: PrismaService           // Database access
  ) {}
}
```

**2. Strategy Pattern**
```typescript
// Single Device Strategy
if (user.singleDevice) {
  await this.terminateAllSessions(user.id);
}

// Multi Device Strategy
else {
  await this.checkDeviceLimit(user.id);
}
```

**3. Guard Pattern**
```typescript
@UseGuards(JwtAuthGuard)  // Protect routes
async getProfile() {
  // Only authenticated users reach here
}
```

### 🔐 Security Principles

#### A. Defense in Depth
```
Layer 1: Input Validation (DTO + class-validator)
Layer 2: Authentication (JWT Guards)
Layer 3: Authorization (Role/Permission checks)
Layer 4: Rate Limiting (Prevent abuse)
Layer 5: Audit Logging (Track activities)
```

#### B. Secure Coding Practices
```typescript
// 1. Never expose sensitive data
const { password, ...userWithoutPassword } = user;

// 2. Hash passwords properly
const hashedPassword = await bcrypt.hash(password, 12);

// 3. Validate all inputs
@IsEmail()
@IsString()
@MinLength(6)

// 4. Use environment variables
JWT_SECRET=process.env.JWT_SECRET

// 5. Implement proper error handling
try {
  // risky operation
} catch (error) {
  throw new UnauthorizedException('Access denied');
}
```

---

## 4. Giải Thích Từng Bước

### 🔧 Bước 1: Setup Cơ Bản

#### A. Khởi Tạo Project
```bash
# Tạo NestJS project
nest new authentication-system

# Cài đặt dependencies
npm install @nestjs/passport @nestjs/jwt passport passport-local
npm install @prisma/client prisma bcrypt class-validator
npm install @nestjs/config ioredis
```

**Giải thích tại sao cần từng package:**
- `@nestjs/passport`: Tích hợp Passport.js vào NestJS
- `@nestjs/jwt`: JWT token handling
- `@prisma/client`: Database ORM client
- `bcrypt`: Mã hóa password an toàn
- `class-validator`: Validation cho DTOs
- `ioredis`: Redis client cho session management

#### B. Cấu Hình Environment
```env
# Database Connection
DATABASE_URL="postgresql://user:password@localhost:5432/auth_db"

# JWT Configuration
JWT_SECRET="your-super-secret-key-minimum-32-chars"
JWT_REFRESH_SECRET="your-refresh-secret-key-different-from-above"
JWT_EXPIRATION_TIME="15m"    # Access token ngắn hạn
JWT_REFRESH_EXPIRATION_TIME="7d"  # Refresh token dài hạn

# Redis Configuration
REDIS_HOST="localhost"
REDIS_PORT="6379"
```

**Tại sao cần 2 JWT secrets:**
- Access Token Secret: Ký token ngắn hạn (15p)
- Refresh Token Secret: Ký token dài hạn (7d)
- Nếu Access Token bị compromise, chỉ có hiệu lực 15p
- Refresh Token có secret riêng, tăng bảo mật

### 🗄️ Bước 2: Thiết Kế Database Schema

#### A. User Model
```prisma
model User {
  id              String    @id @default(uuid())
  email           String    @unique
  username        String    @unique
  password        String    // Đã hash với bcrypt
  firstName       String?
  lastName        String?
  isActive        Boolean   @default(true)
  isEmailVerified Boolean   @default(false)
  
  // Key feature: Single device mode
  singleDevice    Boolean   @default(false)
  
  // Relationships
  sessions        UserSession[]
  refreshTokens   RefreshToken[]
  
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt
  
  @@map("users")
}
```

**Giải thích các field:**
- `singleDevice`: Boolean để bật/tắt chế độ single device
- `isActive`: Soft delete, không xóa hẳn user
- `isEmailVerified`: Chuẩn bị cho email verification tương lai

#### B. UserSession Model
```prisma
model UserSession {
  id            String    @id @default(uuid())
  userId        String
  user          User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  
  // Device fingerprinting
  deviceId      String    // Generated unique ID cho device
  deviceName    String?   // "iPhone 13", "Chrome on Windows"
  deviceType    String?   // "mobile", "desktop", "tablet"
  browserName   String?   // "Chrome", "Safari", "Firefox"
  browserVersion String?
  osName        String?   // "iOS", "Windows", "macOS"
  osVersion     String?
  
  // Network info
  ipAddress     String?
  userAgent     String?
  
  // Location (optional)
  country       String?
  city          String?
  
  // Core session data
  accessToken   String    @unique
  refreshToken  String    @unique
  isActive      Boolean   @default(true)
  lastActivity  DateTime  @default(now())
  expiresAt     DateTime
  
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  
  @@map("user_sessions")
  @@index([userId])         // Tìm sessions theo user
  @@index([deviceId])       // Group sessions theo device
  @@index([accessToken])    // Validate token nhanh
}
```

**Tại sao lưu nhiều thông tin device:**
- **Security**: Detect login bất thường từ device lạ
- **UX**: Hiển thị "iPhone của bạn", "Chrome trên Windows"
- **Analytics**: Thống kê device usage
- **Forensics**: Audit trail khi có vấn đề bảo mật

### 🔄 Database Operations Deep Dive

#### A. Prisma Query Patterns
```typescript
// 1. Complex queries với relations
async getUserWithSessions(userId: string) {
  return this.prisma.user.findUnique({
    where: { id: userId },
    include: {
      sessions: {
        where: { isActive: true },
        orderBy: { lastActivity: 'desc' },
        take: 10, // Limit to 10 most recent
        select: {
          id: true,
          deviceName: true,
          deviceType: true,
          lastActivity: true,
          createdAt: true,
          ipAddress: true,
          // Không select accessToken vì security
        }
      },
      _count: {
        select: {
          sessions: { where: { isActive: true } },
          loginAttempts: { 
            where: { 
              createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } 
            } 
          }
        }
      }
    }
  });
}

// 2. Batch operations với transaction
async terminateAllUserSessions(userId: string) {
  return this.prisma.$transaction(async (tx) => {
    // 1. Get all active sessions trước khi deactivate
    const activeSessions = await tx.userSession.findMany({
      where: { userId, isActive: true },
      select: { accessToken: true }
    });

    // 2. Deactivate all sessions
    await tx.userSession.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false }
    });

    // 3. Log the mass logout event
    await tx.loginAttempt.create({
      data: {
        email: await this.getUserEmail(userId),
        ipAddress: 'system',
        userAgent: 'system',
        success: true,
        reason: 'MASS_LOGOUT'
      }
    });

    return activeSessions;
  });
}

// 3. Optimized queries với indexing
async getActiveSessionsOptimized(userId: string) {
  // Sử dụng index trên (userId, isActive, expiresAt)
  return this.prisma.userSession.findMany({
    where: {
      userId,
      isActive: true,
      expiresAt: { gt: new Date() }
    },
    orderBy: [
      { lastActivity: 'desc' },
      { createdAt: 'desc' }
    ]
  });
}
```

**Prisma Best Practices:**
- **Select Only Needed Fields**: Giảm bandwidth và tăng security
- **Use Transactions**: Đảm bảo data consistency
- **Optimize Relations**: Include chỉ khi cần thiết
- **Proper Indexing**: Design indexes cho frequent queries

#### B. Redis Operations Deep Dive
```typescript
export class RedisService {
  constructor(private redis: Redis) {}

  // 1. Session caching với TTL
  async cacheSession(accessToken: string, sessionData: any, ttlSeconds: number) {
    const key = `session:${accessToken}`;
    
    // Use pipeline để batch operations
    const pipeline = this.redis.pipeline();
    pipeline.setex(key, ttlSeconds, JSON.stringify(sessionData));
    pipeline.sadd(`user_sessions:${sessionData.userId}`, accessToken); // Track user's tokens
    
    await pipeline.exec();
  }

  // 2. Bulk session cleanup
  async cleanupExpiredSessions() {
    const pattern = 'session:*';
    const keys = await this.redis.keys(pattern);
    
    if (keys.length > 0) {
      // Use pipeline cho bulk delete
      const pipeline = this.redis.pipeline();
      keys.forEach(key => pipeline.del(key));
      await pipeline.exec();
    }
    
    return keys.length;
  }

  // 3. Rate limiting implementation
  async checkRateLimit(identifier: string, maxAttempts: number, windowSeconds: number): Promise<boolean> {
    const key = `rate_limit:${identifier}`;
    const current = await this.redis.incr(key);
    
    if (current === 1) {
      // First attempt, set expiry
      await this.redis.expire(key, windowSeconds);
    }
    
    return current <= maxAttempts;
  }

  // 4. Distributed locking
  async acquireLock(lockKey: string, ttlSeconds: number = 10): Promise<boolean> {
    const result = await this.redis.set(
      `lock:${lockKey}`,
      'locked',
      'EX', ttlSeconds,
      'NX' // Only set if not exists
    );
    
    return result === 'OK';
  }

  async releaseLock(lockKey: string): Promise<void> {
    await this.redis.del(`lock:${lockKey}`);
  }
}
```

### 🚀 Performance Optimization Techniques

#### A. Database Query Optimization
```typescript
// 1. N+1 Query Problem Solution
// BAD: N+1 queries
async getUserSessionsBad(userIds: string[]) {
  const users = await this.prisma.user.findMany({
    where: { id: { in: userIds } }
  });
  
  // This creates N additional queries!
  for (const user of users) {
    user.sessions = await this.prisma.userSession.findMany({
      where: { userId: user.id }
    });
  }
  
  return users;
}

// GOOD: Single query with include
async getUserSessionsGood(userIds: string[]) {
  return this.prisma.user.findMany({
    where: { id: { in: userIds } },
    include: {
      sessions: {
        where: { isActive: true },
        orderBy: { lastActivity: 'desc' }
      }
    }
  });
}

// 2. Pagination với cursor-based
async getSessionsPaginated(userId: string, cursor?: string, limit: number = 20) {
  return this.prisma.userSession.findMany({
    where: { userId, isActive: true },
    take: limit,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    orderBy: { createdAt: 'desc' }
  });
}

// 3. Aggregation queries
async getSessionStats(userId: string) {
  const stats = await this.prisma.userSession.groupBy({
    by: ['deviceType'],
    where: { userId, isActive: true },
    _count: { deviceType: true },
    _max: { lastActivity: true }
  });

  return stats.map(stat => ({
    deviceType: stat.deviceType,
    count: stat._count.deviceType,
    lastActive: stat._max.lastActivity
  }));
}
```

#### B. Caching Strategy
```typescript
export class CacheService {
  constructor(private redis: RedisService) {}

  // 1. Multi-level caching
  async getUser(userId: string): Promise<User> {
    // Level 1: Memory cache (if using cluster)
    let user = this.memoryCache.get(`user:${userId}`);
    if (user) return user;

    // Level 2: Redis cache
    const cached = await this.redis.get(`user:${userId}`);
    if (cached) {
      user = JSON.parse(cached);
      this.memoryCache.set(`user:${userId}`, user, 60); // 1 minute memory cache
      return user;
    }

    // Level 3: Database
    user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user) {
      // Cache for 1 hour in Redis
      await this.redis.setex(`user:${userId}`, 3600, JSON.stringify(user));
      this.memoryCache.set(`user:${userId}`, user, 60);
    }

    return user;
  }

  // 2. Cache invalidation strategy
  async invalidateUserCache(userId: string) {
    // Invalidate all related caches
    await Promise.all([
      this.redis.del(`user:${userId}`),
      this.redis.del(`user_sessions:${userId}`),
      this.redis.del(`user_profile:${userId}`)
    ]);
    
    this.memoryCache.delete(`user:${userId}`);
  }

  // 3. Write-through cache
  async updateUser(userId: string, data: Partial<User>): Promise<User> {
    // Update database first
    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data
    });

    // Update cache
    await this.redis.setex(
      `user:${userId}`,
      3600,
      JSON.stringify(updatedUser)
    );

    this.memoryCache.set(`user:${userId}`, updatedUser, 60);

    return updatedUser;
  }
}
```

### 🔐 Advanced Security Patterns

#### A. Input Sanitization
```typescript
export class SecurityService {
  // 1. SQL Injection Prevention (Prisma tự động handle, nhưng good to know)
  sanitizeInput(input: string): string {
    return input
      .replace(/[<>]/g, '') // Remove potential XSS
      .trim()
      .slice(0, 1000); // Limit length
  }

  // 2. Rate limiting per endpoint
  @Injectable()
  export class RateLimitGuard implements CanActivate {
    constructor(private redis: RedisService) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
      const request = context.switchToHttp().getRequest();
      const identifier = request.ip + ':' + request.route.path;
      
      const isAllowed = await this.redis.checkRateLimit(
        identifier,
        10, // 10 requests
        60  // per minute
      );

      if (!isAllowed) {
        throw new TooManyRequestsException('Rate limit exceeded');
      }

      return true;
    }
  }

  // 3. Brute force protection
  async checkBruteForce(email: string, ip: string): Promise<boolean> {
    const emailAttempts = await this.redis.get(`brute_force:email:${email}`);
    const ipAttempts = await this.redis.get(`brute_force:ip:${ip}`);

    const emailCount = parseInt(emailAttempts || '0');
    const ipCount = parseInt(ipAttempts || '0');

    // Block if too many attempts
    if (emailCount > 5 || ipCount > 10) {
      throw new TooManyRequestsException('Too many failed attempts');
    }

    return true;
  }

  async recordFailedAttempt(email: string, ip: string): Promise<void> {
    const ttl = 15 * 60; // 15 minutes

    await Promise.all([
      this.redis.incr(`brute_force:email:${email}`),
      this.redis.expire(`brute_force:email:${email}`, ttl),
      this.redis.incr(`brute_force:ip:${ip}`),
      this.redis.expire(`brute_force:ip:${ip}`, ttl)
    ]);
  }
}
```

### 📊 Monitoring và Logging

#### A. Structured Logging
```typescript
export class LoggerService {
  private logger = new Logger(LoggerService.name);

  logAuthEvent(event: string, userId?: string, metadata?: any) {
    const logData = {
      event,
      userId,
      timestamp: new Date().toISOString(),
      ...metadata
    };

    this.logger.log(JSON.stringify(logData));
  }

  logSecurityEvent(event: string, severity: 'low' | 'medium' | 'high', details: any) {
    const logData = {
      type: 'security',
      event,
      severity,
      details,
      timestamp: new Date().toISOString()
    };

    if (severity === 'high') {
      this.logger.error(JSON.stringify(logData));
      // Có thể send alert tới monitoring system
    } else {
      this.logger.warn(JSON.stringify(logData));
    }
  }
}

// Usage trong AuthService
async login(loginDto: LoginDto, request: Request) {
  try {
    this.logger.logAuthEvent('LOGIN_ATTEMPT', undefined, {
      email: loginDto.login,
      ip: request.ip,
      userAgent: request.headers['user-agent']
    });

    const result = await this.performLogin(loginDto, request);

    this.logger.logAuthEvent('LOGIN_SUCCESS', result.user.id, {
      deviceId: result.deviceId
    });

    return result;
  } catch (error) {
    this.logger.logSecurityEvent('LOGIN_FAILED', 'medium', {
      email: loginDto.login,
      ip: request.ip,
      reason: error.message
    });

    throw error;
  }
}
```

#### B. Health Checks
```typescript
@Controller('health')
export class HealthController {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService
  ) {}

  @Get()
  async check() {
    const checks = await Promise.allSettled([
      this.checkDatabase(),
      this.checkRedis(),
      this.checkMemory()
    ]);

    const health = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        database: checks[0].status === 'fulfilled' ? 'healthy' : 'unhealthy',
        redis: checks[1].status === 'fulfilled' ? 'healthy' : 'unhealthy',
        memory: checks[2].status === 'fulfilled' ? 'healthy' : 'unhealthy'
      }
    };

    const isHealthy = Object.values(health.services).every(status => status === 'healthy');
    
    return {
      ...health,
      status: isHealthy ? 'ok' : 'degraded'
    };
  }

  private async checkDatabase() {
    await this.prisma.$queryRaw`SELECT 1`;
    return true;
  }

  private async checkRedis() {
    await this.redis.ping();
    return true;
  }

  private async checkMemory() {
    const used = process.memoryUsage();
    const threshold = 500 * 1024 * 1024; // 500MB
    
    if (used.heapUsed > threshold) {
      throw new Error('Memory usage too high');
    }
    
    return true;
  }
}
```

### 🧪 Testing Strategies

#### A. Unit Testing
```typescript
describe('AuthService', () => {
  let service: AuthService;
  let prismaService: jest.Mocked<PrismaService>;
  let redisService: jest.Mocked<RedisService>;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: PrismaService,
          useValue: createMockPrismaService()
        },
        {
          provide: RedisService,
          useValue: createMockRedisService()
        }
      ]
    }).compile();

    service = module.get<AuthService>(AuthService);
    prismaService = module.get(PrismaService);
    redisService = module.get(RedisService);
  });

  describe('login', () => {
    it('should successfully login user', async () => {
      // Arrange
      const loginDto = { login: 'test@example.com', password: 'password' };
      const mockUser = { id: '1', email: 'test@example.com', singleDevice: false };
      
      prismaService.user.findFirst.mockResolvedValue(mockUser);
      jest.spyOn(service, 'validatePassword').mockResolvedValue(true);

      // Act
      const result = await service.login(loginDto, mockRequest);

      // Assert
      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('user');
      expect(prismaService.user.findFirst).toHaveBeenCalledWith({
        where: {
          OR: [
            { email: loginDto.login },
            { username: loginDto.login }
          ]
        }
      });
    });

    it('should throw error for invalid credentials', async () => {
      // Arrange
      prismaService.user.findFirst.mockResolvedValue(null);

      // Act & Assert
      await expect(service.login(loginDto, mockRequest))
        .rejects.toThrow(UnauthorizedException);
    });
  });
});
```

#### B. Integration Testing
```typescript
describe('Auth Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = module.createNestApplication();
    await app.init();
    
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await app.close();
  });

  beforeEach(async () => {
    // Clean database before each test
    await prisma.userSession.deleteMany();
    await prisma.user.deleteMany();
  });

  it('should complete full authentication flow', async () => {
    // 1. Register user
    const registerResponse = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'test@example.com',
        username: 'testuser',
        password: 'Password123!',
        firstName: 'Test',
        lastName: 'User'
      })
      .expect(201);

    // 2. Login user
    const loginResponse = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        login: 'test@example.com',
        password: 'Password123!'
      })
      .expect(200);

    expect(loginResponse.body.data).toHaveProperty('accessToken');

    // 3. Access protected route
    const profileResponse = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${loginResponse.body.data.accessToken}`)
      .expect(200);

    expect(profileResponse.body.data.email).toBe('test@example.com');
  });
});
```

Với những giải thích chi tiết này, bạn đã có cái nhìn toàn diện về cách hoạt động của hệ thống authentication từ tầng database đến API layer! 🚀
