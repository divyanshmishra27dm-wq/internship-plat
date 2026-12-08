const nodemailer = require('nodemailer');
const DispatchedEmail = require('../models/DispatchedEmail');

/**
 * Generate HDFC Bank branded email HTML for mentor assignment
 */
const generateMentorAssignmentEmailHtml = ({ mentorName, students, centreName }) => {
  const studentRows = students.map((s, idx) => `
    <tr style="border-bottom: 1px solid #e2e8f0; ${idx % 2 === 0 ? 'background-color: #ffffff;' : 'background-color: #f8fafc;'}">
      <td style="padding: 12px 14px; font-weight: 600; color: #1e293b;">${s.studentName || s.name}</td>
      <td style="padding: 12px 14px; color: #475569;">${s.courseName}</td>
      <td style="padding: 12px 14px; text-align: center;">
        <span style="background-color: #dcfce7; color: #15803d; font-weight: 700; padding: 3px 8px; border-radius: 9999px; font-size: 12px;">
          ${s.courseScore || s.score}%
        </span>
      </td>
      <td style="padding: 12px 14px; color: #334155;">
        <div>${s.email}</div>
        <div style="font-size: 12px; color: #64748b;">${s.phone || s.mobile || 'N/A'}</div>
      </td>
      <td style="padding: 12px 14px;">
        <span style="display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; ${s.pool === 'PLACEMENT' ? 'background: #ede9fe; color: #6d28d9;' : 'background: #e0f2fe; color: #0369a1;'}">
          ${s.pool || 'INTERNSHIP'}
        </span>
      </td>
    </tr>
  `).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>HDFC Bank - Mentee Assignment Notice</title>
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; color: #1e293b;">
      <div style="max-width: 720px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.06); border: 1px solid #e2e8f0;">
        <!-- Header -->
        <div style="background: linear-gradient(135deg, #004c8f 0%, #002855 100%); padding: 28px 32px; color: #ffffff;">
          <table width="100%" cellpadding="0" cellspacing="0">
            <tr>
              <td>
                <div style="font-size: 22px; font-weight: 800; letter-spacing: -0.5px; display: flex; align-items: center;">
                  <span style="background: #ed1c24; color: #ffffff; padding: 4px 10px; border-radius: 4px; margin-right: 10px; font-size: 16px;">HDFC BANK</span>
                  Career Hub &bull; Internship Platform
                </div>
                <div style="font-size: 13px; color: #bae6fd; margin-top: 4px;">Placement Team Allocation &bull; Automated Dispatch</div>
              </td>
            </tr>
          </table>
        </div>

        <!-- Body -->
        <div style="padding: 32px;">
          <p style="font-size: 16px; color: #1e293b; margin-top: 0;">Dear <strong>${mentorName}</strong>,</p>
          <p style="font-size: 14px; color: #475569; line-height: 1.6;">
            The Placement Team has assigned <strong>${students.length} new mentee(s)</strong> to you at <strong>${centreName || 'Assigned HDFC Branch'}</strong>.
            Please review the collated candidate profiles, verify their initial goals, and guide them through their orientation on the HDFC Bank Career Hub.
          </p>

          <!-- Collated Table -->
          <div style="margin: 24px 0; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
            <table width="100%" cellpadding="0" cellspacing="0" style="font-size: 13px; border-collapse: collapse;">
              <thead>
                <tr style="background-color: #f8fafc; border-bottom: 2px solid #e2e8f0; text-align: left; color: #475569; font-weight: 700;">
                  <th style="padding: 12px 14px;">Student Name</th>
                  <th style="padding: 12px 14px;">Course Completed</th>
                  <th style="padding: 12px 14px; text-align: center;">Score</th>
                  <th style="padding: 12px 14px;">Contact Info</th>
                  <th style="padding: 12px 14px;">Assigned Track</th>
                </tr>
              </thead>
              <tbody>
                ${studentRows}
              </tbody>
            </table>
          </div>

          <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 16px; margin: 24px 0;">
            <h4 style="margin: 0 0 6px 0; color: #166534; font-size: 14px;">Next Steps for Mentors:</h4>
            <ul style="margin: 0; padding-left: 20px; font-size: 13px; color: #15803d; line-height: 1.6;">
              <li>Log in to the HDFC Internship Portal to inspect mentee profiles.</li>
              <li>Review and approve/disapprove weekly goals submitted by each mentee.</li>
              <li>Monitor daily attendance check-ins and review daily activity logs.</li>
            </ul>
          </div>

          <div style="text-align: center; margin: 32px 0 16px 0;">
            <a href="http://localhost:5173" style="background-color: #004c8f; color: #ffffff; text-decoration: none; padding: 12px 28px; font-size: 14px; font-weight: 600; border-radius: 6px; display: inline-block;">
              Open Mentor Portal
            </a>
          </div>
        </div>

        <!-- Footer -->
        <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 32px; font-size: 12px; color: #64748b; text-align: center;">
          This is an automated operational notification generated by HDFC Bank Career Hub.<br>
          &copy; ${new Date().getFullYear()} HDFC Bank Ltd. All rights reserved. Confidential.
        </div>
      </div>
    </body>
    </html>
  `;
};

/**
 * Dispatch mentor assignment notification and save to audit database
 */
const sendMentorAssignmentEmail = async ({ mentor, mentorUser, students, centreName }) => {
  const subject = `[HDFC Career Hub] Collated Mentee Assignment: ${students.length} Student(s) Allocated`;
  const html = generateMentorAssignmentEmailHtml({
    mentorName: mentorUser.name,
    students,
    centreName: centreName || 'HDFC Bank Branch'
  });

  // Save audit record to DB
  const emailDoc = await DispatchedEmail.create({
    mentor: mentor._id,
    recipientEmail: mentorUser.email,
    recipientName: mentorUser.name,
    subject,
    contentHtml: html,
    studentCount: students.length,
    studentListSummary: students.map(s => ({
      studentName: s.studentName || s.name,
      studentId: s.studentId,
      courseName: s.courseName,
      courseScore: s.courseScore || s.score,
      phone: s.phone || s.mobile,
      email: s.email,
      pool: s.pool,
      centreName: centreName || 'Assigned Branch'
    })),
    status: 'SENT'
  });

  console.log(`[Email Service] Dispatched collated mentee email to ${mentorUser.email} (${students.length} students)`);

  // Try real transport if configured, else safe local simulated dispatch
  try {
    if (process.env.SMTP_HOST && process.env.SMTP_USER) {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: process.env.SMTP_PORT || 587,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        }
      });
      await transporter.sendMail({
        from: '"HDFC Bank Career Hub" <careerhub@hdfcbank.com>',
        to: mentorUser.email,
        subject,
        html
      });
    }
  } catch (err) {
    console.warn('[Email Service] Real SMTP failed, logged in database successfully:', err.message);
  }

  return emailDoc;
};

module.exports = {
  sendMentorAssignmentEmail,
  generateMentorAssignmentEmailHtml,
};
