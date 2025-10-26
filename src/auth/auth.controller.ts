import {
  Controller,
  Post,
  Body,
  Req,
  Get,
  Delete,
  Param,
  Put,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Request } from 'express';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import {
  RegisterDto,
  LoginDto,
  RefreshTokenDto,
  LogoutDto,
  ChangePasswordDto,
  UpdateDeviceModeDto,
} from './dto/auth.dto';
import { DeviceInfo } from '../sessions/sessions.service';
import { v4 as uuidv4 } from 'uuid';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto, @Req() req: Request) {
    const deviceInfo = this.extractDeviceInfo(req);
    return this.authService.register(registerDto, deviceInfo);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto, @Req() req: Request) {
    const deviceInfo = this.extractDeviceInfo(req);
    return this.authService.login(loginDto, deviceInfo);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshToken(@Body() refreshTokenDto: RefreshTokenDto) {
    return this.authService.refreshToken(refreshTokenDto);
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@Body() logoutDto: LogoutDto, @Req() req: any) {
    const userId = req.user.userId;
    return this.authService.logout(userId, logoutDto);
  }

  @Put('change-password')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Body() changePasswordDto: ChangePasswordDto,
    @Req() req: any,
  ) {
    const userId = req.user.userId;
    return this.authService.changePassword(userId, changePasswordDto);
  }

  @Put('device-mode')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async updateDeviceMode(
    @Body() updateDeviceModeDto: UpdateDeviceModeDto,
    @Req() req: any,
  ) {
    const userId = req.user.userId;
    return this.authService.updateDeviceMode(userId, updateDeviceModeDto);
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  async getUserSessions(@Req() req: any) {
    const userId = req.user.userId;
    return this.authService.getUserSessions(userId);
  }

  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async terminateSession(
    @Param('sessionId') sessionId: string,
    @Req() req: any,
  ) {
    const userId = req.user.userId;
    return this.authService.terminateSession(userId, sessionId);
  }

  @Get('login-attempts')
  @UseGuards(JwtAuthGuard)
  async getLoginAttempts(@Req() req: any) {
    const email = req.user.email;
    return this.authService.getLoginAttempts(email);
  }

  @Get('profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Req() req: any) {
    return {
      user: req.user,
      session: {
        sessionId: req.sessionId,
        deviceId: req.deviceId,
      },
    };
  }

  private extractDeviceInfo(req: Request): DeviceInfo {
    const userAgent = req.headers['user-agent'] || '';
    const ip = req.ip || req.connection.remoteAddress || '';

    // Generate unique device ID based on user agent and other factors
    const deviceId = uuidv4(); // In production, you might want to use a more sophisticated approach

    // Parse user agent to extract device info (simplified)
    const deviceInfo: DeviceInfo = {
      deviceId,
      ipAddress: ip,
      userAgent,
      deviceName: this.extractDeviceName(userAgent),
      deviceType: this.extractDeviceType(userAgent),
      browserName: this.extractBrowserName(userAgent),
      osName: this.extractOSName(userAgent),
    };

    return deviceInfo;
  }

  private extractDeviceName(userAgent: string): string {
    // Simplified device name extraction
    if (userAgent.includes('iPhone')) return 'iPhone';
    if (userAgent.includes('iPad')) return 'iPad';
    if (userAgent.includes('Android')) return 'Android Device';
    if (userAgent.includes('Windows')) return 'Windows PC';
    if (userAgent.includes('Macintosh')) return 'Mac';
    return 'Unknown Device';
  }

  private extractDeviceType(userAgent: string): string {
    if (userAgent.includes('Mobile') || userAgent.includes('iPhone'))
      return 'mobile';
    if (userAgent.includes('Tablet') || userAgent.includes('iPad'))
      return 'tablet';
    return 'desktop';
  }

  private extractBrowserName(userAgent: string): string {
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    return 'Unknown Browser';
  }

  private extractOSName(userAgent: string): string {
    if (userAgent.includes('Windows')) return 'Windows';
    if (userAgent.includes('Macintosh')) return 'macOS';
    if (userAgent.includes('Linux')) return 'Linux';
    if (userAgent.includes('iPhone OS') || userAgent.includes('iOS'))
      return 'iOS';
    if (userAgent.includes('Android')) return 'Android';
    return 'Unknown OS';
  }
}
