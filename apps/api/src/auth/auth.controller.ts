import { Body, Controller, Get, NotFoundException, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { JwtAuthGuard } from './jwt.guard';
import { AuthService } from './auth.service';

class DemoLoginDto {
  @IsEmail()
  email!: string;
}

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

class MfaVerifyDto {
  @IsString()
  mfaToken!: string;

  @IsString()
  code!: string;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('demo-login')
  demoLogin(@Body() dto: DemoLoginDto) {
    // Short-circuit so the endpoint is invisible (404) when demo login is disabled.
    if (!this.auth.isDemoLoginAvailable()) {
      throw new NotFoundException();
    }
    return this.auth.issueDemoToken(dto.email);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password);
  }

  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('mfa/verify')
  verifyMfa(@Body() dto: MfaVerifyDto) {
    return this.auth.verifyMfa(dto.mfaToken, dto.code);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  me(@Req() request: { user: { sub: string } }) {
    return this.auth.profile(request.user.sub);
  }
}
