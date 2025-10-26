import { CanActivate, ExecutionContext } from '@nestjs/common';
import { SessionsService } from '../../sessions/sessions.service';
export declare class JwtAuthGuard implements CanActivate {
    private sessionsService;
    constructor(sessionsService: SessionsService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
