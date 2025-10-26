import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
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
export declare class SessionsService {
    private prisma;
    private redis;
    private configService;
    private jwtService;
    constructor(prisma: PrismaService, redis: RedisService, configService: ConfigService, jwtService: JwtService);
    createSession(userId: string, deviceInfo: DeviceInfo, singleDevice?: boolean): Promise<SessionData>;
    validateSession(accessToken: string): Promise<any>;
    refreshSession(refreshToken: string): Promise<SessionData | null>;
    terminateSession(userId: string, sessionId?: string, deviceId?: string): Promise<void>;
    terminateAllUserSessions(userId: string): Promise<void>;
    getUserSessions(userId: string): Promise<{
        id: string;
        deviceId: string;
        deviceName: string | null;
        deviceType: string | null;
        browserName: string | null;
        osName: string | null;
        ipAddress: string | null;
        lastActivity: Date;
        country: string | null;
        city: string | null;
        createdAt: Date;
    }[]>;
    private generateAccessToken;
    private generateRefreshToken;
    private updateLastActivity;
    cleanupExpiredSessions(): Promise<void>;
}
