const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { User } = require('../models');

// ──────────────────────────────────────────────
// GET /auth/login
// ──────────────────────────────────────────────
router.get('/login', (req, res) => {
  if (req.session.user) {
    if (req.session.user.role === 'admin') return res.redirect('/admin/dashboard');
    return res.redirect('/student/dashboard');
  }
  res.render('login', { title: 'Đăng nhập' });
});

// ──────────────────────────────────────────────
// POST /auth/login
// ──────────────────────────────────────────────
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    req.session.flash = { type: 'danger', message: 'Vui lòng nhập đầy đủ thông tin.' };
    return res.redirect('/auth/login');
  }

  const user = User.findByUsername(username);
  if (!user) {
    req.session.flash = { type: 'danger', message: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
    return res.redirect('/auth/login');
  }

  const match = bcrypt.compareSync(password, user.password_hash);
  if (!match) {
    req.session.flash = { type: 'danger', message: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
    return res.redirect('/auth/login');
  }

  req.session.user = { id: user.id, username: user.username, role: user.role };
  req.session.flash = { type: 'success', message: `Chào mừng ${user.username}!` };

  if (user.role === 'admin') return res.redirect('/admin/dashboard');
  return res.redirect('/student/dashboard');
});

// ──────────────────────────────────────────────
// GET /auth/register
// ──────────────────────────────────────────────
router.get('/register', (req, res) => {
  if (req.session.user) {
    if (req.session.user.role === 'admin') return res.redirect('/admin/dashboard');
    return res.redirect('/student/dashboard');
  }
  res.render('register', { title: 'Đăng ký tài khoản' });
});

// ──────────────────────────────────────────────
// POST /auth/register
// ──────────────────────────────────────────────
router.post('/register', (req, res) => {
  const { username, password, confirmPassword } = req.body;

  if (!username || !password || !confirmPassword) {
    req.session.flash = { type: 'danger', message: 'Vui lòng nhập đầy đủ thông tin.' };
    return res.redirect('/auth/register');
  }

  if (password.length < 6) {
    req.session.flash = { type: 'danger', message: 'Mật khẩu phải có ít nhất 6 ký tự.' };
    return res.redirect('/auth/register');
  }

  if (password !== confirmPassword) {
    req.session.flash = { type: 'danger', message: 'Mật khẩu xác nhận không khớp.' };
    return res.redirect('/auth/register');
  }

  if (User.findByUsername(username)) {
    req.session.flash = { type: 'danger', message: 'Tên đăng nhập đã tồn tại.' };
    return res.redirect('/auth/register');
  }

  const hash = bcrypt.hashSync(password, 10);
  const result = User.create(username, hash, 'student');

  req.session.user = { id: result.lastInsertRowid, username, role: 'student' };
  req.session.flash = { type: 'success', message: 'Đăng ký thành công! Chào mừng bạn.' };
  res.redirect('/student/dashboard');
});

// ──────────────────────────────────────────────
// GET /auth/logout
// ──────────────────────────────────────────────
router.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/auth/login');
  });
});

module.exports = router;
