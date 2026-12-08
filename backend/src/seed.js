const User = require('./models/User');
const Centre = require('./models/Centre');
const MentorProfile = require('./models/MentorProfile');
const TrainingBooking = require('./models/TrainingBooking');
const Notification = require('./models/Notification');
const StudentProfile = require('./models/StudentProfile');
const Goal = require('./models/Goal');
const Attendance = require('./models/Attendance');
const ActivityLog = require('./models/ActivityLog');
const LeaveRequest = require('./models/LeaveRequest');
const DispatchedEmail = require('./models/DispatchedEmail');

const formatDateOffset = (daysOffset) => {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const seedData = async () => {
  try {
    console.log('[Seeder] Resetting collections for TVS Training Hub...');
    await Promise.all([
      User.deleteMany({}),
      Centre.deleteMany({}),
      MentorProfile.deleteMany({}),
      TrainingBooking.deleteMany({}),
      Notification.deleteMany({}),
      StudentProfile.deleteMany({}),
      Goal.deleteMany({}),
      Attendance.deleteMany({}),
      ActivityLog.deleteMany({}),
      LeaveRequest.deleteMany({}),
      DispatchedEmail.deleteMany({}),
    ]);

    // 1. Create TVS Training Centres across India
    console.log('[Seeder] Creating TVS Training Centres...');
    const centres = await Centre.create([
      {
        centreCode: 'TVS-MAA-001',
        name: 'TVS Motor Technical Academy - Chennai',
        branchType: 'Technical Training Centre',
        address: 'Chaitanya, No. 12, Khader Nawaz Khan Road, Nungambakkam',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600006',
        latitude: 13.0604,
        longitude: 80.2496,
        contactPhone: '+91 44 2833 2115',
        email: 'chennai.academy@tvsmotor.com',
        capacity: 40,
      },
      {
        centreCode: 'TVS-HSR-001',
        name: 'TVS Hosur EV & Manufacturing Excellence Centre',
        branchType: 'Manufacturing Excellence Centre',
        address: 'Post Box No. 4, Harita, Hosur',
        city: 'Hosur',
        state: 'Tamil Nadu',
        pincode: '635109',
        latitude: 12.7409,
        longitude: 77.8253,
        contactPhone: '+91 4344 276 780',
        email: 'hosur.excellence@tvsmotor.com',
        capacity: 60,
      },
      {
        centreCode: 'TVS-BLR-001',
        name: 'TVS Regional Skill Academy - Bengaluru',
        branchType: 'Regional Skill Academy',
        address: 'ITPL Main Road, Whitefield',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560066',
        latitude: 12.9866,
        longitude: 77.7381,
        contactPhone: '+91 80 4112 8800',
        email: 'blr.skillhub@tvsmotor.com',
        capacity: 35,
      },
      {
        centreCode: 'TVS-PNQ-001',
        name: 'TVS Service & Diagnostics Lab - Pune',
        branchType: 'Service & Diagnostics Lab',
        address: 'MIDC Chakan Industrial Area, Phase II',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '410501',
        latitude: 18.7606,
        longitude: 73.8636,
        contactPhone: '+91 20 6712 4400',
        email: 'pune.diagnostics@tvsmotor.com',
        capacity: 30,
      },
      {
        centreCode: 'TVS-DEL-001',
        name: 'TVS Dealership Training Hub - New Delhi',
        branchType: 'Dealership Training Hub',
        address: 'Okhla Industrial Estate, Phase III',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110020',
        latitude: 28.5494,
        longitude: 77.2732,
        contactPhone: '+91 11 4108 9900',
        email: 'delhi.hub@tvsmotor.com',
        capacity: 35,
      },
      {
        centreCode: 'TVS-BOM-001',
        name: 'TVS Western Region Training Centre - Mumbai',
        branchType: 'Technical Training Centre',
        address: 'MIDC Central Road, Andheri East',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400093',
        latitude: 19.1172,
        longitude: 72.8656,
        contactPhone: '+91 22 6640 5500',
        email: 'mumbai.training@tvsmotor.com',
        capacity: 30,
      },
      {
        centreCode: 'TVS-HYD-001',
        name: 'TVS South-Central Training Hub - Hyderabad',
        branchType: 'Dealership Training Hub',
        address: 'Road No. 12, Banjara Hills',
        city: 'Hyderabad',
        state: 'Telangana',
        pincode: '500034',
        latitude: 17.4168,
        longitude: 78.4485,
        contactPhone: '+91 40 2335 7700',
        email: 'hyderabad.hub@tvsmotor.com',
        capacity: 25,
      },
      {
        centreCode: 'TVS-AMD-001',
        name: 'TVS Gujarat Skill Centre - Ahmedabad',
        branchType: 'Regional Skill Academy',
        address: 'SG Highway, Makarba',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380051',
        latitude: 23.0056,
        longitude: 72.5015,
        contactPhone: '+91 79 4008 3200',
        email: 'ahmedabad.skill@tvsmotor.com',
        capacity: 25,
      },
    ]);

    // 2. Create Admins (Placement Heads)
    console.log('[Seeder] Creating TVS Admins...');
    const admin1 = await User.create({
      name: 'Rajesh Verma',
      email: 'admin1@tvsmotor.com',
      password: 'tvs@123',
      role: 'ADMIN',
      phone: '+91 98400 11223',
      employeeId: 'TVS-ADM-001',
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=RajeshVerma',
    });

    const admin2 = await User.create({
      name: 'Sneha Iyer',
      email: 'admin2@tvsmotor.com',
      password: 'tvs@123',
      role: 'ADMIN',
      phone: '+91 98400 44556',
      employeeId: 'TVS-ADM-002',
      avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=SnehaIyer',
    });

    // 3. Create Trainers
    console.log('[Seeder] Creating TVS Trainers...');
    const trainerSpecs = [
      {
        name: 'Arvind Krishnan',
        email: 'trainer1@tvsmotor.com',
        phone: '+91 98410 10001',
        employeeCode: 'TVS-TRN-101',
        department: 'EV & Powertrain Systems',
        designation: 'Lead EV Technical Trainer',
        location: 'Chennai, Tamil Nadu',
        centres: [centres[0]._id, centres[1]._id, centres[2]._id],
        yearsOfExperience: 12,
        bio: 'Specializes in TVS iQube EV architecture, BMS diagnostics, and high-voltage safety.',
      },
      {
        name: 'Meera Nair',
        email: 'trainer2@tvsmotor.com',
        phone: '+91 98410 10002',
        employeeCode: 'TVS-TRN-102',
        department: 'Vehicle Service & Diagnostics',
        designation: 'Senior Service Master Trainer',
        location: 'Bengaluru, Karnataka',
        centres: [centres[2]._id, centres[3]._id, centres[6]._id],
        yearsOfExperience: 9,
        bio: 'Expert in Apache RR/RTR EFI diagnostics, ABS calibration, and dealership workshop SOPs.',
      },
      {
        name: 'Vikram Rathore',
        email: 'trainer3@tvsmotor.com',
        phone: '+91 98410 10003',
        employeeCode: 'TVS-TRN-103',
        department: 'Sales & Dealership Operations',
        designation: 'Regional Sales Capability Trainer',
        location: 'New Delhi, Delhi',
        centres: [centres[4]._id, centres[5]._id, centres[7]._id],
        yearsOfExperience: 10,
        bio: 'Conducts consultative sales, customer experience, and dealership management programs.',
      },
      {
        name: 'Priya Deshmukh',
        email: 'trainer4@tvsmotor.com',
        phone: '+91 98410 10004',
        employeeCode: 'TVS-TRN-104',
        department: 'Quality & Manufacturing',
        designation: 'TPM & Quality Systems Trainer',
        location: 'Pune, Maharashtra',
        centres: [centres[1]._id, centres[3]._id, centres[5]._id],
        yearsOfExperience: 11,
        bio: 'Leads Total Productive Maintenance (TPM), Six Sigma, and assembly line quality training.',
      },
    ];

    const trainers = [];
    for (const spec of trainerSpecs) {
      const tUser = await User.create({
        name: spec.name,
        email: spec.email,
        password: 'tvs@123',
        role: 'TRAINER',
        phone: spec.phone,
        employeeId: spec.employeeCode,
        avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(spec.name)}`,
      });

      const tProfile = await MentorProfile.create({
        user: tUser._id,
        employeeCode: spec.employeeCode,
        department: spec.department,
        designation: spec.designation,
        location: spec.location,
        centres: spec.centres,
        maxCapacity: 12,
        yearsOfExperience: spec.yearsOfExperience,
        rating: 4.9,
        bio: spec.bio,
      });

      trainers.push({ user: tUser, profile: tProfile });
    }

    // 4. Create Sample Training Bookings & Notifications
    console.log('[Seeder] Creating Sample Training Bookings & Notifications...');
    const today = formatDateOffset(0);
    const tomorrow = formatDateOffset(1);
    const inFourDays = formatDateOffset(4);
    const inFiveDays = formatDateOffset(5);

    // Booking 0: Accepted booking for Trainer 1 TODAY (so Trainer 1 can test geotagging -> mark attendance -> start session)
    await TrainingBooking.create({
      title: 'TVS Ronin & Apache SmartXonnect Workshop',
      topic: 'Today session: telematics, Bluetooth cluster pairing & diagnostics',
      trainer: trainers[0].profile._id,
      trainerUser: trainers[0].user._id,
      centre: centres[0]._id,
      bookedBy: admin1._id,
      date: today,
      startTime: '14:00',
      endTime: '17:00',
      status: 'ACCEPTED',
      respondedAt: new Date(),
    });

    // Booking 1: Accepted booking for Trainer 1 tomorrow (within 2 days -> tests blocked slot & <2 day approval rule)
    await TrainingBooking.create({
      title: 'TVS iQube EV Battery & BMS Diagnostics',
      topic: 'Hands-on EV powertrain fault finding and thermal management',
      trainer: trainers[0].profile._id,
      trainerUser: trainers[0].user._id,
      centre: centres[0]._id,
      bookedBy: admin1._id,
      date: tomorrow,
      startTime: '10:00',
      endTime: '13:00',
      status: 'ACCEPTED',
      respondedAt: new Date(),
    });

    // Booking 2: Accepted booking for Trainer 1 in 4 days (>= 2 days -> tests direct cancellation)
    await TrainingBooking.create({
      title: 'High-Voltage Safety & Inverter Calibration',
      topic: 'Safety protocols and controller diagnostics for service engineers',
      trainer: trainers[0].profile._id,
      trainerUser: trainers[0].user._id,
      centre: centres[1]._id,
      bookedBy: admin1._id,
      date: inFourDays,
      startTime: '14:00',
      endTime: '17:00',
      status: 'ACCEPTED',
      respondedAt: new Date(),
    });

    // Booking 3: Pending Acceptance for Trainer 1 today/in 2 days (so Trainer 1 sees notification to Accept/Reject)
    const pendingBooking1 = await TrainingBooking.create({
      title: 'EV Charging Infrastructure & Smart Connect',
      topic: 'Dealer technician certification module',
      trainer: trainers[0].profile._id,
      trainerUser: trainers[0].user._id,
      centre: centres[2]._id,
      bookedBy: admin2._id,
      date: inFiveDays,
      startTime: '09:30',
      endTime: '12:30',
      status: 'PENDING_ACCEPTANCE',
    });

    await Notification.create({
      recipient: trainers[0].user._id,
      sender: admin2._id,
      booking: pendingBooking1._id,
      type: 'BOOKING_ALLOCATED',
      title: `New Training Allocation: ${pendingBooking1.title}`,
      message: `${admin2.name} allocated you for "${pendingBooking1.title}" at ${centres[2].name}, ${centres[2].city} on ${inFiveDays} (09:30 - 12:30). Please accept or reject.`,
      metadata: {
        bookingId: pendingBooking1._id,
        title: pendingBooking1.title,
        topic: pendingBooking1.topic,
        date: inFiveDays,
        startTime: '09:30',
        endTime: '12:30',
        status: 'PENDING_ACCEPTANCE',
        centreName: centres[2].name,
        centreCode: centres[2].centreCode,
        centreAddress: centres[2].address,
        centreCity: centres[2].city,
        trainerName: trainers[0].user.name,
        adminName: admin2.name,
      },
    });

    // Booking 4: Accepted booking for Trainer 2 today
    await TrainingBooking.create({
      title: 'Apache RTR 310 EFI & Quickshifter Lab',
      topic: 'Diagnostic tool walkthrough and live engine tuning',
      trainer: trainers[1].profile._id,
      trainerUser: trainers[1].user._id,
      centre: centres[3]._id,
      bookedBy: admin1._id,
      date: today,
      startTime: '11:00',
      endTime: '14:00',
      status: 'ACCEPTED',
      respondedAt: new Date(),
    });

    console.log('[Seeder] TVS Training Hub seeded successfully!');
  } catch (err) {
    console.error('[Seeder Error]:', err);
    throw err;
  }
};

module.exports = seedData;
