import { Module } from '@nestjs/common';
import { SessionsService } from './sessions.service';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';

@Module({
  imports: [JwtModule.register({}), ConfigModule],
  providers: [SessionsService, PrismaService, RedisService],
  exports: [SessionsService],
})
export class SessionsModule {}
