/**
 * Authentication & Authorization Middleware
 */

const requireAuth = (req, res, next) => {
  if (req.session && req.session.user) return next();
  req.session.flash = { type: 'danger', message: 'Vui lòng đăng nhập.' };
  res.redirect('/auth/login');
};

function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.role === 'admin') {
    next();
  } else {
    res.status(403).render('login', { title: 'Truy cập bị từ chối', error: 'Yêu cầu quyền Quản trị viên.', success: null });
  }
}

function requireInstructor(req, res, next) {
  if (req.session.user && req.session.user.role === 'instructor') {
    next();
  } else {
    res.status(403).render('login', { title: 'Truy cập bị từ chối', error: 'Yêu cầu quyền Giáo viên.', success: null });
  }
}

function setUserLocals(req, res, next) {
  res.locals.user = req.session.user || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  next();
}

module.exports = {
  requireAuth,
  requireAdmin,
  requireInstructor,
  setUserLocals
};
