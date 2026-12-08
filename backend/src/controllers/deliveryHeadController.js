const StudentProfile = require('../models/StudentProfile');
const MentorProfile = require('../models/MentorProfile');
const Centre = require('../models/Centre');
const User = require('../models/User');
const Goal = require('../models/Goal');
const DispatchedEmail = require('../models/DispatchedEmail');
const { sendMentorAssignmentEmail } = require('../utils/emailService');

// 1. Get Pools Overview (Internship Pool vs Placement Pool metrics)
const getPoolsOverview = async (req, res) => {
  try {
    const totalStudents = await StudentProfile.countDocuments();
    const internshipPoolCount = await StudentProfile.countDocuments({ pool: 'INTERNSHIP' });
    const placementPoolCount = await StudentProfile.countDocuments({ pool: 'PLACEMENT' });
    const mappedCount = await StudentProfile.countDocuments({ status: { $ne: 'READY_FOR_MAPPING' } });
    const readyForMappingCount = await StudentProfile.countDocuments({ status: 'READY_FOR_MAPPING' });
    const totalMentors = await MentorProfile.countDocuments();
    const totalCentres = await Centre.countDocuments({ isActive: true });

    // Course wise breakdown
    const courseStats = await StudentProfile.aggregate([
      {
        $group: {
          _id: { courseName: '$courseName', pool: '$pool' },
          count: { $sum: 1 },
          avgScore: { $avg: '$courseScore' },
          mappedCount: {
            $sum: { $cond: [{ $ne: ['$status', 'READY_FOR_MAPPING'] }, 1, 0] }
          }
        }
      },
      { $sort: { count: -1 } }
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalStudents,
        internshipPoolCount,
        placementPoolCount,
        mappedCount,
        readyForMappingCount,
        totalMentors,
        totalCentres
      },
      courseStats
    });
  } catch (err) {
    console.error('getPoolsOverview error:', err);
    return res.status(500).json({ success: false, message: 'Error fetching pools overview', error: err.message });
  }
};

// 2. Get Students (filtered by pool, status, search)
const getStudents = async (req, res) => {
  try {
    const { pool, status, search, course } = req.query;
    const filter = {};

    if (pool && pool !== 'ALL') {
      filter.pool = pool;
    }
    if (status && status !== 'ALL') {
      filter.status = status;
    }
    if (course && course !== 'ALL') {
      filter.courseName = course;
    }

    let students = await StudentProfile.find(filter)
      .populate('user', 'name email phone avatarUrl')
      .populate({
        path: 'mentor',
        populate: { path: 'user', select: 'name email phone' }
      })
      .populate('centre')
      .sort({ createdAt: -1 });

    if (search) {
      const q = search.toLowerCase();
      students = students.filter(s =>
        (s.user && s.user.name.toLowerCase().includes(q)) ||
        (s.user && s.user.email.toLowerCase().includes(q)) ||
        (s.studentId && s.studentId.toLowerCase().includes(q)) ||
        (s.courseName && s.courseName.toLowerCase().includes(q))
      );
    }

    return res.status(200).json({
      success: true,
      count: students.length,
      students
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching students', error: err.message });
  }
};

// 3. Mentors Master Data
const getMentorsMaster = async (req, res) => {
  try {
    const mentors = await MentorProfile.find()
      .populate('user', 'name email phone avatarUrl isActive')
      .populate('centres')
      .sort({ createdAt: -1 });

    // Calculate active mentees count dynamically
    const enrichedMentors = await Promise.all(
      mentors.map(async (m) => {
        const menteesCount = await StudentProfile.countDocuments({ mentor: m._id });
        const obj = m.toObject();
        obj.currentMenteesCount = menteesCount;
        return obj;
      })
    );

    return res.status(200).json({
      success: true,
      count: enrichedMentors.length,
      mentors: enrichedMentors
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching mentors master', error: err.message });
  }
};

// 4. Create Mentor
const createMentor = async (req, res) => {
  try {
    const { name, email, phone, department, designation, employeeCode, location, centres, maxCapacity, bio } = req.body;

    if (!name || !email || !department || !designation || !employeeCode) {
      return res.status(400).json({ success: false, message: 'Mandatory fields missing' });
    }

    let user = await User.findOne({ email: email.toLowerCase() });
    if (user) {
      return res.status(400).json({ success: false, message: 'A user with this email already exists' });
    }

    user = await User.create({
      name,
      email: email.toLowerCase(),
      password: req.body.password || 'tvs@123', // default initial password
      role: 'TRAINER',
      phone,
      employeeId: employeeCode,
      avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`
    });

    const mentorProfile = await MentorProfile.create({
      user: user._id,
      employeeCode,
      department,
      designation,
      location: location || '',
      centres: centres || [],
      maxCapacity: maxCapacity || 10,
      bio
    });

    const populated = await MentorProfile.findById(mentorProfile._id)
      .populate('user', 'name email phone avatarUrl')
      .populate('centres');

    return res.status(201).json({
      success: true,
      message: 'Mentor configured successfully',
      mentor: populated
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error creating mentor', error: err.message });
  }
};

// 5. Update Mentor & Assigned Centres
const updateMentor = async (req, res) => {
  try {
    const { mentorId } = req.params;
    const { department, designation, centres, maxCapacity, bio, name, phone } = req.body;

    const mentor = await MentorProfile.findById(mentorId);
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor not found' });
    }

    if (department) mentor.department = department;
    if (designation) mentor.designation = designation;
    if (centres) mentor.centres = centres;
    if (maxCapacity) mentor.maxCapacity = maxCapacity;
    if (bio !== undefined) mentor.bio = bio;

    await mentor.save();

    if (name || phone) {
      await User.findByIdAndUpdate(mentor.user, {
        ...(name && { name }),
        ...(phone && { phone })
      });
    }

    const updated = await MentorProfile.findById(mentorId)
      .populate('user', 'name email phone avatarUrl')
      .populate('centres');

    return res.status(200).json({
      success: true,
      message: 'Mentor updated successfully',
      mentor: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error updating mentor', error: err.message });
  }
};

// 6. Centres Master Data (with exact coordinates)
const getCentresMaster = async (req, res) => {
  try {
    const centres = await Centre.find().sort({ state: 1, city: 1, name: 1 });

    // Count mentors and students mapped to each centre
    const enrichedCentres = await Promise.all(
      centres.map(async (c) => {
        const mentorCount = await MentorProfile.countDocuments({ centres: c._id });
        const studentCount = await StudentProfile.countDocuments({ centre: c._id });
        return {
          ...c.toObject(),
          assignedMentorsCount: mentorCount,
          activeStudentsCount: studentCount
        };
      })
    );

    return res.status(200).json({
      success: true,
      count: enrichedCentres.length,
      centres: enrichedCentres
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching centres', error: err.message });
  }
};

// 7. Create or Update Centre
const createCentre = async (req, res) => {
  try {
    const { centreCode, name, branchType, address, city, state, pincode, latitude, longitude, contactPhone, email, capacity } = req.body;

    if (!centreCode || !name || !address || !city || !state || !latitude || !longitude) {
      return res.status(400).json({ success: false, message: 'Please provide all required centre fields including exact coordinates' });
    }

    const existing = await Centre.findOne({ centreCode });
    if (existing) {
      return res.status(400).json({ success: false, message: 'Centre code already exists' });
    }

    const centre = await Centre.create({
      centreCode,
      name,
      branchType: branchType || 'Technical Training Centre',
      address,
      city,
      state,
      pincode: pincode || '000000',
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      contactPhone,
      email,
      capacity: capacity || 25
    });

    return res.status(201).json({
      success: true,
      message: 'Centre created successfully with geographical mapping',
      centre
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error creating centre', error: err.message });
  }
};

// 8. Assign Mentor to Student(s) from the Pool & Trigger Collated Email
const assignMentorToStudents = async (req, res) => {
  try {
    const { studentIds, mentorId, centreId } = req.body;

    if (!studentIds || !Array.isArray(studentIds) || studentIds.length === 0 || !mentorId) {
      return res.status(400).json({ success: false, message: 'Please provide studentIds array and mentorId' });
    }

    const mentor = await MentorProfile.findById(mentorId).populate('user').populate('centres');
    if (!mentor) {
      return res.status(404).json({ success: false, message: 'Mentor not found' });
    }

    // Determine target centre: provided or mentor's primary centre
    let targetCentre = null;
    if (centreId) {
      targetCentre = await Centre.findById(centreId);
    } else if (mentor.centres && mentor.centres.length > 0) {
      targetCentre = mentor.centres[0];
    }

    const studentsToAssign = await StudentProfile.find({ _id: { $in: studentIds } }).populate('user');
    if (studentsToAssign.length === 0) {
      return res.status(404).json({ success: false, message: 'No valid students found for mapping' });
    }

    const now = new Date();
    const doj = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000); // DOJ = T+7 days
    const endDate = new Date(doj.getTime() + 60 * 24 * 60 * 60 * 1000); // 8-12 weeks default

    const updatedStudents = [];
    const mailStudentsList = [];

    for (const student of studentsToAssign) {
      student.mentor = mentor._id;
      if (targetCentre) {
        student.centre = targetCentre._id;
      }
      student.status = 'MAPPED';
      student.mappedAt = now;
      student.mappedBy = req.user._id;
      if (!student.doj) student.doj = doj;
      if (!student.endDate) student.endDate = endDate;

      await student.save();
      updatedStudents.push(student);

      // Create default starter goals for this student if none exist
      const existingGoals = await Goal.countDocuments({ student: student._id });
      if (existingGoals === 0) {
        const defaultGoals = [
          {
            student: student._id,
            mentor: mentor._id,
            title: 'Goal 1',
            description: 'Understand and document HDFC standard AML/KYC norms, customer onboarding checklist and core banking ledger verification.',
            category: 'Compliance & KYC',
            targetWeek: 'Week 1',
            status: 'PENDING'
          },
          {
            student: student._id,
            mentor: mentor._id,
            title: 'Goal 2',
            description: 'Shadow senior relationship managers on 10 high-value customer interactions and assist customers with PayZapp / HDFC MobileBanking activation.',
            category: 'Digital Banking',
            targetWeek: 'Week 2',
            status: 'PENDING'
          },
          {
            student: student._id,
            mentor: mentor._id,
            title: 'Goal 3',
            description: 'Prepare a comparative analysis of CASA retention strategies and priority lending opportunities in the assigned branch catchment.',
            category: 'Product Portfolio',
            targetWeek: 'Week 4',
            status: 'PENDING'
          }
        ];
        await Goal.insertMany(defaultGoals);
      }

      mailStudentsList.push({
        studentName: student.user.name,
        studentId: student.studentId,
        courseName: student.courseName,
        courseScore: student.courseScore,
        phone: student.user.phone || 'N/A',
        email: student.user.email,
        pool: student.pool,
        centreName: targetCentre ? targetCentre.name : 'Branch Assigned'
      });
    }

    // Update mentor's current mentees count
    mentor.currentMenteesCount = await StudentProfile.countDocuments({ mentor: mentor._id });
    await mentor.save();

    // Trigger collated email notification to mentor
    const emailResult = await sendMentorAssignmentEmail({
      mentor,
      mentorUser: mentor.user,
      students: mailStudentsList,
      centreName: targetCentre ? targetCentre.name : 'Assigned Centre'
    });

    return res.status(200).json({
      success: true,
      message: `Successfully mapped ${updatedStudents.length} student(s) to ${mentor.user.name}. Collated notification dispatched!`,
      mappedCount: updatedStudents.length,
      dispatchedEmail: emailResult
    });
  } catch (err) {
    console.error('assignMentorToStudents error:', err);
    return res.status(500).json({ success: false, message: 'Error mapping students to mentor', error: err.message });
  }
};

// 9. Get Dispatched Email Audit Logs
const getDispatchedEmails = async (req, res) => {
  try {
    const emails = await DispatchedEmail.find()
      .populate({
        path: 'mentor',
        populate: { path: 'user', select: 'name email avatarUrl' }
      })
      .sort({ sentAt: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      count: emails.length,
      emails
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: 'Error fetching email logs', error: err.message });
  }
};

module.exports = {
  getPoolsOverview,
  getStudents,
  getMentorsMaster,
  createMentor,
  updateMentor,
  getCentresMaster,
  createCentre,
  assignMentorToStudents,
  getDispatchedEmails,
};
