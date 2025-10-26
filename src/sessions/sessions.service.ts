import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { v4 as uuidv4 } from 'uuid';

export interface DeviceInfo {
  deviceId: string;
  deviceName?: string;
  deviceType?: string;
  browserName?: string;
  browserVersion?: string;
  osName?: string;
  osVersion?: string;
  ipAddress?: string;
  userAgent?: string;
  country?: string;
  city?: string;
}

export interface SessionData {
  userId: string;
  sessionId: string;
  deviceInfo: DeviceInfo;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

@Injectable()
export class SessionsService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private configService: ConfigService,
    private jwtService: JwtService,
  ) {}

  async createSession(
    userId: string,
    deviceInfo: DeviceInfo,
    singleDevice: boolean = false,
  ): Promise<SessionData> {
    // If single device mode, terminate all existing sessions
    if (singleDevice) {
      await this.terminateAllUserSessions(userId);
    }

    // Generate tokens
    const sessionId = uuidv4();
    const accessToken = this.generateAccessToken(userId, sessionId);
    const refreshToken = this.generateRefreshToken(userId, sessionId);

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days

    // Save session in database
    await this.prisma.userSession.create({
      data: {
        id: sessionId,
        userId,
        deviceId: deviceInfo.deviceId,
        deviceName: deviceInfo.deviceName,
        deviceType: deviceInfo.deviceType,
        browserName: deviceInfo.browserName,
        browserVersion: deviceInfo.browserVersion,
        osName: deviceInfo.osName,
        osVersion: deviceInfo.osVersion,
        ipAddress: deviceInfo.ipAddress,
        userAgent: deviceInfo.userAgent,
        country: deviceInfo.country,
        city: deviceInfo.city,
        accessToken,
        refreshToken,
        expiresAt,
      },
    });

    // Save session in Redis for fast lookup
    const sessionKey = `session:${accessToken}`;
    const sessionValue = JSON.stringify({
      userId,
      sessionId,
      deviceId: deviceInfo.deviceId,
    });

    // Set session timeout (15 minutes)
    await this.redis.setex(sessionKey, 15 * 60, sessionValue);

    // Track active sessions per user
    await this.redis.sadd(`user_sessions:${userId}`, sessionId);

    return {
      userId,
      sessionId,
      deviceInfo,
      accessToken,
      refreshToken,
      expiresAt,
    };
  }

  async validateSession(accessToken: string): Promise<any> {
    // Check Redis first for fast lookup
    const sessionKey = `session:${accessToken}`;
    const sessionData = await this.redis.get(sessionKey);

    if (!sessionData) {
      return null;
    }

    const { userId, sessionId } = JSON.parse(sessionData);

    // Verify session exists in database and is active
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        accessToken,
        isActive: true,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!session) {
      // Remove from Redis if session doesn't exist in DB
      await this.redis.del(sessionKey);
      return null;
    }

    // Update last activity
    await this.updateLastActivity(sessionId);

    return {
      userId: session.userId,
      sessionId: session.id,
      user: session.user,
      deviceId: session.deviceId,
    };
  }

  async refreshSession(refreshToken: string): Promise<SessionData | null> {
    const session = await this.prisma.userSession.findFirst({
      where: {
        refreshToken,
        isActive: true,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    if (!session) {
      return null;
    }

    // Generate new tokens
    const newAccessToken = this.generateAccessToken(session.userId, session.id);
    const newRefreshToken = this.generateRefreshToken(
      session.userId,
      session.id,
    );

    // Update session with new tokens
    await this.prisma.userSession.update({
      where: { id: session.id },
      data: {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
        lastActivity: new Date(),
      },
    });

    // Update Redis
    const oldSessionKey = `session:${session.accessToken}`;
    const newSessionKey = `session:${newAccessToken}`;

    await this.redis.del(oldSessionKey);
    const sessionValue = JSON.stringify({
      userId: session.userId,
      sessionId: session.id,
      deviceId: session.deviceId,
    });
    await this.redis.setex(newSessionKey, 15 * 60, sessionValue);

    return {
      userId: session.userId,
      sessionId: session.id,
      deviceInfo: {
        deviceId: session.deviceId,
        deviceName: session.deviceName,
        deviceType: session.deviceType,
        browserName: session.browserName,
        browserVersion: session.browserVersion,
        osName: session.osName,
        osVersion: session.osVersion,
        ipAddress: session.ipAddress,
        userAgent: session.userAgent,
        country: session.country,
        city: session.city,
      },
      accessToken: newAccessToken,
      refreshToken: newRefreshToken,
      expiresAt: session.expiresAt,
    };
  }

  async terminateSession(
    userId: string,
    sessionId?: string,
    deviceId?: string,
  ): Promise<void> {
    const whereClause: any = { userId, isActive: true };

    if (sessionId) {
      whereClause.id = sessionId;
    } else if (deviceId) {
      whereClause.deviceId = deviceId;
    }

    const sessions = await this.prisma.userSession.findMany({
      where: whereClause,
      select: { id: true, accessToken: true },
    });

    if (sessions.length === 0) {
      return;
    }

    // Deactivate sessions in database
    await this.prisma.userSession.updateMany({
      where: whereClause,
      data: { isActive: false },
    });

    // Remove from Redis
    for (const session of sessions) {
      const sessionKey = `session:${session.accessToken}`;
      await this.redis.del(sessionKey);
      await this.redis.srem(`user_sessions:${userId}`, session.id);
    }
  }

  async terminateAllUserSessions(userId: string): Promise<void> {
    const sessions = await this.prisma.userSession.findMany({
      where: { userId, isActive: true },
      select: { id: true, accessToken: true },
    });

    if (sessions.length === 0) {
      return;
    }

    // Deactivate all user sessions
    await this.prisma.userSession.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    // Remove from Redis
    for (const session of sessions) {
      const sessionKey = `session:${session.accessToken}`;
      await this.redis.del(sessionKey);
    }

    // Clear user sessions set
    await this.redis.del(`user_sessions:${userId}`);
  }

  async getUserSessions(userId: string) {
    return this.prisma.userSession.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        deviceId: true,
        deviceName: true,
        deviceType: true,
        browserName: true,
        osName: true,
        ipAddress: true,
        country: true,
        city: true,
        lastActivity: true,
        createdAt: true,
      },
      orderBy: { lastActivity: 'desc' },
    });
  }

  private generateAccessToken(userId: string, sessionId: string): string {
    return this.jwtService.sign(
      { userId, sessionId, type: 'access' },
      {
        secret: this.configService.get('jwt.secret'),
        expiresIn: this.configService.get('jwt.expirationTime'),
      },
    );
  }

  private generateRefreshToken(userId: string, sessionId: string): string {
    return this.jwtService.sign(
      { userId, sessionId, type: 'refresh' },
      {
        secret: this.configService.get('jwt.refreshSecret'),
        expiresIn: this.configService.get('jwt.refreshExpirationTime'),
      },
    );
  }

  private async updateLastActivity(sessionId: string): Promise<void> {
    await this.prisma.userSession.update({
      where: { id: sessionId },
      data: { lastActivity: new Date() },
    });
  }

  async cleanupExpiredSessions(): Promise<void> {
    const expiredSessions = await this.prisma.userSession.findMany({
      where: {
        OR: [{ expiresAt: { lt: new Date() } }, { isActive: false }],
      },
      select: { id: true, accessToken: true, userId: true },
    });

    if (expiredSessions.length === 0) {
      return;
    }

    // Remove expired sessions from database
    await this.prisma.userSession.deleteMany({
      where: {
        OR: [{ expiresAt: { lt: new Date() } }, { isActive: false }],
      },
    });

    // Remove from Redis
    for (const session of expiredSessions) {
      const sessionKey = `session:${session.accessToken}`;
      await this.redis.del(sessionKey);
      await this.redis.srem(`user_sessions:${session.userId}`, session.id);
    }
  }
}
