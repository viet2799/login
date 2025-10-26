import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { SessionsService, DeviceInfo } from '../sessions/sessions.service';
import { PrismaService } from '../common/prisma.service';
import {
  RegisterDto,
  LoginDto,
  RefreshTokenDto,
  LogoutDto,
  ChangePasswordDto,
  UpdateDeviceModeDto,
} from './dto/auth.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private sessionsService: SessionsService,
    private prisma: PrismaService,
  ) {}

  async register(registerDto: RegisterDto, deviceInfo: DeviceInfo) {
    try {
      // Create user
      const user = await this.usersService.create({
        email: registerDto.email,
        username: registerDto.username,
        password: registerDto.password,
        firstName: registerDto.firstName,
        lastName: registerDto.lastName,
        singleDevice: registerDto.singleDevice || false,
      });

      // Create initial session
      const session = await this.sessionsService.createSession(
        user.id,
        deviceInfo,
        user.singleDevice,
      );

      return {
        user,
        session: {
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          expiresAt: session.expiresAt,
        },
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      throw new BadRequestException('Registration failed');
    }
  }

  async login(loginDto: LoginDto, deviceInfo: DeviceInfo) {
    try {
      // Find user by email or username
      const user = await this.usersService.findByLogin(loginDto.login);

      // Validate password
      const isPasswordValid = await this.usersService.validatePassword(
        loginDto.password,
        user.password,
      );

      if (!isPasswordValid) {
        // Log failed login attempt
        await this.logLoginAttempt(
          loginDto.login,
          deviceInfo.ipAddress || '',
          deviceInfo.userAgent || '',
          false,
          'Invalid password',
        );
        throw new UnauthorizedException('Invalid credentials');
      }

      // For single device mode, terminate all existing sessions
      if (user.singleDevice) {
        await this.sessionsService.terminateAllUserSessions(user.id);
      }

      // Create new session
      const session = await this.sessionsService.createSession(
        user.id,
        deviceInfo,
        user.singleDevice,
      );

      // Log successful login
      await this.logLoginAttempt(
        loginDto.login,
        deviceInfo.ipAddress || '',
        deviceInfo.userAgent || '',
        true,
      );

      // Return user without password
      const { password, ...userWithoutPassword } = user;

      return {
        user: userWithoutPassword,
        session: {
          accessToken: session.accessToken,
          refreshToken: session.refreshToken,
          expiresAt: session.expiresAt,
        },
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new BadRequestException('Login failed');
    }
  }

  async refreshToken(refreshTokenDto: RefreshTokenDto) {
    const session = await this.sessionsService.refreshSession(
      refreshTokenDto.refreshToken,
    );

    if (!session) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      expiresAt: session.expiresAt,
    };
  }

  async logout(userId: string, logoutDto: LogoutDto) {
    if (logoutDto.logoutAllDevices) {
      await this.sessionsService.terminateAllUserSessions(userId);
    } else {
      await this.sessionsService.terminateSession(
        userId,
        undefined,
        logoutDto.deviceId,
      );
    }

    return { message: 'Logged out successfully' };
  }

  async changePassword(userId: string, changePasswordDto: ChangePasswordDto) {
    // Get user
    const user = await this.usersService.findByLogin(userId);

    // Validate current password
    const isCurrentPasswordValid = await this.usersService.validatePassword(
      changePasswordDto.currentPassword,
      user.password,
    );

    if (!isCurrentPasswordValid) {
      throw new BadRequestException('Current password is incorrect');
    }

    // Update password
    await this.usersService.updatePassword(
      userId,
      changePasswordDto.newPassword,
    );

    // Optionally, logout all devices after password change
    await this.sessionsService.terminateAllUserSessions(userId);

    return { message: 'Password changed successfully' };
  }

  async updateDeviceMode(
    userId: string,
    updateDeviceModeDto: UpdateDeviceModeDto,
  ) {
    const user = await this.usersService.updateDeviceMode(
      userId,
      updateDeviceModeDto.singleDevice,
    );

    // If switching to single device mode, terminate all but current session
    if (updateDeviceModeDto.singleDevice) {
      await this.sessionsService.terminateAllUserSessions(userId);
    }

    return {
      message: 'Device mode updated successfully',
      singleDevice: user.singleDevice,
    };
  }

  async getUserSessions(userId: string) {
    return this.sessionsService.getUserSessions(userId);
  }

  async terminateSession(userId: string, sessionId: string) {
    await this.sessionsService.terminateSession(userId, sessionId);
    return { message: 'Session terminated successfully' };
  }

  private async logLoginAttempt(
    email: string,
    ipAddress: string,
    userAgent: string,
    success: boolean,
    failureReason?: string,
  ): Promise<void> {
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
    } catch (error) {
      // Log error but don't fail the main operation
      console.error('Failed to log login attempt:', error);
    }
  }

  async getLoginAttempts(email?: string, limit: number = 10) {
    const where = email ? { email } : {};

    return this.prisma.loginAttempt.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }
}
