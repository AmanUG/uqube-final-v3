// api/send-wheel-notification.js - Vercel Serverless Function
// Sends wheel spin schedule emails to all group members via Brevo API

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { members, groupName, groupId, spinDateTime, creatorName } = req.body;
  // members: [{email, name}]

  if (!members || !groupName || !spinDateTime) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const BREVO_API_KEY = process.env.BREVO_API_KEY;
  if (!BREVO_API_KEY) {
    return res.status(500).json({ error: 'Email service not configured' });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://uqube-app.vercel.app';
  const dashboardUrl = `${appUrl}/dashboard.html?groupId=${groupId}`;

  const spinDate = new Date(spinDateTime);
  const formattedDate = spinDate.toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const formattedTime = spinDate.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  const results = [];
  
  for (const member of members) {
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: 'Helvetica Neue', Arial, sans-serif; background: #0a0a0a; margin: 0; padding: 20px; }
    .container { max-width: 600px; margin: 0 auto; background: #111; border-radius: 16px; overflow: hidden; border: 1px solid #222; }
    .header { background: linear-gradient(135deg, #6c3de8 0%, #a855f7 100%); padding: 40px 32px; text-align: center; }
    .logo { font-size: 28px; font-weight: 900; color: white; letter-spacing: -1px; }
    .body { padding: 32px; }
    .title { font-size: 24px; font-weight: 700; color: #fff; margin-bottom: 16px; }
    .text { color: #888; font-size: 15px; line-height: 1.6; margin-bottom: 20px; }
    .date-box { background: linear-gradient(135deg, rgba(108,61,232,0.2), rgba(168,85,247,0.2)); border: 1px solid rgba(168,85,247,0.4); border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0; }
    .date-label { color: #888; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 8px; }
    .date-value { color: #a855f7; font-size: 22px; font-weight: 700; }
    .time-value { color: #fff; font-size: 18px; font-weight: 600; margin-top: 4px; }
    .btn { display: block; background: linear-gradient(135deg, #6c3de8, #a855f7); color: white; padding: 16px 32px; border-radius: 10px; text-decoration: none; text-align: center; font-weight: 700; font-size: 16px; margin-top: 24px; }
    .footer { padding: 20px 32px; text-align: center; }
    .footer-text { color: #444; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">U'Qube 🎡</div>
    </div>
    <div class="body">
      <div class="title">Wheel Spin Scheduled!</div>
      <p class="text">
        The group <strong style="color:#fff">${groupName}</strong> is ready! ${creatorName} has scheduled the payout order wheel spin.
        Join the dashboard to watch live as your position is determined!
      </p>
      <div class="date-box">
        <div class="date-label">Wheel Spin Date</div>
        <div class="date-value">${formattedDate}</div>
        <div class="time-value">at ${formattedTime}</div>
      </div>
      <p class="text">
        🎡 The wheel will spin once for each member to determine who gets paid first, second, third... Be there to watch the magic happen!
      </p>
      <a href="${dashboardUrl}" class="btn">Watch the Wheel Spin Live →</a>
    </div>
    <div class="footer">
      <p class="footer-text">U'Qube — Save together, grow together.</p>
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
          to: [{ email: member.email, name: member.name || '' }],
          subject: `🎡 Wheel Spin Scheduled for "${groupName}" — ${formattedDate}`,
          htmlContent: emailHtml,
        }),
      });

      if (response.ok) {
        results.push({ email: member.email, success: true });
      } else {
        const err = await response.json();
        results.push({ email: member.email, success: false, error: err });
      }
    } catch (err) {
      results.push({ email: member.email, success: false, error: err.message });
    }
  }

  return res.status(200).json({ success: true, results });
}
