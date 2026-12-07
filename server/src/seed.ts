import { supabase } from './supabase.js';

const DEMO_TEMPLATES = [
  {
    key: 'payment_success',
    name: 'Payment Receipt / Success Notice',
    category: 'transactional',
    versions: [
      {
        version_number: 3,
        status: 'live',
        created_by: 'Tanishq (DevOps)',
        subject: 'Payment Confirmed',
        html_source: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin: 0; padding: 0; background-color: #ffffff; font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <tr>
    <td style="padding: 28px 20px;">
      <div style="padding-bottom: 14px; border-bottom: 1px solid #E2E8F0; margin-bottom: 20px;">
        <span style="font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #4F46E5;">SupermailBox</span>
      </div>
      <h1 style="margin: 0 0 12px; font-size: 24px; font-weight: 700; line-height: 1.25; letter-spacing: -0.025em; color: #0F172A;">Payment Confirmed</h1>
      <p style="margin: 0 0 10px; font-size: 15px; line-height: 1.6; color: #334155;">Hi <strong style="color: #0F172A;">{{name}}</strong>,</p>
      <p style="margin: 0 0 22px; font-size: 15px; line-height: 1.65; color: #475569;">We have successfully processed your payment of <strong style="color: #047857;">{{amount}}</strong> for invoice <span style="display: inline-block; background-color: #F1F5F9; color: #0F172A; padding: 2px 8px; border-radius: 5px; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 13px; font-weight: 600;">{{invoice_id}}</span>.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-left: 3px solid #4F46E5; border-radius: 8px; margin-bottom: 26px;">
        <tr>
          <td style="padding: 16px 18px;">
            <p style="margin: 0 0 6px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: #64748B;">Current Wallet Balance</p>
            <p style="margin: 0; font-size: 20px; font-weight: 700; line-height: 1.3; color: #0F172A; word-break: break-word; overflow-wrap: anywhere;">{{wallet_balance}}</p>
          </td>
        </tr>
      </table>
      <div style="border-top: 1px solid #E2E8F0; padding-top: 16px;">
        <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #94A3B8;">Sent via SupermailBox Infrastructure</p>
      </div>
    </td>
  </tr>
</table>`
      }
    ]
  },
  {
    key: 'getaipilot_confirm_email_otp',
    name: 'GetAiPilot Confirm with Email OTP',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GetAiPilot Security',
        subject: 'Confirm Your GetAiPilot Account: {{ .Token }}',
        html_source: `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Confirm Your Email - GetAIPilot</title>
    <style type="text/css">
        @import url('https://fonts.googleapis.com/css2?family=Helvetica+Neue:wght@400;700&display=swap');
        body { margin: 0; padding: 0; min-width: 100%; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #fafafa; }
        table { border-spacing: 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; }
        td { padding: 0; }
        img { border: 0; }
        a { text-decoration: none; }
        .wrapper { width: 100%; table-layout: fixed; background-color: #fafafa; padding-top: 40px; padding-bottom: 40px; }
        .webkit { max-width: 600px; margin: 0 auto; }
        .outer { width: 100%; max-width: 600px; background-color: #ffffff; color: #111827; margin: 0 auto; border-radius: 8px; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02); overflow: hidden; }
        @media screen and (max-width: 600px) {
            .feedback-table td { display: block; width: 100% !important; text-align: center !important; }
            .content-padding { padding-left: 20px !important; padding-right: 20px !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #fafafa;">
    <center class="wrapper">
        <div class="webkit">
            <table class="outer" align="center">
                <!-- Logo -->
                <tr>
                    <td align="center" style="padding: 40px 20px 20px 20px;">
                        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                            <tr>
                                <td style="padding-right: 10px;">
                                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/logo.png" alt="GetAIPilot Logo" width="36" height="36" style="width: 36px; height: 36px; display: block;">
                                </td>
                                <td style="vertical-align: middle;">
                                    <span style="font-size: 24px; font-weight: 700; color: #111827; letter-spacing: -0.5px;">Get AI Pilot</span>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Titles -->
                <tr>
                    <td align="center" class="content-padding" style="padding: 10px 40px 20px 40px; text-align: center;">
                        <h1 style="font-size: 32px; font-weight: 700; color: #111827; margin: 0 0 5px 0;">Confirm Email with</h1>
                        <h2 style="font-size: 22px; font-weight: 700; color: #065f46; margin: 0 0 20px 0;">Verification Code</h2>
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0;">
                            Welcome to <strong>GetAIPilot</strong>! Enter this verification code in your mobile app to confirm your email and complete your registration:
                        </p>
                        <div style="background-color: #f0fdf4; border: 2px dashed #065f46; border-radius: 12px; padding: 18px 24px; margin: 24px auto; display: inline-block; min-width: 200px;">
                            <div style="font-size: 11px; font-weight: 700; color: #065f46; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 6px;">Verification Code</div>
                            <span style="font-family: 'JetBrains Mono', Monaco, Consolas, monospace; font-size: 34px; font-weight: 800; color: #065f46; letter-spacing: 8px; display: block;">{{ .Token }}</span>
                        </div>
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0 0 20px 0;">
                            Or, use this verification code: <strong>{{ .Token }}</strong>
                        </p>
                    </td>
                </tr>
                <!-- Subtext -->
                <tr>
                    <td align="center" class="content-padding" style="padding: 0 40px 25px 40px; text-align: center;">
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0;">
                            If you did not request this verification code, you can safely ignore this email.
                        </p>
                    </td>
                </tr>
                <!-- Main CTA -->
                <tr>
                    <td align="center" style="padding: 0 40px 30px 40px;">
                        <a href="{{ .ConfirmationURL }}" style="display: inline-block; background-color: #065f46; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 4px; box-shadow: 0 2px 4px rgba(6, 95, 70, 0.2);">Confirm Email</a>
                    </td>
                </tr>
                <!-- Fallback link -->
                <tr>
                    <td align="center" style="padding: 0 40px 45px 40px;">
                        <p style="font-size:13px; color:#9ca3af; line-height:1.4; margin:0;">
                            If the button doesn't work, copy and paste this URL into your browser:<br>
                            <a href="{{ .ConfirmationURL }}" style="color:#065f46; word-break:break-all;">{{ .ConfirmationURL }}</a>
                        </p>
                    </td>
                </tr>
                <!-- Help Section -->
                <tr>
                    <td style="background-color: #f0fdf4; padding: 35px 40px; border-top: 1px solid #dcfce7; border-bottom: 1px solid #dcfce7;">
                        <table class="feedback-table" width="100%" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                                <td align="center" valign="middle" style="text-align: center;">
                                    <h3 style="font-size: 18px; font-weight: 700; color: #111827; margin: 0 0 8px 0;">Need Help?</h3>
                                    <p style="font-size: 13px; color: #4b5563; margin: 0 0 15px 0; line-height: 1.5;">
                                        Check out our <a href="#" style="color:#065f46; text-decoration:none; font-weight:bold;">Help Center</a> or contact support directly if you have any questions. Call us at <strong>7777891004</strong>.
                                    </p>
                                    <a href="tel:7777891004" style="display: inline-block; background-color: #ffffff; color: #065f46; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 4px; border: 1px solid #065f46;">Contact Support</a>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Footer Section -->
                <tr>
                    <td align="center" class="content-padding" style="background-color: #ffffff; padding: 45px 40px;">
                        <h3 style="font-size: 16px; font-weight: 700; color: #111827; margin: 0 0 10px 0;">Stay Connected</h3>
                        <p style="font-size: 13px; color: #6b7280; margin: 0 0 25px 0; line-height: 1.5;">
                            Follow us for the latest AI automation updates and tips.
                        </p>
                        <table width="100%" style="max-width: 250px; margin: 0 auto;" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                                <td align="center">
                                    <a href="https://facebook.com/getaipilot.in" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/facebook-new.png" width="24" alt="Facebook" /></a>
                                    <a href="https://www.linkedin.com/company/getaipilot" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/linkedin.png" width="24" alt="LinkedIn" /></a>
                                    <a href="https://www.instagram.com/getaipilot/" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/instagram-new.png" width="24" alt="Instagram" /></a>
                                    <a href="https://youtube.com/@getaipilot.in" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/youtube-play.png" width="24" alt="YouTube" /></a>
                                </td>
                            </tr>
                        </table>
                        <p style="font-size: 12px; color: #9ca3af; margin: 25px 0 0 0;">
                            &copy; 2026 GetAIPilot. All rights reserved.
                        </p>
                    </td>
                </tr>
            </table>
        </div>
    </center>
</body>
</html>`
      }
    ]
  },
  {
    key: 'getaipilot_magic_link_otp',
    name: 'GetAiPilot Magic Link / OTP (Default)',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GetAiPilot Security',
        subject: 'Your GetAiPilot Magic Login Code: {{ .Token }}',
        html_source: `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Magic Link Login - GetAIPilot</title>
    <style type="text/css">
        @import url('https://fonts.googleapis.com/css2?family=Helvetica+Neue:wght@400;700&display=swap');
        body { margin: 0; padding: 0; min-width: 100%; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #fafafa; }
        table { border-spacing: 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; }
        td { padding: 0; }
        img { border: 0; }
        a { text-decoration: none; }
        .wrapper { width: 100%; table-layout: fixed; background-color: #fafafa; padding-top: 40px; padding-bottom: 40px; }
        .webkit { max-width: 600px; margin: 0 auto; }
        .outer { width: 100%; max-width: 600px; background-color: #ffffff; color: #111827; margin: 0 auto; border-radius: 8px; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02); overflow: hidden; }
        @media screen and (max-width: 600px) {
            .feedback-table td { display: block; width: 100% !important; text-align: center !important; }
            .content-padding { padding-left: 20px !important; padding-right: 20px !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #fafafa;">
    <center class="wrapper">
        <div class="webkit">
            <table class="outer" align="center">
                <!-- Logo -->
                <tr>
                    <td align="center" style="padding: 40px 20px 20px 20px;">
                        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                            <tr>
                                <td style="padding-right: 10px;">
                                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/logo.png" alt="GetAIPilot Logo" width="36" height="36" style="width: 36px; height: 36px; display: block;">
                                </td>
                                <td style="vertical-align: middle;">
                                    <span style="font-size: 24px; font-weight: 700; color: #111827; letter-spacing: -0.5px;">Get AI Pilot</span>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Titles -->
                <tr>
                    <td align="center" class="content-padding" style="padding: 10px 40px 20px 40px; text-align: center;">
                        <h1 style="font-size: 32px; font-weight: 700; color: #111827; margin: 0 0 5px 0;">Magic Link</h1>
                        <h2 style="font-size: 22px; font-weight: 700; color: #065f46; margin: 0 0 20px 0;">Secure Login</h2>
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0;">
                            Click the button below to securely sign in to your <strong>GetAIPilot</strong> account. No password required!
                        </p>
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 20px 0 0 0;">
                            Or, use this verification code: <strong>{{ .Token }}</strong>
                        </p>
                    </td>
                </tr>
                <!-- Subtext -->
                <tr>
                    <td align="center" class="content-padding" style="padding: 0 40px 25px 40px; text-align: center;">
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0;">
                            If you did not request this magic link, you can safely ignore this email.
                        </p>
                    </td>
                </tr>
                <!-- Main CTA -->
                <tr>
                    <td align="center" style="padding: 0 40px 30px 40px;">
                        <a href="{{ .ConfirmationURL }}" style="display: inline-block; background-color: #065f46; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 4px; box-shadow: 0 2px 4px rgba(6, 95, 70, 0.2);">Log In Securely</a>
                    </td>
                </tr>
                <!-- Fallback link -->
                <tr>
                    <td align="center" style="padding: 0 40px 45px 40px;">
                        <p style="font-size:13px; color:#9ca3af; line-height:1.4; margin:0;">
                            If the button doesn't work, copy and paste this URL into your browser:<br>
                            <a href="{{ .ConfirmationURL }}" style="color:#065f46; word-break:break-all;">{{ .ConfirmationURL }}</a>
                        </p>
                    </td>
                </tr>
                <!-- Help Section -->
                <tr>
                    <td style="background-color: #f0fdf4; padding: 35px 40px; border-top: 1px solid #dcfce7; border-bottom: 1px solid #dcfce7;">
                        <table class="feedback-table" width="100%" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                                <td align="center" valign="middle" style="text-align: center;">
                                    <h3 style="font-size: 18px; font-weight: 700; color: #111827; margin: 0 0 8px 0;">Need Help?</h3>
                                    <p style="font-size: 13px; color: #4b5563; margin: 0 0 15px 0; line-height: 1.5;">
                                        Check out our <a href="#" style="color:#065f46; text-decoration:none; font-weight:bold;">Help Center</a> or contact support directly if you have any questions. Call us at <strong>7777891004</strong>.
                                    </p>
                                    <a href="tel:7777891004" style="display: inline-block; background-color: #ffffff; color: #065f46; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 4px; border: 1px solid #065f46;">Contact Support</a>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Footer Section -->
                <tr>
                    <td align="center" class="content-padding" style="background-color: #ffffff; padding: 45px 40px;">
                        <h3 style="font-size: 16px; font-weight: 700; color: #111827; margin: 0 0 10px 0;">Stay Connected</h3>
                        <p style="font-size: 13px; color: #6b7280; margin: 0 0 25px 0; line-height: 1.5;">
                            Follow us for the latest AI automation updates and tips.
                        </p>
                        <table width="100%" style="max-width: 250px; margin: 0 auto;" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                                <td align="center">
                                    <a href="https://facebook.com/getaipilot.in" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/facebook-new.png" width="24" alt="Facebook" /></a>
                                    <a href="https://www.linkedin.com/company/getaipilot" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/linkedin.png" width="24" alt="LinkedIn" /></a>
                                    <a href="https://www.instagram.com/getaipilot/" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/instagram-new.png" width="24" alt="Instagram" /></a>
                                    <a href="https://youtube.com/@getaipilot.in" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/youtube-play.png" width="24" alt="YouTube" /></a>
                                </td>
                            </tr>
                        </table>
                        <p style="font-size: 12px; color: #9ca3af; margin: 25px 0 0 0;">
                            &copy; 2026 GetAIPilot. All rights reserved.
                        </p>
                    </td>
                </tr>
            </table>
        </div>
    </center>
</body>
</html>`
      }
    ]
  },
  {
    key: 'otp_login',
    name: 'Magic Link & OTP Instant Login',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'Security Bot',
        subject: 'Your GetAiPilot Magic Login Code: {{ .Token }}',
        html_source: `<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" lang="en">
<head>
    <meta http-equiv="Content-Type" content="text/html; charset=UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Magic Link Login - GetAIPilot</title>
    <style type="text/css">
        @import url('https://fonts.googleapis.com/css2?family=Helvetica+Neue:wght@400;700&display=swap');
        body { margin: 0; padding: 0; min-width: 100%; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; background-color: #fafafa; }
        table { border-spacing: 0; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; }
        td { padding: 0; }
        img { border: 0; }
        a { text-decoration: none; }
        .wrapper { width: 100%; table-layout: fixed; background-color: #fafafa; padding-top: 40px; padding-bottom: 40px; }
        .webkit { max-width: 600px; margin: 0 auto; }
        .outer { width: 100%; max-width: 600px; background-color: #ffffff; color: #111827; margin: 0 auto; border-radius: 8px; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.02); overflow: hidden; }
        @media screen and (max-width: 600px) {
            .feedback-table td { display: block; width: 100% !important; text-align: center !important; }
            .content-padding { padding-left: 20px !important; padding-right: 20px !important; }
        }
    </style>
</head>
<body style="margin: 0; padding: 0; background-color: #fafafa;">
    <center class="wrapper">
        <div class="webkit">
            <table class="outer" align="center">
                <!-- Logo -->
                <tr>
                    <td align="center" style="padding: 40px 20px 20px 20px;">
                        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                            <tr>
                                <td style="padding-right: 10px;">
                                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/logo.png" alt="GetAIPilot Logo" width="36" height="36" style="width: 36px; height: 36px; display: block;">
                                </td>
                                <td style="vertical-align: middle;">
                                    <span style="font-size: 24px; font-weight: 700; color: #111827; letter-spacing: -0.5px;">Get AI Pilot</span>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Titles -->
                <tr>
                    <td align="center" class="content-padding" style="padding: 10px 40px 20px 40px; text-align: center;">
                        <h1 style="font-size: 32px; font-weight: 700; color: #111827; margin: 0 0 5px 0;">Magic Link</h1>
                        <h2 style="font-size: 22px; font-weight: 700; color: #065f46; margin: 0 0 20px 0;">Secure Login</h2>
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0;">
                            Click the button below to securely sign in to your <strong>GetAIPilot</strong> account. No password required!
                        </p>
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 20px 0 0 0;">
                            Or, use this verification code: <strong>{{ .Token }}</strong>
                        </p>
                    </td>
                </tr>
                <!-- Subtext -->
                <tr>
                    <td align="center" class="content-padding" style="padding: 0 40px 25px 40px; text-align: center;">
                        <p style="font-size: 14px; color: #4b5563; line-height: 1.6; margin: 0;">
                            If you did not request this magic link, you can safely ignore this email.
                        </p>
                    </td>
                </tr>
                <!-- Main CTA -->
                <tr>
                    <td align="center" style="padding: 0 40px 30px 40px;">
                        <a href="{{ .ConfirmationURL }}" style="display: inline-block; background-color: #065f46; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 14px 32px; border-radius: 4px; box-shadow: 0 2px 4px rgba(6, 95, 70, 0.2);">Log In Securely</a>
                    </td>
                </tr>
                <!-- Fallback link -->
                <tr>
                    <td align="center" style="padding: 0 40px 45px 40px;">
                        <p style="font-size:13px; color:#9ca3af; line-height:1.4; margin:0;">
                            If the button doesn't work, copy and paste this URL into your browser:<br>
                            <a href="{{ .ConfirmationURL }}" style="color:#065f46; word-break:break-all;">{{ .ConfirmationURL }}</a>
                        </p>
                    </td>
                </tr>
                <!-- Help Section -->
                <tr>
                    <td style="background-color: #f0fdf4; padding: 35px 40px; border-top: 1px solid #dcfce7; border-bottom: 1px solid #dcfce7;">
                        <table class="feedback-table" width="100%" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                                <td align="center" valign="middle" style="text-align: center;">
                                    <h3 style="font-size: 18px; font-weight: 700; color: #111827; margin: 0 0 8px 0;">Need Help?</h3>
                                    <p style="font-size: 13px; color: #4b5563; margin: 0 0 15px 0; line-height: 1.5;">
                                        Check out our <a href="#" style="color:#065f46; text-decoration:none; font-weight:bold;">Help Center</a> or contact support directly if you have any questions. Call us at <strong>7777891004</strong>.
                                    </p>
                                    <a href="tel:7777891004" style="display: inline-block; background-color: #ffffff; color: #065f46; font-size: 13px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 4px; border: 1px solid #065f46;">Contact Support</a>
                                </td>
                            </tr>
                        </table>
                    </td>
                </tr>
                <!-- Footer Section -->
                <tr>
                    <td align="center" class="content-padding" style="background-color: #ffffff; padding: 45px 40px;">
                        <h3 style="font-size: 16px; font-weight: 700; color: #111827; margin: 0 0 10px 0;">Stay Connected</h3>
                        <p style="font-size: 13px; color: #6b7280; margin: 0 0 25px 0; line-height: 1.5;">
                            Follow us for the latest AI automation updates and tips.
                        </p>
                        <table width="100%" style="max-width: 250px; margin: 0 auto;" cellpadding="0" cellspacing="0" border="0">
                            <tr>
                                <td align="center">
                                    <a href="https://facebook.com/getaipilot.in" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/facebook-new.png" width="24" alt="Facebook" /></a>
                                    <a href="https://www.linkedin.com/company/getaipilot" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/linkedin.png" width="24" alt="LinkedIn" /></a>
                                    <a href="https://www.instagram.com/getaipilot/" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/instagram-new.png" width="24" alt="Instagram" /></a>
                                    <a href="https://youtube.com/@getaipilot.in" style="text-decoration: none; margin: 0 8px;"><img src="https://img.icons8.com/ios-filled/50/6b7280/youtube-play.png" width="24" alt="YouTube" /></a>
                                </td>
                            </tr>
                        </table>
                        <p style="font-size: 12px; color: #9ca3af; margin: 25px 0 0 0;">
                            &copy; 2026 GetAIPilot. All rights reserved.
                        </p>
                    </td>
                </tr>
            </table>
        </div>
    </center>
</body>
</html>`
      }
    ]
  },
  {
    key: 'welcome_email',
    name: 'Developer Onboarding Welcome Blast',
    category: 'marketing',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'Elena Rostova',
        subject: 'Welcome Aboard',
        html_source: `<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin: 0; padding: 0; background-color: #ffffff; font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <tr>
    <td style="padding: 28px 20px;">
      <div style="margin-bottom: 14px;">
        <span style="display: inline-block; white-space: nowrap; background-color: #EEF2FF; color: #4338CA; border: 1px solid #C7D2FE; padding: 5px 12px; border-radius: 999px; font-weight: 700; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase;">Workspace Ready</span>
      </div>
      <h1 style="margin: 0 0 10px; font-size: 24px; font-weight: 700; line-height: 1.25; letter-spacing: -0.025em; color: #0F172A;">Welcome aboard, {{name}}</h1>
      <p style="margin: 0 0 22px; font-size: 15px; line-height: 1.65; color: #475569;">You are now enrolled in the <strong style="color: #4338CA; font-weight: 600;">{{plan}}</strong> tier. You have full access to our global transactional email routing engines and 99.99% SLA queues.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; margin-bottom: 24px;">
        <tr>
          <td style="padding: 14px 18px;">
            <p style="margin: 0 0 4px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;">Active Plan</p>
            <p style="margin: 0; font-size: 16px; font-weight: 600; color: #0F172A; word-break: break-word;">{{plan}}</p>
          </td>
        </tr>
      </table>
      <div style="margin-bottom: 26px;">
        <a href="{{setup_url}}" style="display: inline-block; background-color: #0F172A; color: #FFFFFF; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; letter-spacing: -0.01em;">Open Developer Console</a>
      </div>
      <div style="border-top: 1px solid #E2E8F0; padding-top: 16px;">
        <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #94A3B8;"><a href="{{unsubscribe_url}}" style="color: #64748B; text-decoration: underline;">Unsubscribe</a></p>
      </div>
    </td>
  </tr>
</table>`
      }
    ]
  },
  {
    key: 'getaipilot_verify_account',
    name: 'GetAiPilot Account Verification',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'Admin',
        subject: 'Verify Your Account',
        html_source: `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">

<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <title>Welcome to GetAiPilot</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700&display=swap');
    body {
      margin: 0 !important;
      padding: 0 !important;
      -webkit-text-size-adjust: 100% !important;
      -ms-text-size-adjust: 100% !important;
      width: 100% !important;
      background-color: #ffffff;
      font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
    }
    img {
      border: 0;
      line-height: 100%;
      outline: none;
      text-decoration: none;
      -ms-interpolation-mode: bicubic;
    }
    table {
      border-collapse: collapse !important;
    }
    @media screen and (max-width: 620px) {
      .full-width-table {
        width: 100% !important;
      }
      .mobile-hero-padding {
        padding: 24px 16px !important;
      }
      .mobile-padding {
        padding-left: 16px !important;
        padding-right: 16px !important;
      }
      .mobile-stack {
        display: block !important;
        width: 100% !important;
        box-sizing: border-box !important;
      }
      .mobile-center {
        text-align: center !important;
      }
      .mobile-hide {
        display: none !important;
      }
      .cta-button {
        display: block !important;
        width: 100% !important;
        text-align: center !important;
        box-sizing: border-box !important;
      }
    }
  </style>
</head>

<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">

  <!-- PRE-HEADER -->
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff; line-height:1px;">
    Verify your GetAiPilot account – unlock Telegram, WhatsApp, SocialPilot & AI automation!
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff; margin: 0; padding: 0;">
    <tr>
      <td align="center" style="padding: 0; margin: 0;">
        
        <!-- Main Full Width 600px Container (Flat, No Card Box) -->
        <table class="full-width-table" role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #ffffff; margin: 0 auto;">
          
          <!-- 1. Logo Header -->
          <tr>
            <td align="center" style="padding: 20px 16px; background-color: #ffffff;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="vertical-align: middle; padding-right: 8px;">
                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/logo.png" style="height: 30px; width: auto; display: block;" alt="GetAiPilot Logo">
                  </td>
                  <td style="vertical-align: middle;">
                    <span style="font-weight: 700; color: #111827; font-size: 22px; letter-spacing: -0.5px;">getaipilot</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 2. Hero Banner (Flat Full Width, Seamless Gradient) -->
          <tr>
            <td class="mobile-hero-padding" style="background: #1e1b4b; background: linear-gradient(135deg, #10183f 0%, #1b2360 50%, #8b3cff 100%); padding: 32px 28px; color: #ffffff; text-align: left;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <p style="font-size: 15px; margin: 0 0 4px 0; color: rgba(255,255,255,0.85); font-weight: 400;">Hi there,</p>
                    <h1 style="font-size: 28px; font-weight: 700; line-height: 1.25; margin: 0; color: #ffffff; letter-spacing: -0.3px;">
                      Welcome to <br />
                      Get<span style="color: #d8b4fe;">AiPilot</span>!
                    </h1>
                    <p style="margin: 8px 0 0 0; font-size: 15px; color: rgba(255,255,255,0.85); line-height: 1.4; max-width: 320px;">
                      You’re one step closer to automating messaging, scaling with SocialPilot, and growing your audience.
                    </p>
                  </td>
                  <!-- Envelope Illustration -->
                  <td class="mobile-hide" width="130" align="right" style="vertical-align: middle;">
                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/5.png" width="120" style="display: block;" alt="Envelope">
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 3. Features Section -->
          <tr>
            <td class="mobile-padding" style="padding: 28px 28px 12px 28px; background-color: #ffffff;">
              <h2 style="text-align: center; font-weight: 700; color: #1f2937; margin: 0 0 24px 0; font-size: 18px;">
                Here’s what you can do with GetAiPilot:
              </h2>

              <!-- Feature 1: Telegram & WhatsApp -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 18px;">
                <tr>
                  <td width="48" style="vertical-align: top;">
                    <table role="presentation" width="38" height="38" cellpadding="0" cellspacing="0" border="0" style="background-color: #f3e8ff; border-radius: 10px;">
                      <tr>
                        <td align="center" style="vertical-align: middle;">
                          <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/16.png" width="22" height="22" style="display: block;" alt="Icon">
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td style="vertical-align: top; padding-left: 10px;">
                    <h3 style="font-weight: 700; color: #1f2937; font-size: 15px; margin: 0 0 2px 0;">Telegram &amp; WhatsApp Automation</h3>
                    <p style="font-size: 13px; color: #6b7280; margin: 0; line-height: 1.4;">
                      Set up auto-forwarding rules, auto-approve join requests, and broadcast messages across channels seamlessly.
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Feature 2: SocialPilot Multi-Platform Publishing -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 18px;">
                <tr>
                  <td width="48" style="vertical-align: top;">
                    <table role="presentation" width="38" height="38" cellpadding="0" cellspacing="0" border="0" style="background-color: #f3e8ff; border-radius: 10px;">
                      <tr>
                        <td align="center" style="vertical-align: middle;">
                          <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/34.png" width="22" height="22" style="display: block;" alt="Icon">
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td style="vertical-align: top; padding-left: 10px;">
                    <h3 style="font-weight: 700; color: #1f2937; font-size: 15px; margin: 0 0 2px 0;">SocialPilot Multi-Platform Growth</h3>
                    <p style="font-size: 13px; color: #6b7280; margin: 0; line-height: 1.4;">
                      Schedule, automate, and publish content across Instagram, LinkedIn, X, Facebook, and YouTube with AutoDM.
                    </p>
                  </td>
                </tr>
              </table>

              <!-- Feature 3: Monetization (Telesub) & AI CRM -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                <tr>
                  <td width="48" style="vertical-align: top;">
                    <table role="presentation" width="38" height="38" cellpadding="0" cellspacing="0" border="0" style="background-color: #f3e8ff; border-radius: 10px;">
                      <tr>
                        <td align="center" style="vertical-align: middle;">
                          <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/32.png" width="22" height="22" style="display: block;" alt="Icon">
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td style="vertical-align: top; padding-left: 10px;">
                    <h3 style="font-weight: 700; color: #1f2937; font-size: 15px; margin: 0 0 2px 0;">Monetize with Telesub &amp; AI CRM</h3>
                    <p style="font-size: 13px; color: #6b7280; margin: 0; line-height: 1.4;">
                      Launch subscription bots, collect recurring member payments, deploy 24/7 AI bots, and manage contacts in CRM.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 4. CTA Block (Ready to take off?) -->
          <tr>
            <td class="mobile-padding" style="padding: 20px 28px 24px 28px; border-top: 1px solid #f3f4f6; background-color: #ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <!-- Left Illustration -->
                  <td class="mobile-stack mobile-center" width="140" align="center" style="vertical-align: middle; padding-bottom: 12px;">
                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/8.png" width="125" style="display: block; margin: 0 auto; height: auto;" alt="GetAiPilot Mascot">
                  </td>
                  <!-- Right Text & Button -->
                  <td class="mobile-stack mobile-center" style="vertical-align: middle; padding-left: 16px;">
                    <h3 style="font-weight: 700; color: #1f2937; font-size: 18px; margin: 0 0 4px 0;">Ready to take off?</h3>
                    <p style="font-size: 13px; color: #6b7280; margin: 0 0 16px 0; line-height: 1.4;">
                      Confirm your email to activate your dashboard and deploy your first automation.
                    </p>

                    <!-- Confirmation Button -->
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" class="mobile-center" style="margin: 0;">
                      <tr>
                        <td align="center" style="border-radius: 8px; background: linear-gradient(to right, #f43f5e, #8b5cf6); box-shadow: 0 4px 10px rgba(244, 63, 94, 0.25);">
                          <a href="{{ .ConfirmationURL }}" class="cta-button" target="_blank" style="display: inline-block; color: #ffffff; font-size: 15px; font-weight: 700; padding: 12px 24px; text-decoration: none; border-radius: 8px;">
                            Confirm Your Email &rarr;
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 5. Help Callout -->
          <tr>
            <td class="mobile-padding" style="padding: 0 28px 20px 28px; background-color: #ffffff;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #faf5ff; border-radius: 12px; padding: 14px;">
                <tr>
                  <td width="24" style="vertical-align: top; padding-top: 2px;">
                    <span style="font-size: 16px; line-height: 1;">💡</span>
                  </td>
                  <td style="vertical-align: top; padding-left: 8px;">
                    <h4 style="font-weight: 700; color: #1f2937; font-size: 14px; margin: 0 0 2px 0;">Need help getting started?</h4>
                    <p style="font-size: 13px; color: #6b7280; margin: 0; line-height: 1.4;">
                      Check out our Help Center or reply directly to this email anytime.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- 6. Confirmation URL Link Fallback -->
          <tr>
            <td class="mobile-padding" style="padding: 0 28px 24px 28px; text-align: center; background-color: #ffffff;">
              <p style="font-size: 12px; color: #9ca3af; line-height: 1.4; margin: 0; word-break: break-all;">
                If the button doesn’t work, copy and paste this URL into your browser:<br>
                <a href="{{ .ConfirmationURL }}" style="color: #8b5cf6; text-decoration: underline;">{{ .ConfirmationURL }}</a>
              </p>
            </td>
          </tr>

          <!-- 7. Footer -->
          <tr>
            <td align="center" style="padding: 24px 28px; border-top: 1px solid #f3f4f6; text-align: center; background-color: #ffffff;">
              <!-- Social Icons -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                <tr>
                  <td style="padding: 0 6px;">
                    <a href="https://www.linkedin.com/company/getaipilot/" target="_blank" style="text-decoration: none;">
                      <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/23.png" width="36" height="36" style="display: block; border-radius: 10px;" alt="LinkedIn">
                    </a>
                  </td>
                  <td style="padding: 0 6px;">
                    <a href="https://www.instagram.com/getaipilot" target="_blank" style="text-decoration: none;">
                      <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/24.png" width="36" height="36" style="display: block; border-radius: 10px;" alt="Instagram">
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 0 0 4px 0; font-size: 12px; color: #6b7280;">Made with <span style="color: #8b5cf6;">&hearts;</span> by the GetAiPilot team</p>
              <p style="margin: 0 0 4px 0; font-size: 12px; color: #9ca3af;">You're receiving this email because you signed up for GetAiPilot.</p>
              <p style="margin: 0; font-size: 11px; color: #9ca3af;">&copy; 2026 GetAiPilot. All rights reserved.</p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`
      }
    ]
  },
  {
    key: 'broadcast_success',
    name: 'GAP WhatsApp Broadcast Published Success',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GAP WhatsApp Engine',
        subject: 'Campaign Published',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>WhatsApp Campaign Published: {{campaign_name}}</title>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    WhatsApp Campaign {{campaign_name}} was successfully dispatched.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0;background-color:#ffffff;">
    <tr>
      <td align="center" style="padding: 16px 0 32px 0;">
        <table class="full-width-table" role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #ffffff; margin: 0 auto;">
          <!-- Header -->
          <tr>
            <td style="padding: 16px 24px; border-bottom: 1px solid #f1f5f9;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="vertical-align: middle; padding-right: 10px;">
                          <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/logo.png" style="height: 28px; width: auto; display: block;" alt="GetAiPilot Logo">
                        </td>
                        <td style="vertical-align: middle;">
                          <span style="font-weight: 700; color: #0f172a; font-size: 19px; letter-spacing: -0.5px;">getaipilot</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align: middle; text-align: right;">
                    <span style="background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 6px; letter-spacing: 0.05em; text-transform: uppercase;">✓ DELIVERED</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Spacer -->
          <tr><td style="height: 16px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
          <!-- Hero Banner -->
          <tr>
            <td style="padding: 0 16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #064e3b; background: linear-gradient(135deg, #064e3b 0%, #0f766e 50%, #10b981 100%); border-radius: 16px; overflow: hidden;">
                <tr>
                  <td class="mobile-hero-padding" style="padding: 28px 24px; color: #ffffff; text-align: left;">
                    <div style="margin-bottom: 10px;">
                      <span style="background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.3); color: #ffffff; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 999px; text-transform: uppercase;">Broadcast Dispatch</span>
                    </div>
                    <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                      Broadcast Successfully Sent! 🚀
                    </h1>
                    <p style="margin: 0; font-size: 13.5px; color: #ccfbf1; line-height: 1.5; max-width: 460px;">
                      Hey {{name}}, your WhatsApp broadcast campaign <strong>{{campaign_name}}</strong> has been dispatched and delivered.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Spacer -->
          <tr><td style="height: 20px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
          <!-- Content -->
          <tr>
            <td class="mobile-padding" style="padding: 0 24px;">
              <h3 style="font-weight: 700; color: #0f172a; font-size: 15px; margin: 0 0 14px 0;">Campaign Dispatch Summary:</h3>
              
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 20px;">
                
  <tr>
    <td style="padding: 10px 14px; font-size: 13px; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9;">Campaign Name</td>
    <td align="right" style="padding: 10px 14px; font-size: 13.5px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #f1f5f9; text-align: right;">{{campaign_name}}</td>
  </tr>
                
  <tr>
    <td style="padding: 10px 14px; font-size: 13px; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9;">Target Audience</td>
    <td align="right" style="padding: 10px 14px; font-size: 13.5px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #f1f5f9; text-align: right;">Target Audience</td>
  </tr>
                
  <tr>
    <td style="padding: 10px 14px; font-size: 13px; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9;">Delivery Channel</td>
    <td align="right" style="padding: 10px 14px; font-size: 13.5px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #f1f5f9; text-align: right;">WhatsApp Cloud API Tier 2 (High Speed)</td>
  </tr>
                
  <tr>
    <td style="padding: 10px 14px; font-size: 13px; color: #64748b; font-weight: 500; border-bottom: none;">Dispatch Status</td>
    <td align="right" style="padding: 10px 14px; font-size: 13.5px; color: #0f172a; font-weight: 700; border-bottom: none; text-align: right;"><span style="color: #059669; font-weight: 700;">✓ Completed (100%)</span></td>
  </tr>
              </table>

              <!-- WhatsApp Chat Message Preview Bubble -->
              <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                <span style="font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; display: block; margin-bottom: 10px;">WhatsApp Message Preview</span>
                <div style="background: #e7fce9; border-left: 4px solid #25d366; padding: 14px; border-radius: 8px; font-size: 13.5px; color: #0f172a; line-height: 1.5;">
                  "Hey! 🚀 Exclusive VIP early access is now live for all GetAiPilot members. Tap below to claim your early bird pass before it expires tonight!"
                </div>
              </div>

              <!-- Metrics highlight -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px;">
                <tr>
                  <td width="33%" style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 12px; text-align: center;">
                    <div style="font-size: 11px; color: #166534; font-weight: 700; text-transform: uppercase;">Sent</div>
                    <div style="font-size: 18px; color: #15803d; font-weight: 800; margin-top: 2px;">{{sent_count}}</div>
                  </td>
                  <td width="5%">&nbsp;</td>
                  <td width="33%" style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 12px; text-align: center;">
                    <div style="font-size: 11px; color: #166534; font-weight: 700; text-transform: uppercase;">Delivered</div>
                    <div style="font-size: 18px; color: #15803d; font-weight: 800; margin-top: 2px;">{{delivered_count}}</div>
                  </td>
                  <td width="5%">&nbsp;</td>
                  <td width="33%" style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 12px; text-align: center;">
                    <div style="font-size: 11px; color: #166534; font-weight: 700; text-transform: uppercase;">Read Rate</div>
                    <div style="font-size: 18px; color: #15803d; font-weight: 800; margin-top: 2px;">86.4%</div>
                  </td>
                </tr>
              </table>

              <div style="text-align: center; margin: 28px 0 16px 0;">
                <a href="https://wb.getaipilot.in/broadcasts" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; font-size: 14.5px; font-weight: 700; text-decoration: none; padding: 12px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(5, 150, 105, 0.35); white-space: nowrap;">
                  View Live Campaign Analytics &rarr;
                </a>
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa; border-radius: 0 0 12px 12px;">
              <p style="font-size: 12px; color: #64748b; margin: 0 0 6px 0; font-weight: 600;">GetAiPilot WhatsApp Automation &bull; SuperMailBox CPaaS</p>
              <p style="font-size: 11px; color: #94a3b8; margin: 0; line-height: 1.5;">&copy; 2026 GetAiPilot Inc. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'broadcast_failed',
    name: 'GAP WhatsApp Broadcast Execution Failed Alert',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GAP WhatsApp Engine',
        subject: 'Broadcast Failed Alert',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Alert: WhatsApp Broadcast Failed: {{campaign_name}}</title>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    Alert: WhatsApp Campaign {{campaign_name}} paused due to an access token exception.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0;background-color:#ffffff;">
    <tr>
      <td align="center" style="padding: 16px 0 32px 0;">
        <table class="full-width-table" role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width: 600px; max-width: 600px; background-color: #ffffff; margin: 0 auto;">
          <!-- Header -->
          <tr>
            <td style="padding: 16px 24px; border-bottom: 1px solid #f1f5f9;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td style="vertical-align: middle; padding-right: 10px;">
                          <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/logo.png" style="height: 28px; width: auto; display: block;" alt="GetAiPilot Logo">
                        </td>
                        <td style="vertical-align: middle;">
                          <span style="font-weight: 700; color: #0f172a; font-size: 19px; letter-spacing: -0.5px;">getaipilot</span>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align: middle; text-align: right;">
                    <span style="background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 6px; letter-spacing: 0.05em; text-transform: uppercase;">⚠️ ATTENTION REQUIRED</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Spacer -->
          <tr><td style="height: 16px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
          <!-- Hero Banner -->
          <tr>
            <td style="padding: 0 16px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #450a0a; background: linear-gradient(135deg, #450a0a 0%, #991b1b 50%, #dc2626 100%); border-radius: 16px; overflow: hidden;">
                <tr>
                  <td class="mobile-hero-padding" style="padding: 28px 24px; color: #ffffff; text-align: left;">
                    <div style="margin-bottom: 10px;">
                      <span style="background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.3); color: #ffffff; font-size: 11px; font-weight: 700; padding: 4px 12px; border-radius: 999px; text-transform: uppercase;">Delivery Alert</span>
                    </div>
                    <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                      Broadcast Execution Failed ⚠️
                    </h1>
                    <p style="margin: 0; font-size: 13.5px; color: #fecaca; line-height: 1.5; max-width: 460px;">
                      Campaign <strong>{{campaign_name}}</strong> encountered a provider issue during execution and paused.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Spacer -->
          <tr><td style="height: 20px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
          <!-- Content -->
          <tr>
            <td class="mobile-padding" style="padding: 0 24px;">
              <!-- Error Diagnostic Details Card -->
              <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 14px; padding: 20px; margin-bottom: 20px;">
                <span style="font-size: 12px; font-weight: 700; color: #9f1239; text-transform: uppercase; letter-spacing: 0.05em; display: block; margin-bottom: 8px;">Error Diagnostic Details</span>
                <p style="font-size: 13.5px; color: #881337; font-family: monospace; line-height: 1.5; margin: 0; background: #ffffff; padding: 12px; border-radius: 8px; border: 1px solid #ffe4e6;">
                  META_OAUTH_TOKEN_EXPIRED: The Meta WhatsApp Cloud API access token expired. Re-authentication required in Settings.
                </p>
              </div>

              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 20px;">
                
  <tr>
    <td style="padding: 10px 14px; font-size: 13px; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9;">Campaign Name</td>
    <td align="right" style="padding: 10px 14px; font-size: 13.5px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #f1f5f9; text-align: right;">{{campaign_name}}</td>
  </tr>
                
  <tr>
    <td style="padding: 10px 14px; font-size: 13px; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9;">Failed Contacts</td>
    <td align="right" style="padding: 10px 14px; font-size: 13.5px; color: #0f172a; font-weight: 700; border-bottom: 1px solid #f1f5f9; text-align: right;"><span style="color: #dc2626; font-weight: 700;">124 / 2,500 contacts</span></td>
  </tr>
                
  <tr>
    <td style="padding: 10px 14px; font-size: 13px; color: #64748b; font-weight: 500; border-bottom: none;">Current Status</td>
    <td align="right" style="padding: 10px 14px; font-size: 13.5px; color: #0f172a; font-weight: 700; border-bottom: none; text-align: right;"><span style="color: #dc2626; font-weight: 700;">Halted (Action Required)</span></td>
  </tr>
              </table>

              <!-- Troubleshooting Steps -->
              <div style="background: #ffffff; border: 1px solid #f1f5f9; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
                <h4 style="font-size: 13.5px; font-weight: 700; color: #1e293b; margin: 0 0 8px 0;">Recommended Resolution Steps:</h4>
                <p style="font-size: 13px; color: #475569; margin: 0; line-height: 1.6;">
                  1. Refresh your Meta WhatsApp Cloud API access token in Settings > Channels.<br>
                  2. Verify template parameters match the approved Meta WhatsApp template.<br>
                  3. Resume the campaign queue to dispatch remaining contacts.
                </p>
              </div>

              <div style="text-align: center; margin: 28px 0 16px 0;">
                <a href="https://wb.getaipilot.in/broadcasts" class="cta-button" style="display: inline-block; background: #dc2626; color: #ffffff; font-size: 14.5px; font-weight: 700; text-decoration: none; padding: 12px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(220, 38, 38, 0.35); white-space: nowrap;">
                  Troubleshoot Campaign & Retry &rarr;
                </a>
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa; border-radius: 0 0 12px 12px;">
              <p style="font-size: 12px; color: #64748b; margin: 0 0 6px 0; font-weight: 600;">GAP WhatsApp Automation &bull; SuperMailBox CPaaS</p>
              <p style="font-size: 11px; color: #94a3b8; margin: 0; line-height: 1.5;">&copy; 2026 GetAiPilot Inc. All rights reserved.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'team_invite',
    name: 'GAP WhatsApp Team Member Invitation',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GAP WhatsApp Engine',
        subject: 'Team Invitation',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Team Invitation for WhatsApp Automation</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap");
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #ffffff; font-family: "Outfit", -apple-system, sans-serif; }
    table { border-collapse: collapse !important; }
    @media screen and (max-width: 620px) {
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
      .mobile-hero-padding { padding: 24px 16px !important; }
      .mobile-hero-title { font-size: 22px !important; }
      .cta-button { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; padding: 13px 16px !important; white-space: normal !important; }
    }
  </style>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    You are invited to join the Growth Team on WhatsApp Automation as Marketing Manager.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #ffffff; margin: 0;">
    <!-- Hero Banner (Full Width) -->
    <tr>
      <td style="padding: 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #064e3b; background: linear-gradient(135deg, #064e3b 0%, #065f46 50%, #059669 100%);">
          <tr>
            <td class="mobile-hero-padding" style="padding: 32px 24px; color: #ffffff; text-align: left;">
              <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                You are Invited to the Team!
              </h1>
              <p style="margin: 0; font-size: 13.5px; color: #dcfce7; line-height: 1.5; max-width: 520px;">
                You have been invited to join the <strong>Growth Team</strong> as an official <strong>Marketing Manager</strong>.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <!-- Spacer -->
    <tr><td style="height: 24px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
    <!-- Content -->
    <tr>
      <td class="mobile-padding" style="padding: 0 24px;">
        <!-- What you can access -->
        <div style="background: #ffffff; border: 1px solid #f1f5f9; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
          <h4 style="font-size: 13.5px; font-weight: 700; color: #1e293b; margin: 0 0 10px 0;">Your Role Permissions Include:</h4>
          <p style="font-size: 13px; color: #475569; margin: 0; line-height: 1.6;">
            &bull; <strong>Multi-Agent Shared Inbox:</strong> Manage customer live chats and assign conversations.<br>
            &bull; <strong>Campaign Broadcasting:</strong> Schedule and monitor verified WhatsApp marketing blasts.<br>
            &bull; <strong>AI Bot Orchestration:</strong> Review automated agent responses and contact synchronizations.
          </p>
        </div>

        <div style="text-align: center; margin: 24px 0 28px 0;">
          <a href="https://wb.getaipilot.in/auth/join" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; font-size: 14.5px; font-weight: 700; text-decoration: none; padding: 12px 28px; border-radius: 8px; box-shadow: 0 4px 14px rgba(5, 150, 105, 0.35);">
            Accept Invitation &amp; Set Password &rarr;
          </a>
        </div>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa;">
        <p style="font-size: 12px; color: #64748b; margin: 0; font-weight: 600;">WhatsApp Automation &bull; SuperMailBox CPaaS</p>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'gap_whatsapp_welcome',
    name: 'GAP WhatsApp Onboarding Alert',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GAP_WHATSAPP Bot',
        subject: 'WhatsApp Automation Welcome',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to WhatsApp Automation</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap");
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #ffffff; font-family: "Outfit", -apple-system, sans-serif; }
    table { border-collapse: collapse !important; }
    @media screen and (max-width: 620px) {
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
      .mobile-hero-padding { padding: 24px 16px !important; }
      .mobile-hero-title { font-size: 22px !important; }
      .cta-button { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; padding: 13px 16px !important; }
    }
  </style>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    Welcome to WhatsApp Automation. Deploy 24/7 AI chat agents, broadcast campaigns, and sync contacts seamlessly.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #ffffff; margin: 0;">
    <!-- Hero Banner (Full Width) -->
    <tr>
      <td style="padding: 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #064e3b; background: linear-gradient(135deg, #064e3b 0%, #0d9488 50%, #10b981 100%);">
          <tr>
            <td class="mobile-hero-padding" style="padding: 32px 24px; color: #ffffff; text-align: left;">
              <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                Automate WhatsApp at Scale!
              </h1>
              <p style="margin: 0; font-size: 13.5px; color: #ccfbf1; line-height: 1.5; max-width: 520px;">
                Your WhatsApp Automation engine is configured. Connect your number, launch AI bots, and engage customers 24/7.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <!-- Spacer -->
    <tr><td style="height: 24px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
    <!-- Content -->
    <tr>
      <td class="mobile-padding" style="padding: 0 24px;">
        <h3 style="font-weight: 700; color: #0f172a; font-size: 16px; margin: 0 0 18px 0;">3 Steps to Launch Your WhatsApp Automation:</h3>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 14px;">
          <tr>
            <td width="44" style="vertical-align: top; width: 44px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" valign="middle" style="width: 40px; height: 40px; background-color: #ecfdf5; border-radius: 10px;">
                    <img src="https://img.icons8.com/color/48/whatsapp--v1.png" width="22" height="22" alt="WhatsApp API" style="display:block; margin:0 auto; width:22px; height:22px;" />
                  </td>
                </tr>
              </table>
            </td>
            <td style="vertical-align: top; padding-left: 12px;">
              <h4 style="font-weight: 700; color: #0f172a; font-size: 14.5px; margin: 0 0 2px 0; line-height: 1.3;">1. Connect WhatsApp Cloud API</h4>
              <p style="font-size: 13px; color: #64748b; margin: 0; line-height: 1.45;">Bind your official Meta Business Cloud API number or scan QR to activate instant webhook listening.</p>
            </td>
          </tr>
        </table>
        <div style="border-bottom: 1px solid #f1f5f9; margin: 12px 0;"></div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 14px;">
          <tr>
            <td width="44" style="vertical-align: top; width: 44px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" valign="middle" style="width: 40px; height: 40px; background-color: #ecfdf5; border-radius: 10px;">
                    <img src="https://img.icons8.com/fluency/48/bot.png" width="22" height="22" alt="AI Auto-Replies" style="display:block; margin:0 auto; width:22px; height:22px;" />
                  </td>
                </tr>
              </table>
            </td>
            <td style="vertical-align: top; padding-left: 12px;">
              <h4 style="font-weight: 700; color: #0f172a; font-size: 14.5px; margin: 0 0 2px 0; line-height: 1.3;">2. Deploy 24/7 AI Auto-Replies</h4>
              <p style="font-size: 13px; color: #64748b; margin: 0; line-height: 1.45;">Train AI agents with your company knowledge base to handle FAQs, bookings, and customer support.</p>
            </td>
          </tr>
        </table>
        <div style="border-bottom: 1px solid #f1f5f9; margin: 12px 0;"></div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 4px;">
          <tr>
            <td width="44" style="vertical-align: top; width: 44px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" valign="middle" style="width: 40px; height: 40px; background-color: #ecfdf5; border-radius: 10px;">
                    <img src="https://img.icons8.com/fluency/48/megaphone.png" width="22" height="22" alt="Broadcast" style="display:block; margin:0 auto; width:22px; height:22px;" />
                  </td>
                </tr>
              </table>
            </td>
            <td style="vertical-align: top; padding-left: 12px;">
              <h4 style="font-weight: 700; color: #0f172a; font-size: 14.5px; margin: 0 0 2px 0; line-height: 1.3;">3. Broadcast High-Converting Campaigns</h4>
              <p style="font-size: 13px; color: #64748b; margin: 0; line-height: 1.45;">Send template-approved broadcasts and rich catalog notifications to thousands of opted-in contacts.</p>
            </td>
          </tr>
        </table>

        <!-- Feature Highlight Box -->
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px 20px; margin-top: 20px;">
          <h4 style="font-size: 14px; font-weight: 700; color: #166534; margin: 0 0 6px 0;">Built-in Growth Engines:</h4>
          <p style="font-size: 13px; color: #15803d; margin: 0; line-height: 1.5;">
            &bull; <strong>Telesub Monetization:</strong> Collect subscription payments and manage paid member channels.<br>
            &bull; <strong>Ecosystem Contact Sync:</strong> Automatically push leads from WhatsApp conversations directly to your CRM.
          </p>
        </div>

        <div style="text-align: center; margin: 24px 0 28px 0;">
          <a href="https://wb.getaipilot.in/dashboard" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #059669 0%, #047857 100%); color: #ffffff; font-size: 14.5px; font-weight: 700; text-decoration: none; padding: 12px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(5, 150, 105, 0.35);">
            Launch WhatsApp Dashboard &rarr;
          </a>
        </div>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa;">
        <p style="font-size: 12px; color: #64748b; margin: 0; font-weight: 600;">WhatsApp Automation &bull; SuperMailBox CPaaS</p>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'gap_whatsapp_otp',
    name: 'GAP WhatsApp OTP Security Code',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GAP_WHATSAPP Bot',
        subject: 'WhatsApp Security Code',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Your WhatsApp Verification Code</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap");
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #ffffff; font-family: "Outfit", -apple-system, sans-serif; }
    table { border-collapse: collapse !important; }
    @media screen and (max-width: 620px) {
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
      .mobile-hero-padding { padding: 24px 16px !important; }
      .mobile-hero-title { font-size: 22px !important; }
      .otp-display { font-size: 20px !important; letter-spacing: 3px !important; padding: 10px 14px !important; }
    }
  </style>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    Your WhatsApp verification code is 849204. Valid for 10 minutes.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #ffffff; margin: 0;">
    <!-- Hero Banner (Full Width) -->
    <tr>
      <td style="padding: 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #064e3b; background: linear-gradient(135deg, #064e3b 0%, #047857 50%, #10b981 100%);">
          <tr>
            <td class="mobile-hero-padding" style="padding: 32px 24px; color: #ffffff; text-align: left;">
              <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                Your Security Verification Code
              </h1>
              <p style="margin: 0; font-size: 13.5px; color: #d1fae5; line-height: 1.5; max-width: 520px;">
                Use this one-time code to authenticate your WhatsApp Business API session and connect your workspace.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <!-- Spacer -->
    <tr><td style="height: 24px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
    <!-- Content -->
    <tr>
      <td class="mobile-padding" style="padding: 0 24px;">
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px 16px; text-align: center; margin-bottom: 20px;">
          <p style="font-size: 13px; color: #64748b; margin: 0 0 12px 0; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em;">One-Time Verification Code</p>
          <div class="otp-display" data-otp-copy="true" title="Click to select OTP" style="background: #064e3b; color: #34d399; font-size: 30px; font-weight: 800; letter-spacing: 5px; font-family: monospace; padding: 12px 24px; border-radius: 10px; display: inline-block; border: 1px solid #047857; margin-bottom: 12px; white-space: nowrap; cursor: pointer; user-select: all; -webkit-user-select: all; -moz-user-select: all;">
            849204
          </div>
          <p style="font-size: 12.5px; color: #64748b; margin: 0;">
            <strong>Valid for 10 minutes</strong> &bull; Single-use only
          </p>
        </div>

        <!-- Security Tips Box -->
        <div style="background: #fffbeb; border: 1px solid #fde68a; border-radius: 12px; padding: 14px 18px; margin-bottom: 20px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="24" style="vertical-align: top; width: 24px; padding-top: 2px;">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#b45309" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
              </td>
              <td style="vertical-align: top; padding-left: 10px; font-size: 13px; color: #92400e; line-height: 1.45;">
                <strong>Security Advisory:</strong> Never share this verification code with anyone. Our representatives will never contact you to ask for your OTP or login credentials.
              </td>
            </tr>
          </table>
        </div>

        <div style="text-align: center; margin: 24px 0 28px 0;">
          <a href="https://wb.getaipilot.in/security" style="display: inline-block; background: #065f46; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 11px 28px; border-radius: 8px;">
            Manage Account Security &rarr;
          </a>
        </div>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa;">
        <p style="font-size: 12px; color: #64748b; margin: 0; font-weight: 600;">WhatsApp Automation &bull; SuperMailBox CPaaS</p>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'account_connected',
    name: 'SocialPilot Social Account Connected',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'SocialPilot Engine',
        subject: 'Social Account Connected',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Social Account Connected</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap");
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #ffffff; font-family: "Outfit", -apple-system, sans-serif; }
    table { border-collapse: collapse !important; }
    @media screen and (max-width: 620px) {
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
      .mobile-hero-padding { padding: 24px 16px !important; }
      .mobile-hero-title { font-size: 22px !important; }
      .cta-button { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; padding: 13px 16px !important; }
    }
  </style>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    Your Instagram account (@getaipilot_official) has been successfully connected to SocialPilot.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #ffffff; margin: 0;">
    <!-- Hero Banner (Full Width) -->
    <tr>
      <td style="padding: 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #0f172a; background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #3b82f6 100%);">
          <tr>
            <td class="mobile-hero-padding" style="padding: 32px 24px; color: #ffffff; text-align: left;">
              <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                New Channel Active &amp; Linked!
              </h1>
              <p style="margin: 0; font-size: 13.5px; color: #dbeafe; line-height: 1.5; max-width: 520px;">
                Your <strong>Instagram Business</strong> account (@getaipilot_official) has been authorized and is ready for automated broadcasting.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <!-- Spacer -->
    <tr><td style="height: 24px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
    <!-- Content -->
    <tr>
      <td class="mobile-padding" style="padding: 0 24px;">
        <!-- Next Steps Box -->
        <div style="background: #ffffff; border: 1px solid #f1f5f9; border-radius: 12px; padding: 18px; margin-bottom: 20px;">
          <h4 style="font-size: 13.5px; font-weight: 700; color: #1e293b; margin: 0 0 8px 0;">Next Recommended Actions:</h4>
          <p style="font-size: 13px; color: #475569; margin: 0; line-height: 1.6;">
            1. Schedule your first draft campaign in the SocialPilot composer.<br>
            2. Configure AutoDM keyword triggers to automatically capture leads from comments.<br>
            3. Track post performance metrics and engagement in the analytics tab.
          </p>
        </div>

        <div style="text-align: center; margin: 24px 0 28px 0;">
          <a href="https://social.getaipilot.in/accounts" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%); color: #ffffff; font-size: 14.5px; font-weight: 700; text-decoration: none; padding: 12px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(37, 99, 235, 0.35);">
            Manage Connected Accounts &rarr;
          </a>
        </div>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa;">
        <p style="font-size: 12px; color: #64748b; margin: 0; font-weight: 600;">SocialPilot Engine &bull; SuperMailBox CPaaS</p>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'auth_welcome',
    name: 'SocialPilot Auth Welcome',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'SocialPilot Auth',
        subject: 'Welcome to SocialPilot',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to SocialPilot</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap");
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #ffffff; font-family: "Outfit", -apple-system, sans-serif; }
    table { border-collapse: collapse !important; }
    @media screen and (max-width: 620px) {
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
      .mobile-hero-padding { padding: 24px 16px !important; }
      .mobile-hero-title { font-size: 22px !important; }
      .cta-button { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; padding: 13px 16px !important; white-space: normal !important; }
    }
  </style>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    Welcome to SocialPilot! Connect Instagram, LinkedIn, Twitter, Facebook, and YouTube with AI auto-publishing.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #ffffff; margin: 0;">
    <!-- Hero Banner (Full Width) -->
    <tr>
      <td style="padding: 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #0f172a; background: linear-gradient(135deg, #0f172a 0%, #312e81 50%, #6366f1 100%);">
          <tr>
            <td class="mobile-hero-padding" style="padding: 32px 24px; color: #ffffff; text-align: left;">
              <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                Welcome to SocialPilot!
              </h1>
              <p style="margin: 0; font-size: 13.5px; color: #c7d2fe; line-height: 1.5; max-width: 520px;">
                Your multi-channel social broadcasting command center is ready. Start publishing, scheduling, and automating post campaigns in seconds.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <!-- Spacer -->
    <tr><td style="height: 24px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
    <!-- Content -->
    <tr>
      <td class="mobile-padding" style="padding: 0 24px;">
        <h3 style="font-weight: 700; color: #0f172a; font-size: 16px; margin: 0 0 18px 0;">Here is what you can do right now:</h3>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 14px;">
          <tr>
            <td width="44" style="vertical-align: top; width: 44px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" valign="middle" style="width: 40px; height: 40px; background-color: #eef2ff; border-radius: 10px;">
                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/34.png" width="22" height="22" alt="Connect Channels" style="display:block; margin:0 auto; width:22px; height:22px;" />
                  </td>
                </tr>
              </table>
            </td>
            <td style="vertical-align: top; padding-left: 12px;">
              <h4 style="font-weight: 700; color: #0f172a; font-size: 14.5px; margin: 0 0 2px 0; line-height: 1.3;">1. Connect Social Channels</h4>
              <p style="font-size: 13px; color: #64748b; margin: 0; line-height: 1.45;">Link Instagram, LinkedIn, X (Twitter), Facebook, and YouTube in one click with official OAuth.</p>
            </td>
          </tr>
        </table>
        <div style="border-bottom: 1px solid #f1f5f9; margin: 12px 0;"></div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 14px;">
          <tr>
            <td width="44" style="vertical-align: top; width: 44px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" valign="middle" style="width: 40px; height: 40px; background-color: #eef2ff; border-radius: 10px;">
                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/18.png" width="22" height="22" alt="AI Studio" style="display:block; margin:0 auto; width:22px; height:22px;" />
                  </td>
                </tr>
              </table>
            </td>
            <td style="vertical-align: top; padding-left: 12px;">
              <h4 style="font-weight: 700; color: #0f172a; font-size: 14.5px; margin: 0 0 2px 0; line-height: 1.3;">2. AI Caption &amp; Scheduling Studio</h4>
              <p style="font-size: 13px; color: #64748b; margin: 0; line-height: 1.45;">Draft engaging posts with AI assistance, generate hashtags, and schedule multi-channel blasts.</p>
            </td>
          </tr>
        </table>
        <div style="border-bottom: 1px solid #f1f5f9; margin: 12px 0;"></div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 4px;">
          <tr>
            <td width="44" style="vertical-align: top; width: 44px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" valign="middle" style="width: 40px; height: 40px; background-color: #eef2ff; border-radius: 10px;">
                    <img src="https://uklxlappjcuvdqjvecfh.supabase.co/storage/v1/object/public/Emails%20images/5.png" width="22" height="22" alt="AutoDM" style="display:block; margin:0 auto; width:22px; height:22px;" />
                  </td>
                </tr>
              </table>
            </td>
            <td style="vertical-align: top; padding-left: 12px;">
              <h4 style="font-weight: 700; color: #0f172a; font-size: 14.5px; margin: 0 0 2px 0; line-height: 1.3;">3. Enable AutoDM Lead Generation</h4>
              <p style="font-size: 13px; color: #64748b; margin: 0; line-height: 1.45;">Turn comments into customers by automatically sending direct messages when users interact with your posts.</p>
            </td>
          </tr>
        </table>

        <!-- Supported Networks Row (Icons Only, No Background or Text) -->
        <div style="border-top: 1px solid #f1f5f9; padding: 20px 0 4px 0; margin-top: 20px; text-align: center;">
          <span style="font-size: 11.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; display: block; margin-bottom: 14px;">Supported Platforms</span>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto;">
            <tr>
              <td style="padding: 0 8px;">
                <img src="https://img.icons8.com/fluency/48/instagram-new.png" width="28" height="28" alt="Instagram" style="display: block; width: 28px; height: 28px;" />
              </td>
              <td style="padding: 0 8px;">
                <img src="https://img.icons8.com/color/48/linkedin.png" width="28" height="28" alt="LinkedIn" style="display: block; width: 28px; height: 28px;" />
              </td>
              <td style="padding: 0 8px;">
                <img src="https://img.icons8.com/ios-filled/50/0f172a/twitterx--v1.png" width="26" height="26" alt="X" style="display: block; width: 26px; height: 26px;" />
              </td>
              <td style="padding: 0 8px;">
                <img src="https://img.icons8.com/color/48/facebook-new.png" width="28" height="28" alt="Facebook" style="display: block; width: 28px; height: 28px;" />
              </td>
              <td style="padding: 0 8px;">
                <img src="https://img.icons8.com/color/48/youtube-play.png" width="28" height="28" alt="YouTube" style="display: block; width: 28px; height: 28px;" />
              </td>
            </tr>
          </table>
        </div>

        <div style="text-align: center; margin: 24px 0 28px 0;">
          <a href="https://social.getaipilot.in/dashboard" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #4f46e5 0%, #6366f1 100%); color: #ffffff; font-size: 14.5px; font-weight: 700; text-decoration: none; padding: 12px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(79, 70, 229, 0.35);">
            Launch SocialPilot Dashboard &rarr;
          </a>
        </div>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa;">
        <p style="font-size: 12px; color: #64748b; margin: 0; font-weight: 600;">SocialPilot &bull; SuperMailBox Infrastructure</p>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'automation_created',
    name: 'SocialPilot AutoDM Automation Created',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'SocialPilot AutoDM',
        subject: 'AutoDM Automation Active',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AutoDM Automation Active</title>
  <style>
    @import url("https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&display=swap");
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #ffffff; font-family: "Outfit", -apple-system, sans-serif; }
    table { border-collapse: collapse !important; }
    @media screen and (max-width: 620px) {
      .mobile-padding { padding-left: 16px !important; padding-right: 16px !important; }
      .mobile-hero-padding { padding: 24px 16px !important; }
      .mobile-hero-title { font-size: 22px !important; }
      .cta-button { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; padding: 13px 16px !important; }
    }
  </style>
</head>
<body style="background-color: #ffffff; margin: 0; padding: 0; font-family: 'Outfit', -apple-system, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    AutoDM Automation VIP Early Access is now active and responding to user comments.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #ffffff; margin: 0;">
    <!-- Hero Banner (Full Width) -->
    <tr>
      <td style="padding: 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background: #0f172a; background: linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #4f46e5 100%);">
          <tr>
            <td class="mobile-hero-padding" style="padding: 32px 24px; color: #ffffff; text-align: left;">
              <h1 class="mobile-hero-title" style="font-size: 24px; font-weight: 800; line-height: 1.25; margin: 0 0 8px 0; color: #ffffff; letter-spacing: -0.4px;">
                AutoDM Engine Activated!
              </h1>
              <p style="margin: 0; font-size: 13.5px; color: #c7d2fe; line-height: 1.5; max-width: 520px;">
                Your automation rule <strong>VIP Early Access</strong> is live and actively converting post commenters into private leads.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <!-- Spacer -->
    <tr><td style="height: 24px; font-size: 0; line-height: 0;">&nbsp;</td></tr>
    <!-- Content -->
    <tr>
      <td class="mobile-padding" style="padding: 0 24px;">
        <!-- Real Engine Highlights Box -->
        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px; margin-bottom: 20px;">
          <h4 style="font-size: 13.5px; font-weight: 700; color: #166534; margin: 0 0 6px 0;">Active Engine Capabilities:</h4>
          <p style="font-size: 13px; color: #15803d; margin: 0; line-height: 1.6;">
            &bull; <strong>Dual-Action Reply:</strong> Dispatches public comment reply + instant private DM.<br>
            &bull; <strong>Follower-Gate Verification:</strong> Checks if user follows your account before delivering the link.<br>
            &bull; <strong>Ecosystem CRM Sync:</strong> Automatically captures commenter details into your CRM.
          </p>
        </div>

        <div style="text-align: center; margin: 24px 0 28px 0;">
          <a href="https://social.getaipilot.in/autodm" class="cta-button" style="display: inline-block; background: linear-gradient(135deg, #4338ca 0%, #4f46e5 100%); color: #ffffff; font-size: 14.5px; font-weight: 700; text-decoration: none; padding: 12px 32px; border-radius: 8px; box-shadow: 0 4px 14px rgba(79, 70, 229, 0.35);">
            Manage AutoDM Automations &rarr;
          </a>
        </div>
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="padding: 24px; border-top: 1px solid #f1f5f9; text-align: center; background-color: #fafafa;">
        <p style="font-size: 12px; color: #64748b; margin: 0; font-weight: 600;">SocialPilot AutoDM Engine &bull; SuperMailBox CPaaS</p>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'broadcast_notification',
    name: 'SocialPilot Broadcast Published Notification',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'QuickPost Broadcast',
        subject: 'Post Published Notice',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Post Published: {{campaign_name}}</title>
</head>
<body style="margin:0;padding:0;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#ffffff;">
    Your campaign {{campaign_name}} is now live across your connected channels.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;margin:0;background-color:#ffffff;">
    <tr>
      <td style="background-color:#111827;padding:24px 20px;">
        <p style="margin:0 0 6px 0;font-size:11px;font-weight:600;letter-spacing:0.06em;text-transform:uppercase;color:#9ca3af;">Social Broadcast</p>
        <h1 style="margin:0 0 6px 0;font-size:20px;font-weight:600;line-height:1.3;color:#ffffff;letter-spacing:-0.02em;">Post Successfully Published</h1>
        <p style="margin:0;font-size:14px;line-height:1.55;color:#d1d5db;">Hi {{name}}, your social broadcast campaign <strong style="color:#ffffff;font-weight:600;">{{campaign_name}}</strong> has been published across your connected channels.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:20px;">
        <div style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-left:4px solid #111827;border-radius:8px;padding:14px 16px;margin-bottom:24px;">
          <p style="margin:0 0 4px 0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#475569;">Published Campaign</p>
          <p style="margin:0 0 6px 0;font-size:16px;font-weight:700;color:#0F172A;word-break:break-word;">{{campaign_name}}</p>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#475569;">Your campaign is live across connected accounts. Track reach and engagement anytime.</p>
        </div>
        <div style="text-align:center;">
          <a href="https://social.getaipilot.in/broadcasts" style="display:inline-block;background-color:#111827;color:#ffffff;font-size:13.5px;font-weight:500;text-decoration:none;padding:10px 18px;border-radius:6px;">View Analytics</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 20px;border-top:1px solid #f1f5f9;font-size:12px;color:#9ca3af;">
        GetAiPilot &middot; SocialPilot
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'getaipilot_welcome',
    name: 'GetAiPilot Core Welcome',
    category: 'marketing',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GetAiPilot Team',
        subject: 'Welcome to GetAiPilot',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to GetAiPilot</title>
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="display: none; max-height: 0px; overflow: hidden; font-size: 1px; line-height: 1px; color: #ffffff;">
    Thanks for signing up for GetAiPilot! We are thrilled to help you automate and grow your business operations.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin: 0; background-color: #ffffff;">
    <tr>
      <td style="padding: 24px 20px; text-align: left;">
        <h1 style="margin: 0 0 20px 0; font-size: 24px; font-weight: 700; color: #0f172a; letter-spacing: -0.4px; line-height: 1.3;">
          Welcome to GetAiPilot!
        </h1>
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #334155;">Hey {{name}},</p>
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #334155;">Thanks for signing up for GetAiPilot! We are thrilled to help you automate and grow your business operations.</p>
        <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.65; color: #334155;">Here are the key platforms you can explore right now:</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 28px;">
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP Telegram Automation:</strong> Monetize, track, and automate your Telegram groups and channels.</td>
          </tr>
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP Custom CRM:</strong> Deploy an all-in-one CRM engine with invoicing, payroll, and leads management.</td>
          </tr>
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP-WhatsApp Pilot:</strong> Hook up WhatsApp Business API to send broadcasts and auto-replies.</td>
          </tr>
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP-Social Pilot:</strong> Schedule, broadcast, and auto-publish content across Instagram, LinkedIn, X, and Facebook.</td>
          </tr>
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto 32px auto;">
          <tr>
            <td align="center" style="background-color: #2563eb; border-radius: 8px;">
              <a href="https://getaipilot.in/dashboard" style="display: inline-block; padding: 13px 36px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">Go to Dashboard &rarr;</a>
            </td>
          </tr>
        </table>
        <div style="border-top: 1px solid #f1f5f9; padding-top: 20px; text-align: center; font-size: 13px; color: #94a3b8; line-height: 1.5;">
          GetAiPilot Team &copy; 2026 &middot; <a href="{{unsubscribe_url}}" style="color: #94a3b8; text-decoration: underline;">Unsubscribe</a>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'getaipilot_feature_announce',
    name: 'GetAiPilot Feature Announcement',
    category: 'marketing',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'Product Team',
        subject: 'New Features Released',
        html_source: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin: 0; padding: 0; background-color: #ffffff; font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <tr>
    <td style="padding: 28px 20px;">
      <div style="margin-bottom: 14px;">
        <span style="display: inline-block; white-space: nowrap; background-color: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; padding: 5px 12px; border-radius: 999px; font-weight: 700; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase;">Product Update</span>
      </div>
      <h1 style="margin: 0 0 10px; color: #0F172A; font-size: 24px; font-weight: 700; line-height: 1.25; letter-spacing: -0.025em;">New Autonomous Features Live</h1>
      <p style="margin: 0 0 24px; color: #475569; font-size: 14px; line-height: 1.6;">We have rolled out new AI orchestration capabilities to boost execution speed and team productivity.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; border-top: 1px solid #E2E8F0; margin-bottom: 24px;">
        <tr>
          <td style="padding: 14px 0; border-bottom: 1px solid #F1F5F9;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="34" valign="top" style="padding-top: 2px;">
                  <img src="https://img.icons8.com/ios-filled/48/0D4F3C/workflow.png" width="20" height="20" alt="Workflow" style="display: block; border: 0;" />
                </td>
                <td valign="top">
                  <p style="margin: 0 0 2px; font-size: 14px; font-weight: 600; color: #0F172A;">Multi-Step Orchestration</p>
                  <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #64748B;">Chain autonomous tasks reliably across your workspace tools.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding: 14px 0; border-bottom: 1px solid #F1F5F9;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="34" valign="top" style="padding-top: 2px;">
                  <img src="https://img.icons8.com/ios-filled/48/0D4F3C/lightning-bolt.png" width="20" height="20" alt="Speed" style="display: block; border: 0;" />
                </td>
                <td valign="top">
                  <p style="margin: 0 0 2px; font-size: 14px; font-weight: 600; color: #0F172A;">Faster Execution Engine</p>
                  <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #64748B;">Lower latency responses with streamlined context routing.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="padding: 14px 0; border-bottom: 1px solid #E2E8F0;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td width="34" valign="top" style="padding-top: 2px;">
                  <img src="https://img.icons8.com/ios-filled/48/0D4F3C/combo-chart.png" width="20" height="20" alt="Analytics" style="display: block; border: 0;" />
                </td>
                <td valign="top">
                  <p style="margin: 0 0 2px; font-size: 14px; font-weight: 600; color: #0F172A;">Real-Time Insights</p>
                  <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #64748B;">Monitor throughput, status, and outcomes at a glance.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
      <p style="margin: 0; font-size: 12px; color: #94A3B8; text-align: center;">
        <a href="{{unsubscribe_url}}" style="color: #64748B; text-decoration: underline;">Unsubscribe</a>
      </p>
    </td>
  </tr>
</table>`
      }
    ]
  },
  {
    key: 'billing_receipt',
    name: 'GetAiPilot Billing Receipt',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'Billing System',
        subject: 'Billing Receipt',
        html_source: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin: 0; padding: 0; background-color: #ffffff; font-family: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <tr>
    <td style="padding: 28px 20px;">
      <div style="margin-bottom: 14px;">
        <span style="display: inline-block; white-space: nowrap; background-color: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; padding: 5px 12px; border-radius: 999px; font-weight: 700; font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase;">Payment Confirmed</span>
      </div>
      <h1 style="margin: 0 0 10px; color: #0F172A; font-size: 24px; font-weight: 700; line-height: 1.25; letter-spacing: -0.025em;">Payment Received</h1>
      <p style="margin: 0 0 22px; color: #475569; font-size: 14px; line-height: 1.6;">Hi <strong style="color: #0F172A;">{{name}}</strong>, we have processed your payment successfully. Here is your transaction summary:</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 10px; margin-bottom: 24px;">
        <tr>
          <td style="padding: 14px 18px; border-bottom: 1px solid #E2E8F0;">
            <p style="margin: 0 0 4px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;">Invoice Number</p>
            <p style="margin: 0; font-size: 15px; font-weight: 600; color: #0F172A; word-break: break-word; overflow-wrap: anywhere;">{{invoice_id}}</p>
          </td>
        </tr>
        <tr>
          <td style="padding: 14px 18px;">
            <p style="margin: 0 0 4px; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: #64748B;">Total Paid</p>
            <p style="margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.02em; color: #047857; word-break: break-word;">{{amount}}</p>
          </td>
        </tr>
      </table>
      <div style="margin-bottom: 26px;">
        <a href="https://getaipilot.com/billing" style="display: inline-block; background-color: #0F172A; color: #FFFFFF; font-weight: 600; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-size: 14px;">Download Invoice PDF</a>
      </div>
      <div style="border-top: 1px solid #E2E8F0; padding-top: 16px;">
        <p style="margin: 0; color: #94A3B8; font-size: 12px; line-height: 1.5;">Billing Services &middot; Automated Payment Receipt</p>
      </div>
    </td>
  </tr>
</table>`
      }
    ]
  },
  {
    key: 'product_announcement',
    name: 'GetAiPilot Product Update Announcement',
    category: 'marketing',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'Product Team',
        subject: 'Product Update',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Product Update</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #ffffff; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    table { border-collapse: collapse !important; }
    @media screen and (max-width: 600px) {
      .hero-td { padding: 28px 16px !important; }
      .hero-title { font-size: 22px !important; }
      .content-td { padding: 24px 16px !important; }
      .cta-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; padding: 13px 16px !important; }
      .footer-td { padding: 20px 16px !important; }
    }
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
  <div style="display:none; max-height:0; overflow:hidden; font-size:1px; color:#ffffff;">
    New Autonomous Features Live — Explore our latest AI orchestration updates.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; background-color: #ffffff; margin: 0;">
    <!-- Minimal Executive Hero -->
    <tr>
      <td class="hero-td" style="background-color: #0D4F3C; background: linear-gradient(135deg, #064e3b 0%, #0D4F3C 55%, #059669 100%); padding: 36px 24px; text-align: left;">
        <div style="max-width: 560px; margin: 0 auto;">
          <h1 class="hero-title" style="color: #ffffff; font-size: 26px; font-weight: 700; margin: 0 0 10px 0; line-height: 1.25; letter-spacing: -0.02em;">
            New Autonomous Features Live
          </h1>
          <p style="color: #d1fae5; font-size: 14.5px; line-height: 1.6; margin: 0;">
            We've launched new AI orchestration capabilities to streamline your workflows and boost productivity.
          </p>
        </div>
      </td>
    </tr>

    <!-- Release Highlights -->
    <tr>
      <td class="content-td" style="padding: 32px 24px; background-color: #ffffff;">
        <div style="max-width: 560px; margin: 0 auto;">
          <p style="font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #64748b; margin: 0 0 18px 0;">
            What&rsquo;s New in This Release
          </p>

          <!-- Item 1 -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="padding-bottom: 16px; border-bottom: 1px solid #f1f5f9;">
            <tr>
              <td width="44" valign="top" style="padding-bottom: 16px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="center" valign="middle" style="width: 38px; height: 38px; background-color: #ecfdf5; border-radius: 10px;">
                      <img src="https://img.icons8.com/ios-filled/48/0D4F3C/workflow.png" width="20" height="20" alt="Orchestration" style="display: block; margin: 0 auto; width: 20px; height: 20px;" />
                    </td>
                  </tr>
                </table>
              </td>
              <td valign="top" style="padding-left: 12px; padding-bottom: 16px;">
                <h3 style="margin: 0 0 4px 0; font-size: 15px; font-weight: 700; color: #0f172a;">Autonomous Workflow Orchestration</h3>
                <p style="margin: 0; font-size: 13.5px; color: #475569; line-height: 1.5;">Chain multi-step AI actions with automatic context handoffs and fewer manual triggers.</p>
              </td>
            </tr>
          </table>

          <!-- Item 2 -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="padding-top: 16px; padding-bottom: 16px; border-bottom: 1px solid #f1f5f9;">
            <tr>
              <td width="44" valign="top" style="padding-top: 16px; padding-bottom: 16px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="center" valign="middle" style="width: 38px; height: 38px; background-color: #ecfdf5; border-radius: 10px;">
                      <img src="https://img.icons8.com/ios-filled/48/0D4F3C/lightning-bolt.png" width="20" height="20" alt="Speed" style="display: block; margin: 0 auto; width: 20px; height: 20px;" />
                    </td>
                  </tr>
                </table>
              </td>
              <td valign="top" style="padding-left: 12px; padding-top: 16px; padding-bottom: 16px;">
                <h3 style="margin: 0 0 4px 0; font-size: 15px; font-weight: 700; color: #0f172a;">Faster Execution Engine</h3>
                <p style="margin: 0; font-size: 13.5px; color: #475569; line-height: 1.5;">Optimized pipeline scheduling delivers lower latency across high-volume workloads.</p>
              </td>
            </tr>
          </table>

          <!-- Item 3 -->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="padding-top: 16px;">
            <tr>
              <td width="44" valign="top" style="padding-top: 16px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td align="center" valign="middle" style="width: 38px; height: 38px; background-color: #ecfdf5; border-radius: 10px;">
                      <img src="https://img.icons8.com/ios-filled/48/0D4F3C/combo-chart.png" width="20" height="20" alt="Analytics" style="display: block; margin: 0 auto; width: 20px; height: 20px;" />
                    </td>
                  </tr>
                </table>
              </td>
              <td valign="top" style="padding-left: 12px; padding-top: 16px;">
                <h3 style="margin: 0 0 4px 0; font-size: 15px; font-weight: 700; color: #0f172a;">Real-Time Telemetry &amp; Insights</h3>
                <p style="margin: 0; font-size: 13.5px; color: #475569; line-height: 1.5;">Monitor run health, throughput, and completion metrics from one unified view.</p>
              </td>
            </tr>
          </table>

          <!-- Clean Primary CTA -->
          <div style="text-align: center; margin: 28px 0 6px 0;">
            <a href="https://getaipilot.in/dashboard" class="cta-btn" style="display: inline-block; background-color: #0D4F3C; color: #ffffff; font-size: 14px; font-weight: 600; text-decoration: none; padding: 13px 28px; border-radius: 8px;">
              Explore New Features &rarr;
            </a>
          </div>
        </div>
      </td>
    </tr>

    <!-- Minimal Footer -->
    <tr>
      <td class="footer-td" style="background-color: #fafafa; border-top: 1px solid #f1f5f9; padding: 22px 24px; text-align: center;">
        <p style="font-size: 12px; color: #64748b; margin: 0 0 6px 0;">
          You are receiving this email because you subscribed to product updates.
        </p>
        <p style="font-size: 12px; color: #94a3b8; margin: 0;">
          <a href="{{unsubscribe_url}}" style="color: #64748b; text-decoration: underline;">Unsubscribe</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },
  {
    key: 'getaipilot_welcome',
    name: 'GetAiPilot Core Welcome',
    category: 'marketing',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'GetAiPilot Team',
        subject: 'Welcome to GetAiPilot',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to GetAiPilot</title>
</head>
<body style="margin: 0; padding: 0; background-color: #ffffff; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="display: none; max-height: 0px; overflow: hidden; font-size: 1px; line-height: 1px; color: #ffffff;">
    Thanks for signing up for GetAiPilot! We are thrilled to help you automate and grow your business operations.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width: 100%; margin: 0; background-color: #ffffff;">
    <tr>
      <td style="padding: 24px 20px; text-align: left;">
        <h1 style="margin: 0 0 20px 0; font-size: 24px; font-weight: 700; color: #0f172a; letter-spacing: -0.4px; line-height: 1.3;">
          Welcome to GetAiPilot!
        </h1>
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #334155;">Hey {{name}},</p>
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.65; color: #334155;">Thanks for signing up for GetAiPilot! We are thrilled to help you automate and grow your business operations.</p>
        <p style="margin: 0 0 20px 0; font-size: 15px; line-height: 1.65; color: #334155;">Here are the key platforms you can explore right now:</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 28px;">
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP Telegram Automation:</strong> Monetize, track, and automate your Telegram groups and channels.</td>
          </tr>
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP Custom CRM:</strong> Deploy an all-in-one CRM engine with invoicing, payroll, and leads management.</td>
          </tr>
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP-WhatsApp Pilot:</strong> Hook up WhatsApp Business API to send broadcasts and auto-replies.</td>
          </tr>
          <tr>
            <td style="width: 16px; vertical-align: top; padding: 6px 0; font-size: 16px; color: #2563eb; line-height: 1.6;">&bull;</td>
            <td style="vertical-align: top; padding: 6px 0 6px 8px; font-size: 14px; line-height: 1.6; color: #334155;"><strong style="color: #0f172a;">GAP-Social Pilot:</strong> Schedule, broadcast, and auto-publish content across Instagram, LinkedIn, X, and Facebook.</td>
          </tr>
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin: 0 auto 32px auto;">
          <tr>
            <td align="center" style="background-color: #2563eb; border-radius: 8px;">
              <a href="https://getaipilot.in/dashboard" style="display: inline-block; padding: 13px 36px; font-size: 15px; font-weight: 600; color: #ffffff; text-decoration: none; border-radius: 8px;">Go to Dashboard &rarr;</a>
            </td>
          </tr>
        </table>
        <div style="border-top: 1px solid #f1f5f9; padding-top: 20px; text-align: center; font-size: 13px; color: #94a3b8; line-height: 1.5;">
          GetAiPilot Team &copy; 2026 &middot; <a href="{{unsubscribe_url}}" style="color: #94a3b8; text-decoration: underline;">Unsubscribe</a>
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`
      }
    ]
  },

  {
    key: 'getaipilot_complete_onboarding',
    name: 'GetAiPilot Complete Onboarding',
    category: 'transactional',
    versions: [
      {
        version_number: 1,
        status: 'live',
        created_by: 'Admin',
        subject: 'Complete Your Setup',
        html_source: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Complete your onboarding</title>
</head>
<body style="margin:0; padding:0; background-color:#f6f3ee; font-family: 'Helvetica Neue', Arial, sans-serif;">

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f6f3ee; padding:40px 0;">
    <tr>
      <td align="center">

        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="background-color:#ffffff; border-radius:8px; overflow:hidden;">

          <!-- Logo -->
          <tr>
            <td align="center" style="padding:40px 40px 30px 40px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle" style="padding-right:12px;">
                    <div style="width:44px; height:44px; border-radius:50%; background-color:#f47c20;"></div>
                  </td>
                  <td valign="middle">
                    <span style="font-size:26px; font-weight:600; color:#2b2b2b; letter-spacing:-0.5px;">getaipilot</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Illustration -->
          <tr>
            <td align="center" style="padding:0 40px 30px 40px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f7d451; border-radius:16px;">
                <tr>
                  <td align="center" style="padding:50px 20px; position:relative;">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="font-size:28px; padding-right:15px; vertical-align:top;">&#10022;</td>
                        <td style="vertical-align:middle;">
                          <div style="width:90px; height:90px; border-radius:50%; background-color:#f47c20; position:relative;">
                            <div style="position:relative; top:38px; left:22px; width:45px; height:8px; border-top:4px solid #d9631a; border-radius:50%; border-bottom:none; transform:rotate(0deg);"></div>
                          </div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Heading -->
          <tr>
            <td align="center" style="padding:0 40px 20px 40px;">
              <h1 style="margin:0; font-size:34px; line-height:1.3; color:#2b2b2b; font-weight:700;">
                Complete your<br>onboarding
              </h1>
            </td>
          </tr>

          <!-- Body text -->
          <tr>
            <td align="center" style="padding:0 50px 30px 50px;">
              <p style="margin:0; font-size:16px; line-height:1.6; color:#5b5b5b;">
                You're just a few steps away from getting the most out of GetAiPilot. Finish setting up your profile and preferences so we can personalize your AI workflow automation.
              </p>
            </td>
          </tr>

          <!-- Button -->
          <tr>
            <td align="center" style="padding:0 40px 50px 40px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="background-color:#f47c20; border-radius:30px;">
                    <a href="{{ConfirmationURL}}" style="display:inline-block; padding:16px 40px; font-size:16px; font-weight:700; color:#ffffff; text-decoration:none;">
                      Complete onboarding
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Help text -->
          <tr>
            <td align="center" style="padding:0 50px 30px 50px;">
              <p style="margin:0; font-size:14px; line-height:1.6; color:#8a8a8a;">
                If you have any questions, please visit our
                <a href="#" style="color:#f47c20; text-decoration:none;">FAQs</a>
                or email us at
                <a href="mailto:support@getaipilot.com" style="color:#f47c20; text-decoration:none;">support@getaipilot.com</a>.
                Our team can answer questions about your account or help you with your setup.
              </p>
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding:0 50px;">
              <hr style="border:none; border-top:1px solid #e5e5e5; margin:0;">
            </td>
          </tr>

          <!-- Social icons -->
          <tr>
            <td align="center" style="padding:30px 40px 20px 40px;">
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding:0 10px;"><a href="#" style="color:#2b2b2b; text-decoration:none; font-size:18px;">&#9679;</a></td>
                  <td style="padding:0 10px;"><a href="#" style="color:#2b2b2b; text-decoration:none; font-size:18px;">&#9633;</a></td>
                  <td style="padding:0 10px;"><a href="#" style="color:#2b2b2b; text-decoration:none; font-size:18px;">&#9673;</a></td>
                  <td style="padding:0 10px;"><a href="#" style="color:#2b2b2b; text-decoration:none; font-size:18px;">&#9654;</a></td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer links -->
          <tr>
            <td align="center" style="padding:0 40px 25px 40px;">
              <p style="margin:0; font-size:13px; color:#2b2b2b;">
                <a href="#" style="color:#2b2b2b; text-decoration:none; font-weight:600;">My Account</a>
                &nbsp;|&nbsp;
                <a href="#" style="color:#2b2b2b; text-decoration:none; font-weight:600;">How it works</a>
                &nbsp;|&nbsp;
                <a href="#" style="color:#2b2b2b; text-decoration:none; font-weight:600;">FAQs</a>
                &nbsp;|&nbsp;
                <a href="#" style="color:#2b2b2b; text-decoration:none; font-weight:600;">T&amp;Cs</a>
                &nbsp;|&nbsp;
                <a href="#" style="color:#2b2b2b; text-decoration:none; font-weight:600;">Privacy Policy</a>
              </p>
            </td>
          </tr>

          <!-- Legal footer -->
          <tr>
            <td align="center" style="padding:0 40px 40px 40px;">
              <p style="margin:0; font-size:11px; line-height:1.7; color:#b0b0b0;">
                You have received this email as a registered user of GetAiPilot&reg;<br>
                GetAiPilot, Inc., 123 Main Street, San Francisco, CA 94105 United States.<br>
                Delaware Corporation State File # 5271511<br>
                &copy; 2026 GetAiPilot Inc.<br>
                All rights reserved.
              </p>
            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>

</body>
</html>`
      }
    ]
  },
];

async function runSeed() {
  console.log('Seeding templates into Supabase...');

  // Get the product ID for getaipilot
  const { data: product } = await supabase.from('products').select('id').eq('code', 'getaipilot').single();

  if (!product) {
    console.error('Error: Product getaipilot not found. Cannot seed templates.');
    process.exit(1);
  }

  // Explicitly delete ONLY redundant social media duplicate keys
  const obsoleteSocialKeys = ['quickpost_publish_success', 'quickpost_account_connected', 'socialpilot_broadcast_published', 'socialpilot_whatsapp_broadcast', 'test'];

  const { data: existingTemplates } = await supabase
    .from('email_templates')
    .select('id, key')
    .eq('product_id', product.id);

  if (existingTemplates && existingTemplates.length > 0) {
    const toDelete = existingTemplates.filter(t => obsoleteSocialKeys.includes(t.key));
    for (const obsolete of toDelete) {
      console.log(`Cleaning up redundant social template from DB: ${obsolete.key}`);
      await supabase.from('template_versions').delete().eq('template_id', obsolete.id);
      await supabase.from('email_templates').delete().eq('id', obsolete.id);
    }
  }

  for (const tmpl of DEMO_TEMPLATES) {
    // Upsert Template
    const { data: insertedTmpl, error: tmplErr } = await supabase
      .from('email_templates')
      .upsert({
        product_id: product.id,
        key: tmpl.key,
        category: tmpl.category
      }, { onConflict: 'product_id,key' })
      .select('id').single();

    if (tmplErr) {
      console.error('Error inserting template', tmpl.key, tmplErr);
      continue;
    }

    const templateId = insertedTmpl.id;

    // Insert Version
    for (const v of tmpl.versions) {
      const { error: vErr } = await supabase
        .from('template_versions')
        .upsert({
          template_id: templateId,
          version_number: v.version_number,
          subject: v.subject,
          html_source: v.html_source,
          status: v.status,
          created_by: v.created_by
        }, { onConflict: 'template_id,version_number' });

      if (vErr) {
        console.error('Error inserting version for', tmpl.key, vErr);
      }
    }
  }

  console.log('Seed complete!');
}

runSeed().catch(console.error);
