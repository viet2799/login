import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { SessionsService } from '../../sessions/sessions.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private sessionsService: SessionsService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('No token provided');
    }

    const token = authHeader.substring(7);

    try {
      const session = await this.sessionsService.validateSession(token);

      if (!session) {
        throw new UnauthorizedException('Invalid or expired token');
      }

      // Attach user and session info to request
      request.user = session.user;
      request.userId = session.userId;
      request.sessionId = session.sessionId;
      request.deviceId = session.deviceId;

      return true;
    } catch (error) {
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}
