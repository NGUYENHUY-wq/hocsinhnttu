const express = require('express');
const router = express.Router();
const { requireAuth } = require('../../middleware/auth');
const { Forum, Course, User, Badge } = require('../../models');

router.get('/', requireAuth, (req, res) => {
  const courseId = req.query.course_id;
  const enrolledCourses = Course.getEnrolledCourses(req.session.user.id);
  let posts = [];
  let selectedCourse = null;
  if (courseId) {
    selectedCourse = Course.getById(courseId);
    posts = Forum.getPostsByCourse(courseId);
  }
  res.render('student/forum', { posts, enrolledCourses, selectedCourse, courseId, title: 'Diễn đàn' });
});

router.get('/post/:id', requireAuth, (req, res) => {
  const post = Forum.getPostById(req.params.id);
  if (!post) return res.redirect('/student/forum');
  const course = Course.getById(post.course_id);
  res.render('student/forum-post', { post, course, title: post.title });
});

router.post('/post', requireAuth, (req, res) => {
  const { course_id, title, content } = req.body;
  Forum.createPost(course_id, req.session.user.id, title, content);
  User.addXp(req.session.user.id, 5);
  Badge.checkAndAward(req.session.user.id);
  req.session.flash = { type: 'success', message: 'Đăng bài thành công! +5 XP' };
  res.redirect('/student/forum?course_id=' + course_id);
});

router.post('/post/:id/reply', requireAuth, (req, res) => {
  const { content } = req.body;
  Forum.createReply(req.params.id, req.session.user.id, content);
  User.addXp(req.session.user.id, 3);
  Badge.checkAndAward(req.session.user.id);
  req.session.flash = { type: 'success', message: 'Trả lời thành công! +3 XP' };
  res.redirect('/student/forum/post/' + req.params.id);
});

module.exports = router;
