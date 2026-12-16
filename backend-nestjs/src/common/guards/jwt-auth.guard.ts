import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers['authorization'];
    const token =
      (typeof authHeader === 'string' && authHeader.split(' ')[1]) ||
      (request.query?.token as string | undefined);

    if (!token) {
      throw new UnauthorizedException('Access token required. Please log in.');
    }

    try {
      const secret =
        process.env.JWT_SECRET || 'evernest_realty_crm_secret_key_2026';
      const decoded = jwt.verify(token, secret) as { id: string };
      const user = await this.prisma.user.findUnique({
        where: { id: decoded.id },
      });

      if (!user) {
        throw new UnauthorizedException('User account no longer exists.');
      }

      request.user = user;
      return true;
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException(
        'Invalid or expired access token. Please log in again.',
      );
    }
  }
}

