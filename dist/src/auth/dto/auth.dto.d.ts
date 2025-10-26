export declare class RegisterDto {
    email: string;
    username: string;
    password: string;
    firstName?: string;
    lastName?: string;
    singleDevice?: boolean;
}
export declare class LoginDto {
    login: string;
    password: string;
    deviceName?: string;
    deviceType?: string;
}
export declare class RefreshTokenDto {
    refreshToken: string;
    deviceId?: string;
}
export declare class LogoutDto {
    deviceId?: string;
    logoutAllDevices?: boolean;
}
export declare class ChangePasswordDto {
    currentPassword: string;
    newPassword: string;
}
export declare class UpdateDeviceModeDto {
    singleDevice: boolean;
}
