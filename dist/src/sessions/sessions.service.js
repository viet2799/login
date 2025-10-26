"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SessionsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../common/prisma.service");
const redis_service_1 = require("../common/redis.service");
const config_1 = require("@nestjs/config");
const jwt_1 = require("@nestjs/jwt");
const uuid_1 = require("uuid");
let SessionsService = class SessionsService {
    prisma;
    redis;
    configService;
    jwtService;
    constructor(prisma, redis, configService, jwtService) {
        this.prisma = prisma;
        this.redis = redis;
        this.configService = configService;
        this.jwtService = jwtService;
    }
    async createSession(userId, deviceInfo, singleDevice = false) {
        if (singleDevice) {
            await this.terminateAllUserSessions(userId);
        }
        const sessionId = (0, uuid_1.v4)();
        const accessToken = this.generateAccessToken(userId, sessionId);
        const refreshToken = this.generateRefreshToken(userId, sessionId);
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + 7);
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
        const sessionKey = `session:${accessToken}`;
        const sessionValue = JSON.stringify({
            userId,
            sessionId,
            deviceId: deviceInfo.deviceId,
        });
        await this.redis.setex(sessionKey, 15 * 60, sessionValue);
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
    async validateSession(accessToken) {
        const sessionKey = `session:${accessToken}`;
        const sessionData = await this.redis.get(sessionKey);
        if (!sessionData) {
            return null;
        }
        const { userId, sessionId } = JSON.parse(sessionData);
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
            await this.redis.del(sessionKey);
            return null;
        }
        await this.updateLastActivity(sessionId);
        return {
            userId: session.userId,
            sessionId: session.id,
            user: session.user,
            deviceId: session.deviceId,
        };
    }
    async refreshSession(refreshToken) {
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
        const newAccessToken = this.generateAccessToken(session.userId, session.id);
        const newRefreshToken = this.generateRefreshToken(session.userId, session.id);
        await this.prisma.userSession.update({
            where: { id: session.id },
            data: {
                accessToken: newAccessToken,
                refreshToken: newRefreshToken,
                lastActivity: new Date(),
            },
        });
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
    async terminateSession(userId, sessionId, deviceId) {
        const whereClause = { userId, isActive: true };
        if (sessionId) {
            whereClause.id = sessionId;
        }
        else if (deviceId) {
            whereClause.deviceId = deviceId;
        }
        const sessions = await this.prisma.userSession.findMany({
            where: whereClause,
            select: { id: true, accessToken: true },
        });
        if (sessions.length === 0) {
            return;
        }
        await this.prisma.userSession.updateMany({
            where: whereClause,
            data: { isActive: false },
        });
        for (const session of sessions) {
            const sessionKey = `session:${session.accessToken}`;
            await this.redis.del(sessionKey);
            await this.redis.srem(`user_sessions:${userId}`, session.id);
        }
    }
    async terminateAllUserSessions(userId) {
        const sessions = await this.prisma.userSession.findMany({
            where: { userId, isActive: true },
            select: { id: true, accessToken: true },
        });
        if (sessions.length === 0) {
            return;
        }
        await this.prisma.userSession.updateMany({
            where: { userId, isActive: true },
            data: { isActive: false },
        });
        for (const session of sessions) {
            const sessionKey = `session:${session.accessToken}`;
            await this.redis.del(sessionKey);
        }
        await this.redis.del(`user_sessions:${userId}`);
    }
    async getUserSessions(userId) {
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
    generateAccessToken(userId, sessionId) {
        return this.jwtService.sign({ userId, sessionId, type: 'access' }, {
            secret: this.configService.get('jwt.secret'),
            expiresIn: this.configService.get('jwt.expirationTime'),
        });
    }
    generateRefreshToken(userId, sessionId) {
        return this.jwtService.sign({ userId, sessionId, type: 'refresh' }, {
            secret: this.configService.get('jwt.refreshSecret'),
            expiresIn: this.configService.get('jwt.refreshExpirationTime'),
        });
    }
    async updateLastActivity(sessionId) {
        await this.prisma.userSession.update({
            where: { id: sessionId },
            data: { lastActivity: new Date() },
        });
    }
    async cleanupExpiredSessions() {
        const expiredSessions = await this.prisma.userSession.findMany({
            where: {
                OR: [{ expiresAt: { lt: new Date() } }, { isActive: false }],
            },
            select: { id: true, accessToken: true, userId: true },
        });
        if (expiredSessions.length === 0) {
            return;
        }
        await this.prisma.userSession.deleteMany({
            where: {
                OR: [{ expiresAt: { lt: new Date() } }, { isActive: false }],
            },
        });
        for (const session of expiredSessions) {
            const sessionKey = `session:${session.accessToken}`;
            await this.redis.del(sessionKey);
            await this.redis.srem(`user_sessions:${session.userId}`, session.id);
        }
    }
};
exports.SessionsService = SessionsService;
exports.SessionsService = SessionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        redis_service_1.RedisService,
        config_1.ConfigService,
        jwt_1.JwtService])
], SessionsService);
//# sourceMappingURL=sessions.service.js.map