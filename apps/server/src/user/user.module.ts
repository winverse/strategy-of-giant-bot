import { Module } from '@nestjs/common';
import { ConfigModule } from '#config/config.module';
import { DatabaseModule } from '#database/database.module';
import { GoogleClient } from '#user/google.client';
import { UserController } from '#user/user.controller';
import { UserRepository } from '#user/user.repository';
import { UserService } from '#user/user.service';

@Module({
  imports: [ConfigModule, DatabaseModule],
  providers: [UserService, UserRepository, GoogleClient],
  controllers: [UserController],
})
export class UserModule {}
