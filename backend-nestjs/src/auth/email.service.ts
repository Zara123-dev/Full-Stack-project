import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private createTransporter() {
    const host = process.env.SMTP_HOST;
    const port = parseInt(process.env.SMTP_PORT || '587', 10);
    const user = process.env.SMTP_USER || process.env.EMAIL_USER;
    const rawPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    const pass = rawPass ? rawPass.trim().replace(/\s+/g, '') : '';
    const service = process.env.SMTP_SERVICE || process.env.EMAIL_SERVICE;

    if (service && user && pass) {
      return nodemailer.createTransport({
        service,
        auth: { user, pass },
      });
    }

    if (host && user && pass) {
      return nodemailer.createTransport({
        host,
        port,
        secure: port === 465 || process.env.SMTP_SECURE === 'true',
        auth: { user, pass },
      });
    }

    return null;
  }

  async sendPasswordResetEmail({
    email,
    name,
    resetUrl,
  }: {
    email: string;
    name?: string;
    resetUrl: string;
  }) {
    const transporter = this.createTransporter();
    const fromAddress =
      process.env.SMTP_FROM ||
      process.env.EMAIL_FROM ||
      '"EverNest Realty CRM" <noreply@evernestcrm.com>';

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 20px; color: #1e293b; }
        .container { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06); border: 1px solid #e2e8f0; }
        .header { background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 32px 24px; text-align: center; color: #ffffff; }
        .header h1 { margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.5px; }
        .header p { margin: 6px 0 0; font-size: 12px; color: #94a3b8; font-weight: 500; }
        .content { padding: 32px 28px; }
        .greeting { font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 12px; }
        .text { font-size: 13px; line-height: 1.6; color: #475569; margin-bottom: 24px; }
        .btn-container { text-align: center; margin: 30px 0; }
        .btn { display: inline-block; background: #2563eb; color: #ffffff !important; padding: 12px 32px; border-radius: 10px; font-weight: 700; font-size: 13px; text-decoration: none; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25); }
        .note { font-size: 11px; color: #94a3b8; border-top: 1px solid #f1f5f9; padding-top: 20px; margin-top: 24px; word-break: break-all; }
        .footer { background: #f8fafc; padding: 16px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>EverNest Realty CRM</h1>
          <p>Password Reset Authorization</p>
        </div>
        <div class="content">
          <div class="greeting">Hello, ${name || 'EverNest Team Member'}</div>
          <div class="text">
            We received a request to reset your password for your <strong>EverNest Realty CRM</strong> account.
            Click the button below to set a new password. This link will expire in <strong>30 minutes</strong>.
          </div>
          <div class="btn-container">
            <a href="${resetUrl}" class="btn" target="_blank">Reset Password</a>
          </div>
          <div class="text" style="margin-bottom: 0;">
            If you did not request a password reset, you can safely ignore this email. Your account password will remain unchanged.
          </div>
          <div class="note">
            If the button doesn't work, copy and paste this link into your browser:<br>
            <a href="${resetUrl}" style="color: #2563eb;">${resetUrl}</a>
          </div>
        </div>
        <div class="footer">
          &copy; ${new Date().getFullYear()} EverNest Realty CRM. All rights reserved.
        </div>
      </div>
    </body>
    </html>
    `;

    if (transporter) {
      try {
        const info = await transporter.sendMail({
          from: fromAddress,
          to: email,
          subject: 'Reset Your EverNest CRM Password',
          text: `Hello ${name || 'User'},\n\nYou requested to reset your EverNest CRM password. Use this link within 30 minutes:\n${resetUrl}\n\nIf you did not make this request, please ignore this email.`,
          html: htmlContent,
        });
        console.log(
          `[EmailService] Password reset email sent to ${email} (MessageId: ${info.messageId})`,
        );
        return { success: true, mode: 'SMTP', messageId: info.messageId };
      } catch (error: any) {
        console.error(
          '[EmailService] Failed to send email via SMTP, falling back to console log:',
          error.message,
        );
      }
    }

    console.log('\n======================================================');
    console.log('🔑 [PASSWORD RESET LINK GENERATED]');
    console.log(`To: ${email} (${name})`);
    console.log(`Reset URL: ${resetUrl}`);
    console.log('Valid for: 30 minutes');
    console.log('======================================================\n');

    return { success: true, mode: 'DEV_LOG', resetUrl };
  }
}

