const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../../middleware/auth');
const { User } = require('../../models');

router.get('/', requireAdmin, (req, res) => {
  const users = User.getAll();
  res.render('admin/users', { users, title: 'Quản lý người dùng', currentPage: 'users' });
});

router.post('/role/:id', requireAdmin, (req, res) => {
  const { role } = req.body;
  User.updateRole(req.params.id, role);
  req.session.flash = { type: 'success', message: 'Cập nhật quyền thành công.' };
  res.redirect('/admin/users');
});

router.post('/delete/:id', requireAdmin, (req, res) => {
  if (req.params.id == req.session.user.id) {
    req.session.flash = { type: 'danger', message: 'Không thể xóa chính mình.' };
    return res.redirect('/admin/users');
  }
  User.delete(req.params.id);
  req.session.flash = { type: 'success', message: 'Xóa người dùng thành công.' };
  res.redirect('/admin/users');
});

module.exports = router;
