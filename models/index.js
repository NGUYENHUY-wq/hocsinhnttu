const { getDb } = require('../database');
const db = () => getDb();

// ══════════════════════════════════════════════
// User Model
// ══════════════════════════════════════════════
const User = {
  findByUsername: (username) => db().prepare('SELECT * FROM users WHERE username = ?').get(username),
  findById: (id) => db().prepare('SELECT * FROM users WHERE id = ?').get(id),
  create: (username, hash, role = 'student') => {
    return db().prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run(username, hash, role);
  },
  getAll: () => db().prepare('SELECT id, username, full_name, role, xp, level, created_at FROM users ORDER BY created_at DESC').all(),
  updateRole: (id, role) => db().prepare('UPDATE users SET role = ? WHERE id = ?').run(role, id),
  updateProfile: (id, fullName, bio) => db().prepare('UPDATE users SET full_name = ?, bio = ? WHERE id = ?').run(fullName, bio, id),
  updateAvatar: (id, avatar) => db().prepare('UPDATE users SET avatar = ? WHERE id = ?').run(avatar, id),
  updatePassword: (id, hash) => db().prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, id),
  delete: (id) => {
    db().prepare('DELETE FROM enrollments WHERE user_id = ?').run(id);
    db().prepare('DELETE FROM submissions WHERE user_id = ?').run(id);
    db().prepare('DELETE FROM notifications WHERE user_id = ?').run(id);
    db().prepare('DELETE FROM user_badges WHERE user_id = ?').run(id);
    db().prepare('DELETE FROM notes WHERE user_id = ?').run(id);
    db().prepare('DELETE FROM users WHERE id = ?').run(id);
  },
  count: () => db().prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'").get().count,
  addXp: (id, amount) => {
    const user = db().prepare('SELECT xp, level FROM users WHERE id = ?').get(id);
    if (!user) return;
    const newXp = user.xp + amount;
    const newLevel = Math.floor(newXp / 100) + 1;
    db().prepare('UPDATE users SET xp = ?, level = ? WHERE id = ?').run(newXp, newLevel, id);
    return { xp: newXp, level: newLevel };
  },
  updateStreak: (id) => {
    const user = db().prepare('SELECT streak_days, last_active_date FROM users WHERE id = ?').get(id);
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    if (user.last_active_date === today) return; // Already updated today
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const newStreak = user.last_active_date === yesterday ? user.streak_days + 1 : 1;
    db().prepare('UPDATE users SET streak_days = ?, last_active_date = ? WHERE id = ?').run(newStreak, today, id);
    return newStreak;
  },
  getLeaderboard: (limit = 10) => db().prepare('SELECT id, username, full_name, xp, level, streak_days FROM users WHERE role = ? ORDER BY xp DESC LIMIT ?').all('student', limit)
};

// ══════════════════════════════════════════════
// Course Model
// ══════════════════════════════════════════════
const Course = {
  getAll: () => db().prepare("SELECT c.*, u.full_name as instructor_name FROM courses c LEFT JOIN users u ON c.instructor_id = u.id ORDER BY c.created_at DESC").all(),
  getById: (id) => db().prepare("SELECT c.*, u.full_name as instructor_name FROM courses c LEFT JOIN users u ON c.instructor_id = u.id WHERE c.id = ?").get(id),
  getByInstructorId: (instructorId) => db().prepare("SELECT * FROM courses WHERE instructor_id = ? ORDER BY created_at DESC").all(instructorId),
  create: (name, description, price, instructorId) => db().prepare('INSERT INTO courses (name, description, price, instructor_id) VALUES (?, ?, ?, ?)').run(name, description, price, instructorId),
  update: (id, name, description, price) => db().prepare('UPDATE courses SET name = ?, description = ?, price = ? WHERE id = ?').run(name, description, price, id),
  delete: (id) => {
    db().prepare('DELETE FROM materials WHERE course_id = ?').run(id);
    db().prepare('DELETE FROM quiz_answers WHERE attempt_id IN (SELECT id FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id = ?))').run(id);
    db().prepare('DELETE FROM quiz_attempts WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id = ?)').run(id);
    db().prepare('DELETE FROM options WHERE question_id IN (SELECT id FROM questions WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id = ?))').run(id);
    db().prepare('DELETE FROM questions WHERE quiz_id IN (SELECT id FROM quizzes WHERE course_id = ?)').run(id);
    db().prepare('DELETE FROM quizzes WHERE course_id = ?').run(id);
    db().prepare('DELETE FROM submissions WHERE assignment_id IN (SELECT id FROM assignments WHERE course_id = ?)').run(id);
    db().prepare('DELETE FROM assignments WHERE course_id = ?').run(id);
    db().prepare('DELETE FROM forum_replies WHERE post_id IN (SELECT id FROM forum_posts WHERE course_id = ?)').run(id);
    db().prepare('DELETE FROM forum_posts WHERE course_id = ?').run(id);
    db().prepare('DELETE FROM enrollments WHERE course_id = ?').run(id);
    db().prepare('DELETE FROM courses WHERE id = ?').run(id);
  },
  count: () => db().prepare('SELECT COUNT(*) AS count FROM courses').get().count,
  getEnrolledCourses: (userId) => db().prepare('SELECT c.* FROM courses c JOIN enrollments e ON c.id = e.course_id WHERE e.user_id = ?').all(userId),
  isEnrolled: (userId, courseId) => {
    const res = db().prepare('SELECT COUNT(*) as count FROM enrollments WHERE user_id = ? AND course_id = ?').get(userId, courseId);
    return res && res.count > 0;
  },
  enroll: (userId, courseId) => db().prepare('INSERT OR IGNORE INTO enrollments (user_id, course_id) VALUES (?, ?)').run(userId, courseId),
  unenroll: (userId, courseId) => db().prepare('DELETE FROM enrollments WHERE user_id = ? AND course_id = ?').run(userId, courseId),
  getEnrollmentCount: (courseId) => db().prepare('SELECT COUNT(*) AS count FROM enrollments WHERE course_id = ?').get(courseId).count,
  getMaterials: (courseId) => db().prepare('SELECT m.*, u.username AS uploader_name FROM materials m LEFT JOIN users u ON m.uploaded_by = u.id WHERE m.course_id = ? ORDER BY m.uploaded_at DESC').all(courseId),
  addMaterial: (courseId, filename, filepath, uploadedBy) => db().prepare('INSERT INTO materials (course_id, filename, filepath, uploaded_by) VALUES (?, ?, ?, ?)').run(courseId, filename, filepath, uploadedBy),
  getProgress: (userId, courseId) => {
    const totalAssignments = db().prepare('SELECT COUNT(*) AS count FROM assignments WHERE course_id = ?').get(courseId).count;
    const totalQuizzes = db().prepare('SELECT COUNT(*) AS count FROM quizzes WHERE course_id = ?').get(courseId).count;
    const submittedAssignments = db().prepare('SELECT COUNT(DISTINCT assignment_id) AS count FROM submissions WHERE user_id = ? AND assignment_id IN (SELECT id FROM assignments WHERE course_id = ?)').get(userId, courseId).count;
    const completedQuizzes = db().prepare('SELECT COUNT(DISTINCT quiz_id) AS count FROM quiz_attempts WHERE user_id = ? AND completed_at IS NOT NULL AND quiz_id IN (SELECT id FROM quizzes WHERE course_id = ?)').get(userId, courseId).count;
    const total = totalAssignments + totalQuizzes;
    const completed = submittedAssignments + completedQuizzes;
    return { total, completed, percent: total > 0 ? Math.round((completed / total) * 100) : 0 };
  }
};

// ══════════════════════════════════════════════
// Assignment Model
// ══════════════════════════════════════════════
const Assignment = {
  getByCourseId: (courseId) => db().prepare('SELECT * FROM assignments WHERE course_id = ? ORDER BY due_date ASC').all(courseId),
  getById: (id) => db().prepare('SELECT * FROM assignments WHERE id = ?').get(id),
  create: (courseId, title, desc, due) => db().prepare('INSERT INTO assignments (course_id, title, description, due_date) VALUES (?, ?, ?, ?)').run(courseId, title, desc, due),
  update: (id, title, desc, due) => db().prepare('UPDATE assignments SET title = ?, description = ?, due_date = ? WHERE id = ?').run(title, desc, due, id),
  delete: (id) => {
    db().prepare('DELETE FROM submissions WHERE assignment_id = ?').run(id);
    db().prepare('DELETE FROM assignments WHERE id = ?').run(id);
  },
  count: () => db().prepare('SELECT COUNT(*) AS count FROM assignments').get().count,
  getAll: () => db().prepare('SELECT a.*, c.name AS course_name FROM assignments a JOIN courses c ON a.course_id = c.id ORDER BY a.due_date ASC').all(),
  getUpcoming: (userId, limit = 5) => db().prepare(`
    SELECT a.*, c.name AS course_name FROM assignments a
    JOIN courses c ON a.course_id = c.id
    JOIN enrollments e ON e.course_id = c.id AND e.user_id = ?
    WHERE a.due_date >= date('now')
    ORDER BY a.due_date ASC LIMIT ?
  `).all(userId, limit)
};

// ══════════════════════════════════════════════
// Submission Model
// ══════════════════════════════════════════════
const Submission = {
  submit: (assignmentId, userId, filename, filepath) => db().prepare('INSERT INTO submissions (assignment_id, user_id, filename, filepath) VALUES (?, ?, ?, ?)').run(assignmentId, userId, filename, filepath),
  getByUserAndAssignment: (userId, assignmentId) => db().prepare('SELECT * FROM submissions WHERE user_id = ? AND assignment_id = ? ORDER BY submitted_at DESC').all(userId, assignmentId),
  getAllSubmissions: () => db().prepare('SELECT s.*, u.username, a.title AS assignment_title, c.name AS course_name FROM submissions s JOIN users u ON s.user_id = u.id JOIN assignments a ON s.assignment_id = a.id JOIN courses c ON a.course_id = c.id ORDER BY s.submitted_at DESC').all(),
  count: () => db().prepare('SELECT COUNT(*) AS count FROM submissions').get().count,
  countToday: () => {
    const today = new Date().toISOString().slice(0, 10);
    return db().prepare("SELECT COUNT(*) AS count FROM submissions WHERE date(submitted_at) = ?").get(today).count;
  },
  grade: (id, grade, feedback) => db().prepare('UPDATE submissions SET grade = ?, feedback = ? WHERE id = ?').run(grade, feedback, id),
  getGradesForUser: (userId) => db().prepare(`
    SELECT s.*, a.title AS assignment_title, a.course_id, c.name AS course_name
    FROM submissions s
    JOIN assignments a ON s.assignment_id = a.id
    JOIN courses c ON a.course_id = c.id
    WHERE s.user_id = ? ORDER BY s.submitted_at DESC
  `).all(userId)
};

// ══════════════════════════════════════════════
// Quiz Model
// ══════════════════════════════════════════════
const Quiz = {
  getByCourseId: (courseId) => db().prepare('SELECT * FROM quizzes WHERE course_id = ? ORDER BY created_at DESC').all(courseId),
  getById: (id) => db().prepare('SELECT q.*, c.name AS course_name FROM quizzes q JOIN courses c ON q.course_id = c.id WHERE q.id = ?').get(id),
  create: (courseId, title, desc, timeLimit, maxAttempts) => db().prepare('INSERT INTO quizzes (course_id, title, description, time_limit, max_attempts) VALUES (?, ?, ?, ?, ?)').run(courseId, title, desc, timeLimit, maxAttempts),
  update: (id, title, desc, timeLimit, maxAttempts) => db().prepare('UPDATE quizzes SET title = ?, description = ?, time_limit = ?, max_attempts = ? WHERE id = ?').run(title, desc, timeLimit, maxAttempts, id),
  delete: (id) => {
    db().prepare('DELETE FROM quiz_answers WHERE attempt_id IN (SELECT id FROM quiz_attempts WHERE quiz_id = ?)').run(id);
    db().prepare('DELETE FROM quiz_attempts WHERE quiz_id = ?').run(id);
    db().prepare('DELETE FROM options WHERE question_id IN (SELECT id FROM questions WHERE quiz_id = ?)').run(id);
    db().prepare('DELETE FROM questions WHERE quiz_id = ?').run(id);
    db().prepare('DELETE FROM quizzes WHERE id = ?').run(id);
  },
  getAll: () => db().prepare('SELECT q.*, c.name AS course_name FROM quizzes q JOIN courses c ON q.course_id = c.id ORDER BY q.created_at DESC').all(),
  count: () => db().prepare('SELECT COUNT(*) AS count FROM quizzes').get().count,
  getQuestions: (quizId) => {
    const questions = db().prepare('SELECT * FROM questions WHERE quiz_id = ? ORDER BY order_num ASC').all(quizId);
    questions.forEach(q => {
      q.options = db().prepare('SELECT * FROM options WHERE question_id = ?').all(q.id);
    });
    return questions;
  },
  addQuestion: (quizId, text, type, points, orderNum) => db().prepare('INSERT INTO questions (quiz_id, question_text, question_type, points, order_num) VALUES (?, ?, ?, ?, ?)').run(quizId, text, type, points, orderNum),
  updateQuestion: (id, text, points) => db().prepare('UPDATE questions SET question_text = ?, points = ? WHERE id = ?').run(text, points, id),
  deleteQuestion: (id) => {
    db().prepare('DELETE FROM options WHERE question_id = ?').run(id);
    db().prepare('DELETE FROM questions WHERE id = ?').run(id);
  },
  addOption: (questionId, text, isCorrect) => db().prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(questionId, text, isCorrect),
  deleteOptions: (questionId) => db().prepare('DELETE FROM options WHERE question_id = ?').run(questionId),
  // Attempts
  getUserAttempts: (quizId, userId) => db().prepare('SELECT * FROM quiz_attempts WHERE quiz_id = ? AND user_id = ? ORDER BY started_at DESC').all(quizId, userId),
  startAttempt: (quizId, userId) => db().prepare('INSERT INTO quiz_attempts (quiz_id, user_id) VALUES (?, ?)').run(quizId, userId),
  completeAttempt: (attemptId, score, totalPoints) => db().prepare('UPDATE quiz_attempts SET score = ?, total_points = ?, completed_at = CURRENT_TIMESTAMP WHERE id = ?').run(score, totalPoints, attemptId),
  getAttemptById: (id) => db().prepare('SELECT * FROM quiz_attempts WHERE id = ?').get(id),
  saveAnswer: (attemptId, questionId, optionId, isCorrect) => db().prepare('INSERT INTO quiz_answers (attempt_id, question_id, selected_option_id, is_correct) VALUES (?, ?, ?, ?)').run(attemptId, questionId, optionId, isCorrect),
  getAttemptAnswers: (attemptId) => db().prepare(`
    SELECT qa.*, q.question_text, q.points, o.option_text, o.is_correct AS option_is_correct
    FROM quiz_answers qa
    JOIN questions q ON qa.question_id = q.id
    LEFT JOIN options o ON qa.selected_option_id = o.id
    WHERE qa.attempt_id = ? ORDER BY q.order_num ASC
  `).all(attemptId),
  getBestScore: (quizId, userId) => {
    const result = db().prepare('SELECT MAX(score) AS best_score, total_points FROM quiz_attempts WHERE quiz_id = ? AND user_id = ? AND completed_at IS NOT NULL').get(quizId, userId);
    return result;
  }
};

// ══════════════════════════════════════════════
// Notification Model
// ══════════════════════════════════════════════
const Notification = {
  getByUser: (userId, limit = 20) => db().prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?').all(userId, limit),
  getUnreadCount: (userId) => db().prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0').get(userId).count,
  markAsRead: (id) => db().prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id),
  markAllRead: (userId) => db().prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(userId),
  create: (userId, title, message, type = 'info', link = '') => db().prepare('INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)').run(userId, title, message, type, link),
  delete: (id) => db().prepare('DELETE FROM notifications WHERE id = ?').run(id)
};

// ══════════════════════════════════════════════
// Forum Model
// ══════════════════════════════════════════════
const Forum = {
  getPostsByCourse: (courseId) => db().prepare(`
    SELECT fp.*, u.username, u.avatar,
      (SELECT COUNT(*) FROM forum_replies WHERE post_id = fp.id) AS reply_count
    FROM forum_posts fp JOIN users u ON fp.user_id = u.id
    WHERE fp.course_id = ? ORDER BY fp.is_pinned DESC, fp.created_at DESC
  `).all(courseId),
  getPostById: (id) => {
    const post = db().prepare('SELECT fp.*, u.username, u.avatar FROM forum_posts fp JOIN users u ON fp.user_id = u.id WHERE fp.id = ?').get(id);
    if (post) {
      db().prepare('UPDATE forum_posts SET views = views + 1 WHERE id = ?').run(id);
      post.replies = db().prepare('SELECT fr.*, u.username, u.avatar FROM forum_replies fr JOIN users u ON fr.user_id = u.id WHERE fr.post_id = ? ORDER BY fr.is_best_answer DESC, fr.created_at ASC').all(id);
    }
    return post;
  },
  createPost: (courseId, userId, title, content) => db().prepare('INSERT INTO forum_posts (course_id, user_id, title, content) VALUES (?, ?, ?, ?)').run(courseId, userId, title, content),
  createReply: (postId, userId, content) => db().prepare('INSERT INTO forum_replies (post_id, user_id, content) VALUES (?, ?, ?)').run(postId, userId, content),
  deletePost: (id) => {
    db().prepare('DELETE FROM forum_replies WHERE post_id = ?').run(id);
    db().prepare('DELETE FROM forum_posts WHERE id = ?').run(id);
  },
  toggleBestAnswer: (replyId) => {
    const reply = db().prepare('SELECT is_best_answer FROM forum_replies WHERE id = ?').get(replyId);
    if (reply) {
      db().prepare('UPDATE forum_replies SET is_best_answer = ? WHERE id = ?').run(reply.is_best_answer ? 0 : 1, replyId);
    }
  }
};

// ══════════════════════════════════════════════
// Badge Model
// ══════════════════════════════════════════════
const Badge = {
  getAll: () => db().prepare('SELECT * FROM badges').all(),
  getUserBadges: (userId) => db().prepare('SELECT b.*, ub.earned_at FROM badges b JOIN user_badges ub ON b.id = ub.badge_id WHERE ub.user_id = ? ORDER BY ub.earned_at DESC').all(userId),
  award: (userId, badgeId) => {
    try {
      db().prepare('INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)').run(userId, badgeId);
    } catch (e) { /* Already has badge */ }
  },
  checkAndAward: (userId) => {
    const badges = db().prepare('SELECT * FROM badges').all();
    badges.forEach(badge => {
      const has = db().prepare('SELECT * FROM user_badges WHERE user_id = ? AND badge_id = ?').get(userId, badge.id);
      if (has) return;

      let earned = false;
      switch (badge.requirement_type) {
        case 'register':
          earned = true; break;
        case 'enroll': {
          const count = db().prepare('SELECT COUNT(*) AS c FROM enrollments WHERE user_id = ?').get(userId).c;
          earned = count >= badge.requirement_value; break;
        }
        case 'submit': {
          const count = db().prepare('SELECT COUNT(*) AS c FROM submissions WHERE user_id = ?').get(userId).c;
          earned = count >= badge.requirement_value; break;
        }
        case 'perfect_quiz': {
          const perfect = db().prepare('SELECT COUNT(*) AS c FROM quiz_attempts WHERE user_id = ? AND score = total_points AND completed_at IS NOT NULL AND total_points > 0').get(userId).c;
          earned = perfect >= badge.requirement_value; break;
        }
        case 'streak': {
          const user = db().prepare('SELECT streak_days FROM users WHERE id = ?').get(userId);
          earned = user && user.streak_days >= badge.requirement_value; break;
        }
        case 'forum_reply': {
          const count = db().prepare('SELECT COUNT(*) AS c FROM forum_replies WHERE user_id = ?').get(userId).c;
          earned = count >= badge.requirement_value; break;
        }
      }
      if (earned) {
        db().prepare('INSERT OR IGNORE INTO user_badges (user_id, badge_id) VALUES (?, ?)').run(userId, badge.id);
        Notification.create(userId, '🏆 Huy hiệu mới!', 'Bạn đã đạt huy hiệu "' + badge.name + '"!', 'success', '/student/profile');
      }
    });
  }
};

// ══════════════════════════════════════════════
// Note Model
// ══════════════════════════════════════════════
const Note = {
  getByUser: (userId) => db().prepare('SELECT n.*, c.name AS course_name FROM notes n LEFT JOIN courses c ON n.course_id = c.id WHERE n.user_id = ? ORDER BY n.updated_at DESC').all(userId),
  getById: (id) => db().prepare('SELECT * FROM notes WHERE id = ?').get(id),
  create: (userId, courseId, title, content) => db().prepare('INSERT INTO notes (user_id, course_id, title, content) VALUES (?, ?, ?, ?)').run(userId, courseId || null, title, content),
  update: (id, title, content) => db().prepare('UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(title, content, id),
  delete: (id) => db().prepare('DELETE FROM notes WHERE id = ?').run(id)
};

// ══════════════════════════════════════════════
// Transaction Model
// ══════════════════════════════════════════════
const Transaction = {
  create: (userId, courseId, amount, method = 'mock') => {
    return db().prepare('INSERT INTO transactions (user_id, course_id, amount, payment_method) VALUES (?, ?, ?, ?)').run(userId, courseId, amount, method);
  },
  getByUser: (userId) => {
    return db().prepare('SELECT t.*, c.name as course_name FROM transactions t JOIN courses c ON t.course_id = c.id WHERE t.user_id = ? ORDER BY t.created_at DESC').all(userId);
  },
  getRevenueByInstructor: (instructorId) => {
    return db().prepare('SELECT SUM(amount) as total_revenue, COUNT(*) as sales_count FROM transactions t JOIN courses c ON t.course_id = c.id WHERE c.instructor_id = ? AND t.status = "success"').get(instructorId);
  },
  getSalesByInstructor: (instructorId) => {
    return db().prepare('SELECT t.*, c.name as course_name, u.username as student_name FROM transactions t JOIN courses c ON t.course_id = c.id JOIN users u ON t.user_id = u.id WHERE c.instructor_id = ? ORDER BY t.created_at DESC').all(instructorId);
  }
};

// ══════════════════════════════════════════════
// Library Model
// ══════════════════════════════════════════════
const Library = {
  getAll: (search = '', category = '') => {
    let query = 'SELECT l.*, u.full_name as uploader_name FROM library_documents l JOIN users u ON l.uploaded_by = u.id';
    let params = [];
    let conditions = [];
    if (search) {
      conditions.push('(l.title LIKE ? OR l.description LIKE ?)');
      params.push(`%${search}%`, `%${search}%`);
    }
    if (category) {
      conditions.push('l.category = ?');
      params.push(category);
    }
    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }
    query += ' ORDER BY l.created_at DESC';
    return db().prepare(query).all(...params);
  },
  getById: (id) => db().prepare('SELECT * FROM library_documents WHERE id = ?').get(id),
  create: (title, description, filename, filepath, category, uploadedBy) => {
    return db().prepare('INSERT INTO library_documents (title, description, filename, filepath, category, uploaded_by) VALUES (?, ?, ?, ?, ?, ?)').run(title, description, filename, filepath, category, uploadedBy);
  },
  incrementDownload: (id) => db().prepare('UPDATE library_documents SET downloads_count = downloads_count + 1 WHERE id = ?').run(id)
};

// ══════════════════════════════════════════════
// StudyPlan Model
// ══════════════════════════════════════════════
const StudyPlan = {
  getByUser: (userId) => db().prepare('SELECT * FROM study_tasks WHERE user_id = ? ORDER BY created_at DESC').all(userId),
  create: (userId, title, description, dueDate) => {
    return db().prepare('INSERT INTO study_tasks (user_id, title, description, due_date) VALUES (?, ?, ?, ?)').run(userId, title, description, dueDate);
  },
  updateStatus: (id, userId, status) => {
    return db().prepare('UPDATE study_tasks SET status = ? WHERE id = ? AND user_id = ?').run(status, id, userId);
  },
  delete: (id, userId) => db().prepare('DELETE FROM study_tasks WHERE id = ? AND user_id = ?').run(id, userId)
};

module.exports = { User, Course, Assignment, Submission, Quiz, Notification, Forum, Badge, Note, Transaction, Library, StudyPlan };
