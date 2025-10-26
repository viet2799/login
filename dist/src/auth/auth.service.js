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
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const users_service_1 = require("../users/users.service");
const sessions_service_1 = require("../sessions/sessions.service");
const prisma_service_1 = require("../common/prisma.service");
let AuthService = class AuthService {
    usersService;
    sessionsService;
    prisma;
    constructor(usersService, sessionsService, prisma) {
        this.usersService = usersService;
        this.sessionsService = sessionsService;
        this.prisma = prisma;
    }
    async register(registerDto, deviceInfo) {
        try {
            const user = await this.usersService.create({
                email: registerDto.email,
                username: registerDto.username,
                password: registerDto.password,
                firstName: registerDto.firstName,
                lastName: registerDto.lastName,
                singleDevice: registerDto.singleDevice || false,
            });
            const session = await this.sessionsService.createSession(user.id, deviceInfo, user.singleDevice);
            return {
                user,
                session: {
                    accessToken: session.accessToken,
                    refreshToken: session.refreshToken,
                    expiresAt: session.expiresAt,
                },
            };
        }
        catch (error) {
            if (error instanceof common_1.ConflictException) {
                throw error;
            }
            throw new common_1.BadRequestException('Registration failed');
        }
    }
    async login(loginDto, deviceInfo) {
        try {
            const user = await this.usersService.findByLogin(loginDto.login);
            const isPasswordValid = await this.usersService.validatePassword(loginDto.password, user.password);
            if (!isPasswordValid) {
                await this.logLoginAttempt(loginDto.login, deviceInfo.ipAddress || '', deviceInfo.userAgent || '', false, 'Invalid password');
                throw new common_1.UnauthorizedException('Invalid credentials');
            }
            if (user.singleDevice) {
                await this.sessionsService.terminateAllUserSessions(user.id);
            }
            const session = await this.sessionsService.createSession(user.id, deviceInfo, user.singleDevice);
            await this.logLoginAttempt(loginDto.login, deviceInfo.ipAddress || '', deviceInfo.userAgent || '', true);
            const { password, ...userWithoutPassword } = user;
            return {
                user: userWithoutPassword,
                session: {
                    accessToken: session.accessToken,
                    refreshToken: session.refreshToken,
                    expiresAt: session.expiresAt,
                },
            };
        }
        catch (error) {
            if (error instanceof common_1.UnauthorizedException) {
                throw error;
            }
            throw new common_1.BadRequestException('Login failed');
        }
    }
    async refreshToken(refreshTokenDto) {
        const session = await this.sessionsService.refreshSession(refreshTokenDto.refreshToken);
        if (!session) {
            throw new common_1.UnauthorizedException('Invalid refresh token');
        }
        return {
            accessToken: session.accessToken,
            refreshToken: session.refreshToken,
            expiresAt: session.expiresAt,
        };
    }
    async logout(userId, logoutDto) {
        if (logoutDto.logoutAllDevices) {
            await this.sessionsService.terminateAllUserSessions(userId);
        }
        else {
            await this.sessionsService.terminateSession(userId, undefined, logoutDto.deviceId);
        }
        return { message: 'Logged out successfully' };
    }
    async changePassword(userId, changePasswordDto) {
        const user = await this.usersService.findByLogin(userId);
        const isCurrentPasswordValid = await this.usersService.validatePassword(changePasswordDto.currentPassword, user.password);
        if (!isCurrentPasswordValid) {
            throw new common_1.BadRequestException('Current password is incorrect');
        }
        await this.usersService.updatePassword(userId, changePasswordDto.newPassword);
        await this.sessionsService.terminateAllUserSessions(userId);
        return { message: 'Password changed successfully' };
    }
    async updateDeviceMode(userId, updateDeviceModeDto) {
        const user = await this.usersService.updateDeviceMode(userId, updateDeviceModeDto.singleDevice);
        if (updateDeviceModeDto.singleDevice) {
            await this.sessionsService.terminateAllUserSessions(userId);
        }
        return {
            message: 'Device mode updated successfully',
            singleDevice: user.singleDevice,
        };
    }
    async getUserSessions(userId) {
        return this.sessionsService.getUserSessions(userId);
    }
    async terminateSession(userId, sessionId) {
        await this.sessionsService.terminateSession(userId, sessionId);
        return { message: 'Session terminated successfully' };
    }
    async logLoginAttempt(email, ipAddress, userAgent, success, failureReason) {
        try {
            await this.prisma.loginAttempt.create({
                data: {
                    email,
                    ipAddress,
                    userAgent,
                    success,
                    failureReason,
                },
            });
        }
        catch (error) {
            console.error('Failed to log login attempt:', error);
        }
    }
    async getLoginAttempts(email, limit = 10) {
        const where = email ? { email } : {};
        return this.prisma.loginAttempt.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [users_service_1.UsersService,
        sessions_service_1.SessionsService,
        prisma_service_1.PrismaService])
], AuthService);
//# sourceMappingURL=auth.service.js.map