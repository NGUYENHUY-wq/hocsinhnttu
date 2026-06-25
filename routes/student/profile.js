const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const bcrypt = require('bcryptjs');
const { requireAuth } = require('../../middleware/auth');
const { User, Badge, Course, Submission } = require('../../models');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '..', '..', 'uploads', 'avatars')),
  filename: (req, file, cb) => cb(null, 'avatar-' + req.session.user.id + '-' + Date.now() + path.extname(file.originalname))
});
const upload = multer({ storage, limits: { fileSize: 2 * 1024 * 1024 } });

router.get('/', requireAuth, (req, res) => {
  const userFull = User.findById(req.session.user.id);
  const badges = Badge.getUserBadges(req.session.user.id);
  const allBadges = Badge.getAll();
  const enrolledCourses = Course.getEnrolledCourses(req.session.user.id);
  const grades = Submission.getGradesForUser(req.session.user.id);
  res.render('student/profile', { userFull, badges, allBadges, enrolledCourses, grades, title: 'Hồ sơ cá nhân' });
});

router.post('/update', requireAuth, (req, res) => {
  const { full_name, bio } = req.body;
  User.updateProfile(req.session.user.id, full_name || '', bio || '');
  req.session.flash = { type: 'success', message: 'Cập nhật hồ sơ thành công.' };
  res.redirect('/student/profile');
});

router.post('/avatar', requireAuth, upload.single('avatar'), (req, res) => {
  if (req.file) {
    User.updateAvatar(req.session.user.id, req.file.filename);
    req.session.flash = { type: 'success', message: 'Cập nhật avatar thành công.' };
  }
  res.redirect('/student/profile');
});

router.post('/password', requireAuth, (req, res) => {
  const { current_password, new_password, confirm_password } = req.body;
  const user = User.findById(req.session.user.id);
  if (!bcrypt.compareSync(current_password, user.password_hash)) {
    req.session.flash = { type: 'danger', message: 'Mật khẩu hiện tại không đúng.' };
    return res.redirect('/student/profile');
  }
  if (new_password !== confirm_password || new_password.length < 6) {
    req.session.flash = { type: 'danger', message: 'Mật khẩu mới không hợp lệ hoặc không khớp (tối thiểu 6 ký tự).' };
    return res.redirect('/student/profile');
  }
  User.updatePassword(req.session.user.id, bcrypt.hashSync(new_password, 10));
  req.session.flash = { type: 'success', message: 'Đổi mật khẩu thành công.' };
  res.redirect('/student/profile');
});

module.exports = router;
