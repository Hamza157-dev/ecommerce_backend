import nodemailer from 'nodemailer';

let transporter = null;

const initTransporter = () => {
  if (transporter) {
    return transporter;
  }

  const emailUser = process.env.EMAIL_USER;
  const emailPassword = process.env.EMAIL_PASSWORD;
  const emailHost = process.env.EMAIL_HOST;
  const emailPort = process.env.EMAIL_PORT;
  const emailSecure = process.env.EMAIL_SECURE === 'true';

  if (emailUser && emailPassword && !emailHost) {
    const trimmedUser = emailUser.trim();
    const trimmedPass = emailPassword.trim();

    transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: trimmedUser,
        pass: trimmedPass,
      },
    });
    console.log('[Email] Nodemailer initialized with Gmail');
    console.log(`[Email] Using account: ${trimmedUser}`);
    return transporter;
  }

  if (emailHost && emailUser && emailPassword) {
    transporter = nodemailer.createTransport({
      host: emailHost,
      port: parseInt(emailPort || '587', 10),
      secure: emailSecure,
      auth: {
        user: emailUser,
        pass: emailPassword,
      },
    });
    console.log(`[Email] Nodemailer initialized with SMTP (${emailHost}:${emailPort || 587})`);
    return transporter;
  }

  console.warn('[Email] Nodemailer not configured. Emails will be logged to console only.');
  console.warn('[Email] Set EMAIL_USER, EMAIL_PASSWORD, and optionally EMAIL_HOST to enable email sending.');
  return null;
};

export const sendPasswordResetEmail = async (email, resetToken, resetLink) => {
  const mailTransporter = initTransporter();

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER || 'noreply@example.com',
    to: email,
    subject: 'Reset Your Password',
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background-color: #f8f9fa; padding: 30px; border-radius: 10px;">
            <h2 style="color: #2563eb; margin-top: 0;">Password Reset Request</h2>
            <p>You requested to reset your password. Click the button below to reset it:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${resetLink}" 
                 style="background-color: #2563eb; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block;">
                Reset Password
              </a>
            </div>
            <p style="color: #666; font-size: 14px;">Or copy and paste this link into your browser:</p>
            <p style="color: #2563eb; word-break: break-all; font-size: 14px;">${resetLink}</p>
            <p style="color: #666; font-size: 14px; margin-top: 30px;">
              <strong>This link expires in 1 hour.</strong><br>
              If you didn't request this password reset, please ignore this email.
            </p>
          </div>
        </body>
      </html>
    `,
    text: `Reset your password by clicking this link: ${resetLink}\n\nThis link expires in 1 hour.`,
  };

  if (mailTransporter) {
    try {
      const info = await mailTransporter.sendMail(mailOptions);
      console.log('[Email] Password reset email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('[Email] Failed to send password reset email:', error.message);

      if (error.message.includes('Invalid login') || error.message.includes('535')) {
        console.error('\n[Email] Gmail Authentication Error - Troubleshooting:');
        console.error('1. Make sure you\'re using an App Password, NOT your regular Gmail password');
        console.error('2. Enable 2-Factor Authentication on your Google account');
        console.error('3. Generate a new App Password: https://myaccount.google.com/apppasswords');
        console.error('4. Make sure EMAIL_PASSWORD in .env is the 16-character App Password (no spaces)');
        console.error('5. Restart your server after updating .env\n');
      }

    }
  }

  console.log('='.repeat(60));
  console.log('📧 PASSWORD RESET EMAIL (Development Mode)');
  console.log('='.repeat(60));
  console.log(`To: ${email}`);
  console.log(`Subject: Reset Your Password`);
  console.log(`\nClick the link below to reset your password:`);
  console.log(`${resetLink}`);
  console.log(`\nOr use this token: ${resetToken}`);
  console.log(`\nThis link expires in 1 hour.`);
  console.log('='.repeat(60));

  return { success: true };
};


export const sendOTPEmail = async (email, otpCode, purpose = 'email_verification') => {
  const mailTransporter = initTransporter();

  const subject = purpose === 'email_verification'
    ? 'Verify Your Email Address'
    : 'Password Reset OTP';

  const message = purpose === 'email_verification'
    ? 'Use this code to verify your email address:'
    : 'Use this code to reset your password:';

  const mailOptions = {
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER || 'noreply@example.com',
    to: email,
    subject: subject,
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background-color: #f8f9fa; padding: 30px; border-radius: 10px; text-align: center;">
            <h2 style="color: #2563eb; margin-top: 0;">${subject}</h2>
            <p style="font-size: 16px;">${message}</p>
            <div style="background-color: white; border: 2px dashed #2563eb; border-radius: 10px; padding: 20px; margin: 30px 0;">
              <h1 style="font-size: 48px; letter-spacing: 10px; color: #2563eb; margin: 0; font-weight: bold;">
                ${otpCode}
              </h1>
            </div>
            <p style="color: #666; font-size: 14px;">
              This code expires in <strong>10 minutes</strong>.<br>
              Maximum <strong>5 verification attempts</strong> allowed.
            </p>
            <p style="color: #999; font-size: 12px; margin-top: 30px;">
              If you didn't request this code, please ignore this email.
            </p>
          </div>
        </body>
      </html>
    `,
    text: `${message}\n\nYour OTP code is: ${otpCode}\n\nThis code expires in 10 minutes. Maximum 5 verification attempts allowed.`,
  };

  if (mailTransporter) {
    try {
      const info = await mailTransporter.sendMail(mailOptions);
      console.log('[Email] OTP email sent:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (error) {
      console.error('[Email] Failed to send OTP email:', error.message);

      if (error.message.includes('Invalid login') || error.message.includes('535')) {
        console.error('\n[Email] Gmail Authentication Error - Troubleshooting:');
        console.error('1. Make sure you\'re using an App Password, NOT your regular Gmail password');
        console.error('2. Enable 2-Factor Authentication on your Google account');
        console.error('3. Generate a new App Password: https://myaccount.google.com/apppasswords');
        console.error('4. Make sure EMAIL_PASSWORD in .env is the 16-character App Password (no spaces)');
        console.error('5. Restart your server after updating .env\n');
      }

    }
  }

  console.log('='.repeat(60));
  console.log('📧 OTP EMAIL (Development Mode)');
  console.log('='.repeat(60));
  console.log(`To: ${email}`);
  console.log(`Subject: ${subject}`);
  console.log(`\n${message}`);
  console.log(`\nYour OTP code is: ${otpCode}`);
  console.log(`\nThis code expires in 10 minutes.`);
  console.log(`Maximum 5 verification attempts allowed.`);
  console.log('='.repeat(60));

  return { success: true };
};
