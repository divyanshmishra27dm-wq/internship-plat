const express = require('express');
const nodemailer = require('nodemailer');
const Grievance = require('../models/Grievance');
const StudentProfile = require('../models/StudentProfile');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);
router.use((req, res, next) => {
  if (req.user.role !== 'EMPLOYEE') {
    return res.status(403).json({ success: false, message: 'Grievance services are available only to interns.' });
  }
  next();
});

router.post('/', async (req, res) => {
  try {
    const { category, subject, description, priority = 'MEDIUM', mentorRating, mentorName } = req.body;
    if (!category || !subject || !description) {
      return res.status(400).json({ success: false, message: 'Category, subject and description are required.' });
    }

    let resolvedMentorName = mentorName;
    let resolvedMentorRating = mentorRating;
    if (category === 'MENTOR_RATING') {
      const student = await StudentProfile.findOne({ user: req.user._id }).populate({
        path: 'mentor',
        populate: { path: 'user', select: 'name' },
      });
      resolvedMentorName = student?.mentor?.user?.name || 'No mentor assigned';
      resolvedMentorRating = Number(mentorRating);
      if (!student?.mentor) {
        return res.status(400).json({ success: false, message: 'No mentor is assigned to your profile.' });
      }
      if (!resolvedMentorRating || resolvedMentorRating < 1 || resolvedMentorRating > 5) {
        return res.status(400).json({ success: false, message: 'Please provide a mentor rating from 1 to 5.' });
      }
    }

    const grievance = await Grievance.create({
      submittedBy: req.user._id,
      category,
      subject,
      description,
      priority,
      mentorRating: category === 'MENTOR_RATING' ? resolvedMentorRating : undefined,
      mentorName: category === 'MENTOR_RATING' ? resolvedMentorName : undefined,
    });

    const recipient = 'hdfchelpdesk@niit.com';
    const categoryLabel = category.replaceAll('_', ' ');
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#1e293b">
        <div style="background:#004c8f;color:white;padding:20px"><h2 style="margin:0">HDFC Career Hub — Grievance / Feedback</h2></div>
        <div style="padding:20px;border:1px solid #e2e8f0">
          <p><b>Category:</b> ${categoryLabel}</p>
          <p><b>Priority:</b> ${priority}</p>
          <p><b>Submitted by:</b> ${req.user.name} (${req.user.email})</p>
          <p><b>Role:</b> ${req.user.role}</p>
          ${resolvedMentorName ? `<p><b>Mentor:</b> ${resolvedMentorName}</p>` : ''}
          ${resolvedMentorRating ? `<p><b>Mentor rating:</b> ${resolvedMentorRating}/5</p>` : ''}
          <hr style="border:none;border-top:1px solid #e2e8f0"><h3>${subject}</h3>
          <p style="white-space:pre-wrap">${description.replace(/[&<>'"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[c]))}</p>
        </div>
      </div>`;

    try {
      if (process.env.SMTP_HOST && process.env.SMTP_USER) {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: process.env.SMTP_PORT || 587,
          secure: process.env.SMTP_SECURE === 'true',
          auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || `"HDFC Career Hub" <${process.env.SMTP_USER}>`,
          to: recipient,
          replyTo: req.user.email,
          subject: `[HDFC Career Hub] ${categoryLabel}: ${subject}`,
          html,
        });
        grievance.status = 'SENT';
        grievance.sentAt = new Date();
      } else {
        // Database queue when SMTP is not configured; the helpdesk address remains recorded.
        grievance.status = 'QUEUED';
      }
    } catch (emailError) {
      grievance.status = 'FAILED';
      console.error('[Grievance] Email dispatch failed:', emailError.message);
    }
    await grievance.save();

    res.status(201).json({
      success: true,
      message: `Your request has been submitted to ${recipient}.`,
      grievance,
    });
  } catch (err) {
    console.error('submit grievance error:', err);
    res.status(500).json({ success: false, message: 'Unable to submit grievance.', error: err.message });
  }
});

router.get('/', async (req, res) => {
  const grievances = await Grievance.find({ submittedBy: req.user._id }).sort({ createdAt: -1 }).limit(50);
  res.status(200).json({ success: true, grievances });
});

module.exports = router;
