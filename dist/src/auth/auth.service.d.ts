import { UsersService } from '../users/users.service';
import { SessionsService, DeviceInfo } from '../sessions/sessions.service';
import { PrismaService } from '../common/prisma.service';
import { RegisterDto, LoginDto, RefreshTokenDto, LogoutDto, ChangePasswordDto, UpdateDeviceModeDto } from './dto/auth.dto';
export declare class AuthService {
    private usersService;
    private sessionsService;
    private prisma;
    constructor(usersService: UsersService, sessionsService: SessionsService, prisma: PrismaService);
    register(registerDto: RegisterDto, deviceInfo: DeviceInfo): Promise<{
        user: import("../users/entities/user.entity").User;
        session: {
            accessToken: string;
            refreshToken: string;
            expiresAt: Date;
        };
    }>;
    login(loginDto: LoginDto, deviceInfo: DeviceInfo): Promise<{
        user: any;
        session: {
            accessToken: string;
            refreshToken: string;
            expiresAt: Date;
        };
    }>;
    refreshToken(refreshTokenDto: RefreshTokenDto): Promise<{
        accessToken: string;
        refreshToken: string;
        expiresAt: Date;
    }>;
    logout(userId: string, logoutDto: LogoutDto): Promise<{
        message: string;
    }>;
    changePassword(userId: string, changePasswordDto: ChangePasswordDto): Promise<{
        message: string;
    }>;
    updateDeviceMode(userId: string, updateDeviceModeDto: UpdateDeviceModeDto): Promise<{
        message: string;
        singleDevice: boolean;
    }>;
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
    terminateSession(userId: string, sessionId: string): Promise<{
        message: string;
    }>;
    private logLoginAttempt;
    getLoginAttempts(email?: string, limit?: number): Promise<{
        id: string;
        ipAddress: string;
        userAgent: string | null;
        createdAt: Date;
        email: string;
        success: boolean;
        failureReason: string | null;
    }[]>;
}
