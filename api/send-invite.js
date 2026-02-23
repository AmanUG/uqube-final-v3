// api/send-invite.js - Vercel Serverless Function
// Sends group invite emails via Brevo (Sendinblue) API

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { email, groupName, inviteToken, creatorName, contributionAmount, depositAmount, cycleFrequency } = req.body;

  if (!email || !groupName || !inviteToken) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const BREVO_API_KEY = process.env.BREVO_API_KEY;
  if (!BREVO_API_KEY) {
    console.error('BREVO_API_KEY not set');
    return res.status(500).json({ error: 'Email service not configured' });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://uqube-app.vercel.app';
  const acceptUrl = `${appUrl}/invite.html?token=${inviteToken}&action=accept`;
  const declineUrl = `${appUrl}/invite.html?token=${inviteToken}&action=decline`;

  const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>You're invited to join ${groupName} on U'Qube</title>
  <style>
    body { font-family: 'Helvetica Neue', Arial, sans-serif; background: #0a0a0a; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #111; border-radius: 16px; overflow: hidden; border: 1px solid #222; }
    .header { background: linear-gradient(135deg, #6c3de8 0%, #a855f7 100%); padding: 40px 32px; text-align: center; }
    .logo { font-size: 28px; font-weight: 900; color: white; letter-spacing: -1px; margin-bottom: 8px; }
    .header-subtitle { color: rgba(255,255,255,0.8); font-size: 14px; }
    .body { padding: 32px; }
    .greeting { font-size: 22px; font-weight: 700; color: #fff; margin-bottom: 16px; }
    .text { color: #888; font-size: 15px; line-height: 1.6; margin-bottom: 24px; }
    .info-box { background: #1a1a1a; border: 1px solid #2a2a2a; border-radius: 12px; padding: 20px; margin-bottom: 28px; }
    .info-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid #222; }
    .info-row:last-child { border-bottom: none; }
    .info-label { color: #666; font-size: 13px; }
    .info-value { color: #fff; font-size: 14px; font-weight: 600; }
    .buttons { display: flex; gap: 12px; margin-top: 24px; }
    .btn-accept { flex: 1; background: linear-gradient(135deg, #6c3de8, #a855f7); color: white; padding: 16px; border-radius: 10px; text-decoration: none; text-align: center; font-weight: 700; font-size: 15px; display: block; }
    .btn-decline { flex: 1; background: #1a1a1a; color: #888; padding: 16px; border-radius: 10px; text-decoration: none; text-align: center; font-weight: 600; font-size: 15px; border: 1px solid #333; display: block; }
    .footer { padding: 20px 32px; border-top: 1px solid #1a1a1a; text-align: center; }
    .footer-text { color: #444; font-size: 12px; }
    .highlight { color: #a855f7; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">U'Qube</div>
      <div class="header-subtitle">Group Savings Platform</div>
    </div>
    <div class="body">
      <div class="greeting">You've been invited! 🎉</div>
      <p class="text">
        <span class="highlight">${creatorName || 'A friend'}</span> has invited you to join their savings group on U'Qube — a rotating savings platform where everyone contributes and everyone wins.
      </p>
      <div class="info-box">
        <div class="info-row">
          <span class="info-label">Group Name</span>
          <span class="info-value">${groupName}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Contribution Amount</span>
          <span class="info-value">£${contributionAmount} / ${cycleFrequency || 'month'}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Refundable Deposit</span>
          <span class="info-value">£${depositAmount}</span>
        </div>
      </div>
      <p class="text">
        Once all members accept and pay their deposits, the group will spin a wheel to determine the payout order. Each cycle, one member receives the full pot!
      </p>
      <div class="buttons">
        <a href="${acceptUrl}" class="btn-accept">✓ Accept Invite</a>
        <a href="${declineUrl}" class="btn-decline">✗ Decline</a>
      </div>
    </div>
    <div class="footer">
      <p class="footer-text">This invite expires in 7 days. U'Qube — Save together, grow together.</p>
    </div>
  </div>
</body>
</html>`;

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: "U'Qube", email: 'noreply@uqube.app' },
        to: [{ email: email }],
        subject: `You're invited to join "${groupName}" on U'Qube`,
        htmlContent: emailHtml,
      }),
    });

    if (!response.ok) {
      const errData = await response.json();
      console.error('Brevo error:', errData);
      return res.status(500).json({ error: 'Failed to send email', details: errData });
    }

    const data = await response.json();
    return res.status(200).json({ success: true, messageId: data.messageId });
  } catch (err) {
    console.error('Send invite error:', err);
    return res.status(500).json({ error: err.message });
  }
}
