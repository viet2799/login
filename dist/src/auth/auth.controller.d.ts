import { Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto, LoginDto, RefreshTokenDto, LogoutDto, ChangePasswordDto, UpdateDeviceModeDto } from './dto/auth.dto';
export declare class AuthController {
    private authService;
    constructor(authService: AuthService);
    register(registerDto: RegisterDto, req: Request): Promise<{
        user: import("../users/entities/user.entity").User;
        session: {
            accessToken: string;
            refreshToken: string;
            expiresAt: Date;
        };
    }>;
    login(loginDto: LoginDto, req: Request): Promise<{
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
    logout(logoutDto: LogoutDto, req: any): Promise<{
        message: string;
    }>;
    changePassword(changePasswordDto: ChangePasswordDto, req: any): Promise<{
        message: string;
    }>;
    updateDeviceMode(updateDeviceModeDto: UpdateDeviceModeDto, req: any): Promise<{
        message: string;
        singleDevice: boolean;
    }>;
    getUserSessions(req: any): Promise<{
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
    terminateSession(sessionId: string, req: any): Promise<{
        message: string;
    }>;
    getLoginAttempts(req: any): Promise<{
        id: string;
        ipAddress: string;
        userAgent: string | null;
        createdAt: Date;
        email: string;
        success: boolean;
        failureReason: string | null;
    }[]>;
    getProfile(req: any): Promise<{
        user: any;
        session: {
            sessionId: any;
            deviceId: any;
        };
    }>;
    private extractDeviceInfo;
    private extractDeviceName;
    private extractDeviceType;
    private extractBrowserName;
    private extractOSName;
}
