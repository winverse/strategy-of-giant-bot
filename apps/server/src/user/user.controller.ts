import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { UserService } from '#user/user.service';

// Called by the web server, which keeps the session token in a cookie the
// page's own scripts cannot read
@Controller({ version: ['1'] })
export class UserController {
  constructor(private readonly userService: UserService) {}
  @Post('/sign-in/google/start')
  @HttpCode(200)
  startSignIn() {
    return this.userService.startSignIn();
  }

  @Post('/sign-in/google/finish')
  @HttpCode(200)
  async finishSignIn(@Body() body?: { code?: unknown; verifier?: unknown }) {
    return await this.userService.finishSignIn(body?.code, body?.verifier);
  }

  @Delete('/session')
  @HttpCode(204)
  async signOut(@Headers('authorization') authorization?: string) {
    await this.userService.signOut(authorization);
  }

  @Get('/me')
  async getMe(@Headers('authorization') authorization?: string) {
    return await this.userService.getMe(authorization);
  }

  @Delete('/me')
  @HttpCode(204)
  async deleteAccount(@Headers('authorization') authorization?: string) {
    await this.userService.deleteAccount(authorization);
  }

  @Put('/me/watched/:name')
  @HttpCode(204)
  async watch(
    @Param('name') name: string,
    @Headers('authorization') authorization?: string,
  ) {
    await this.userService.watch(authorization, name);
  }

  @Delete('/me/watched/:name')
  @HttpCode(204)
  async unwatch(
    @Param('name') name: string,
    @Headers('authorization') authorization?: string,
  ) {
    await this.userService.unwatch(authorization, name);
  }
}
