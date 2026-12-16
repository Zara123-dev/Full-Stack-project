import {
  Injectable,
  BadRequestException,
  NotFoundException,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from './email.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly emailService: EmailService,
  ) {}

  async register(dto: RegisterDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      throw new BadRequestException(
        'A user account with this email already exists.',
      );
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: 'SALES_REPRESENTATIVE',
        phone: dto.phone ? dto.phone.trim() : null,
      },
    });

    const secret =
      process.env.JWT_SECRET || 'evernest_realty_crm_secret_key_2026';
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      secret,
      { expiresIn: '7d' },
    );

    return {
      success: true,
      message: 'Account registered successfully.',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone,
      },
    };
  }

  async login(dto: LoginDto) {
    const { email, password, role } = dto;

    if (!role || !['ADMIN', 'SALES_REPRESENTATIVE'].includes(role)) {
      throw new BadRequestException(
        'Please select a valid account role (ADMIN or SALES_REPRESENTATIVE).',
      );
    }

    if (!email || !password) {
      throw new BadRequestException(
        'Please provide your email address and password.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      throw new NotFoundException(
        'Account not found. Please check your credentials.',
      );
    }

    const isBcryptValid = await bcrypt.compare(password, user.password);
    if (!isBcryptValid) {
      throw new UnauthorizedException('Invalid password. Please try again.');
    }

    if (user.role !== role) {
      const actualLabel =
        user.role === 'ADMIN'
          ? 'Administrator'
          : user.role === 'SALES_REPRESENTATIVE'
            ? 'Sales Representative'
            : user.role;
      const selectedLabel =
        role === 'ADMIN' ? 'Administrator' : 'Sales Representative';
      throw new ForbiddenException(
        `Access Denied: This account is a ${actualLabel} account. You cannot sign in as ${selectedLabel}.`,
      );
    }

    const secret =
      process.env.JWT_SECRET || 'evernest_realty_crm_secret_key_2026';
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      secret,
      { expiresIn: '7d' },
    );

    return {
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone,
      },
    };
  }

  getMe(user: any) {
    if (!user) {
      throw new UnauthorizedException('Not authenticated');
    }
    return {
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone,
      },
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const { name, email, phone, currentPassword, newPassword } = dto;

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    if (email && email.toLowerCase().trim() !== user.email.toLowerCase()) {
      const existingEmailUser = await this.prisma.user.findUnique({
        where: { email: email.toLowerCase().trim() },
      });
      if (existingEmailUser && existingEmailUser.id !== userId) {
        throw new BadRequestException(
          'This email is already in use by another team member account.',
        );
      }
    }

    const updateData: Record<string, any> = {};
    if (name && name.trim()) updateData.name = name.trim();
    if (email && email.trim()) updateData.email = email.toLowerCase().trim();
    if (phone !== undefined) updateData.phone = phone ? phone.trim() : null;

    if (newPassword) {
      if (!currentPassword) {
        throw new BadRequestException(
          'Current password is required to set a new password.',
        );
      }
      const isPasswordValid = await bcrypt.compare(
        currentPassword,
        user.password,
      );
      if (!isPasswordValid) {
        throw new BadRequestException('Current password is incorrect.');
      }
      if (newPassword.length < 6) {
        throw new BadRequestException(
          'New password must be at least 6 characters long.',
        );
      }
      updateData.password = await bcrypt.hash(newPassword, 10);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
    });

    const secret =
      process.env.JWT_SECRET || 'evernest_realty_crm_secret_key_2026';
    const newToken = jwt.sign(
      {
        id: updatedUser.id,
        email: updatedUser.email,
        role: updatedUser.role,
        name: updatedUser.name,
      },
      secret,
      { expiresIn: '7d' },
    );

    return {
      success: true,
      message: 'Profile updated successfully!',
      token: newToken,
      user: {
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        role: updatedUser.role,
        avatar: updatedUser.avatar,
        phone: updatedUser.phone,
      },
    };
  }

  async forgotPassword(dto: ForgotPasswordDto) {
    const normalizedEmail = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      throw new NotFoundException(
        'No account found with this email address.',
      );
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto
      .createHash('sha256')
      .update(rawToken)
      .digest('hex');
    const expires = new Date(Date.now() + 30 * 60 * 1000);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: expires,
      },
    });

    const frontendBaseUrl =
      process.env.FRONTEND_URL || 'http://localhost:5173';
    const resetUrl = `${frontendBaseUrl.replace(/\/+$/, '')}/reset-password?token=${rawToken}`;

    await this.emailService.sendPasswordResetEmail({
      email: user.email,
      name: user.name,
      resetUrl,
    });

    return {
      success: true,
      message:
        'Password reset link has been generated and sent to your email address.',
    };
  }

  async verifyResetToken(token: string) {
    if (!token) {
      throw new BadRequestException('Missing reset token.');
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');
    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { gt: new Date() },
      },
      select: { id: true, name: true, email: true },
    });

    if (!user) {
      throw new BadRequestException(
        'Password reset link is invalid or has expired. Please request a new link.',
      );
    }

    return {
      success: true,
      user: { name: user.name, email: user.email },
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const { token, password } = dto;

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');
    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { gt: new Date() },
      },
    });

    if (!user) {
      throw new BadRequestException(
        'Password reset link is invalid or has expired. Please request a new link.',
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashedPassword,
        resetPasswordToken: null,
        resetPasswordExpires: null,
      },
    });

    return {
      success: true,
      message:
        'Your password has been successfully reset. You can now log in with your new password.',
    };
  }
}

