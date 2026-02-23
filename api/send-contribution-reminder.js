// api/send-contribution-reminder.js - Vercel Serverless Function
// Sends contribution reminder emails to group members via Brevo API

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { members, groupName, groupId, amount, dueDate, cycleNumber } = req.body;
  // members: [{email, name}]

  if (!members || !groupName || !amount) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const BREVO_API_KEY = process.env.BREVO_API_KEY;
  if (!BREVO_API_KEY) {
    return res.status(500).json({ error: 'Email service not configured' });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://uqube-app.vercel.app';
  const dashboardUrl = `${appUrl}/dashboard.html?groupId=${groupId}`;
  const formattedDue = dueDate ? new Date(dueDate).toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'Soon';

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
    .header { background: linear-gradient(135deg, #059669 0%, #10b981 100%); padding: 32px; text-align: center; }
    .logo { font-size: 24px; font-weight: 900; color: white; letter-spacing: -1px; }
    .body { padding: 32px; }
    .title { font-size: 22px; font-weight: 700; color: #fff; margin-bottom: 12px; }
    .text { color: #888; font-size: 15px; line-height: 1.6; margin-bottom: 20px; }
    .amount-box { background: rgba(16,185,129,0.1); border: 1px solid rgba(16,185,129,0.3); border-radius: 12px; padding: 24px; text-align: center; margin: 20px 0; }
    .amount-label { color: #888; font-size: 12px; text-transform: uppercase; letter-spacing: 1px; }
    .amount-value { color: #10b981; font-size: 36px; font-weight: 900; margin: 8px 0; }
    .due-label { color: #666; font-size: 14px; }
    .due-value { color: #fff; font-size: 15px; font-weight: 600; }
    .btn { display: block; background: linear-gradient(135deg, #059669, #10b981); color: white; padding: 16px 32px; border-radius: 10px; text-decoration: none; text-align: center; font-weight: 700; font-size: 16px; margin-top: 24px; }
    .footer { padding: 20px 32px; text-align: center; }
    .footer-text { color: #444; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="logo">U'Qube 💰</div>
    </div>
    <div class="body">
      <div class="title">Contribution Due — Cycle ${cycleNumber || ''}</div>
      <p class="text">
        Hi ${member.name || 'there'}! Your contribution for <strong style="color:#fff">${groupName}</strong> is due. 
        Keep the group going strong by paying on time!
      </p>
      <div class="amount-box">
        <div class="amount-label">Amount Due</div>
        <div class="amount-value">£${amount}</div>
        <div class="due-label">Due by: <span class="due-value">${formattedDue}</span></div>
      </div>
      <p class="text">
        🔄 Paying on time keeps the cycle healthy and ensures everyone gets their payout as scheduled. 
        Your group is counting on you!
      </p>
      <a href="${dashboardUrl}" class="btn">Pay Contribution Now →</a>
    </div>
    <div class="footer">
      <p class="footer-text">U'Qube — Save together, grow together. If you've already paid, ignore this message.</p>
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
          subject: `💰 Contribution Due: £${amount} for "${groupName}"`,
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
