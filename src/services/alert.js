const nodemailer = require('nodemailer');
const AlertModel = require('../models/alert');

const alertService = {
  async sendFailureAlert(account, errorMessage, run) {
    const settings = AlertModel.get();
    if (!settings || !settings.enabled) return;

    const transporter = nodemailer.createTransport({
      host: settings.smtp_host,
      port: settings.smtp_port,
      secure: !!settings.smtp_secure,
      auth: {
        user: settings.smtp_user,
        pass: settings.smtp_pass,
      },
    });

    const subject = `[iBack] Backup failed for ${account.name}`;
    const html = `
      <h2>Backup Failure Alert</h2>
      <p><strong>Account:</strong> ${escapeHtml(account.name)} (${escapeHtml(account.username)}@${escapeHtml(account.host)})</p>
      <p><strong>Version ID:</strong> ${escapeHtml(run.version_id)}</p>
      <p><strong>Started:</strong> ${escapeHtml(run.started_at)}</p>
      <p><strong>Error:</strong></p>
      <pre>${escapeHtml(errorMessage)}</pre>
      <p>Please check the iBack dashboard for more details.</p>
    `;

    await transporter.sendMail({
      from: settings.from_address,
      to: settings.to_address,
      subject,
      html,
    });
  },

  async testConnection() {
    const settings = AlertModel.get();
    if (!settings) throw new Error('Alert settings not configured');

    const transporter = nodemailer.createTransport({
      host: settings.smtp_host,
      port: settings.smtp_port,
      secure: !!settings.smtp_secure,
      auth: {
        user: settings.smtp_user,
        pass: settings.smtp_pass,
      },
    });

    await transporter.verify();

    await transporter.sendMail({
      from: settings.from_address,
      to: settings.to_address,
      subject: '[iBack] Test Alert',
      html: '<p>This is a test alert from iBack. If you received this, alerts are working correctly.</p>',
    });

    return true;
  },
};

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = alertService;
