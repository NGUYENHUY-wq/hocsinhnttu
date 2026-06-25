const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'data', 'app.db');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

let db = null;

class DatabaseWrapper {
  constructor(sqlDb) {
    this._db = sqlDb;
  }

  save() {
    const data = this._db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }

  exec(sql) {
    this._db.run(sql);
    this.save();
  }

  prepare(sql) {
    const self = this;
    return {
      run(...params) {
        const stmt = self._db.prepare(sql);
        stmt.bind(params);
        stmt.step();
        stmt.free();
        const changes = self._db.getRowsModified();
        const info = self._db.exec("SELECT last_insert_rowid() AS id");
        const lastInsertRowid = info.length > 0 ? info[0].values[0][0] : 0;
        self.save();
        return { changes, lastInsertRowid };
      },
      get(...params) {
        const stmt = self._db.prepare(sql);
        stmt.bind(params);
        if (stmt.step()) {
          const cols = stmt.getColumnNames();
          const vals = stmt.get();
          stmt.free();
          const row = {};
          cols.forEach((col, i) => { row[col] = vals[i]; });
          return row;
        }
        stmt.free();
        return undefined;
      },
      all(...params) {
        const results = [];
        const stmt = self._db.prepare(sql);
        stmt.bind(params);
        while (stmt.step()) {
          const cols = stmt.getColumnNames();
          const vals = stmt.get();
          const row = {};
          cols.forEach((col, i) => { row[col] = vals[i]; });
          results.push(row);
        }
        stmt.free();
        return results;
      }
    };
  }
}

async function initDatabase() {
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new DatabaseWrapper(new SQL.Database(fileBuffer));
  } else {
    db = new DatabaseWrapper(new SQL.Database());
  }

  db._db.run("PRAGMA foreign_keys = ON");

  // ══════════════════════════════════════════════
  // CORE TABLES
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      avatar TEXT DEFAULT '',
      role TEXT DEFAULT 'student' CHECK(role IN ('student','admin','instructor')),
      xp INTEGER DEFAULT 0,
      level INTEGER DEFAULT 1,
      streak_days INTEGER DEFAULT 0,
      last_active_date TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      price INTEGER DEFAULT 0,
      instructor_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (instructor_id) REFERENCES users(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      course_id INTEGER,
      enrolled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (course_id) REFERENCES courses(id),
      UNIQUE(user_id, course_id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,
      status TEXT DEFAULT 'success',
      payment_method TEXT DEFAULT 'mock',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (course_id) REFERENCES courses(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER,
      filename TEXT,
      filepath TEXT,
      uploaded_by INTEGER,
      uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (course_id) REFERENCES courses(id),
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER,
      title TEXT NOT NULL,
      description TEXT,
      due_date TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (course_id) REFERENCES courses(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER,
      user_id INTEGER,
      filename TEXT,
      filepath TEXT,
      grade REAL DEFAULT NULL,
      feedback TEXT DEFAULT '',
      submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assignment_id) REFERENCES assignments(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // ══════════════════════════════════════════════
  // QUIZ SYSTEM
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS quizzes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      time_limit INTEGER DEFAULT 0,
      max_attempts INTEGER DEFAULT 1,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (course_id) REFERENCES courses(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quiz_id INTEGER NOT NULL,
      question_text TEXT NOT NULL,
      question_type TEXT DEFAULT 'multiple_choice',
      points INTEGER DEFAULT 1,
      order_num INTEGER DEFAULT 0,
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question_id INTEGER NOT NULL,
      option_text TEXT NOT NULL,
      is_correct INTEGER DEFAULT 0,
      FOREIGN KEY (question_id) REFERENCES questions(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS quiz_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quiz_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      score REAL DEFAULT 0,
      total_points REAL DEFAULT 0,
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (quiz_id) REFERENCES quizzes(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS quiz_answers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      selected_option_id INTEGER,
      is_correct INTEGER DEFAULT 0,
      FOREIGN KEY (attempt_id) REFERENCES quiz_attempts(id),
      FOREIGN KEY (question_id) REFERENCES questions(id)
    )
  `);

  // ══════════════════════════════════════════════
  // NOTIFICATIONS
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT,
      type TEXT DEFAULT 'info',
      link TEXT DEFAULT '',
      is_read INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // ══════════════════════════════════════════════
  // GLOBAL LIBRARY
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS library_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      filename TEXT NOT NULL,
      filepath TEXT NOT NULL,
      category TEXT DEFAULT 'Khác',
      uploaded_by INTEGER NOT NULL,
      downloads_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (uploaded_by) REFERENCES users(id)
    )
  `);

  // ══════════════════════════════════════════════
  // STUDY PLAN (KANBAN)
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS study_tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT DEFAULT 'todo' CHECK(status IN ('todo', 'in_progress', 'done')),
      due_date DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // ══════════════════════════════════════════════
  // FORUM / DISCUSSION
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS forum_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      is_pinned INTEGER DEFAULT 0,
      views INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (course_id) REFERENCES courses(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS forum_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      is_best_answer INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (post_id) REFERENCES forum_posts(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // ══════════════════════════════════════════════
  // GAMIFICATION - BADGES
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      icon TEXT DEFAULT 'bi-trophy',
      color TEXT DEFAULT '#fbbf24',
      requirement_type TEXT NOT NULL,
      requirement_value INTEGER DEFAULT 1
    )
  `);

  db._db.run(`
    CREATE TABLE IF NOT EXISTS user_badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      badge_id INTEGER NOT NULL,
      earned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (badge_id) REFERENCES badges(id),
      UNIQUE(user_id, badge_id)
    )
  `);

  // ══════════════════════════════════════════════
  // NOTES & BOOKMARKS
  // ══════════════════════════════════════════════
  db._db.run(`
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      course_id INTEGER,
      title TEXT DEFAULT 'Ghi chú mới',
      content TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (course_id) REFERENCES courses(id)
    )
  `);

  db.save();
  seedData();
  return db;
}

// ══════════════════════════════════════════════
// SEED DATA
// ══════════════════════════════════════════════
function seedData() {
  const result = db.prepare('SELECT COUNT(*) AS count FROM users').get();
  if (result.count > 0) return;

  console.log('🌱 Seeding sample data...');

  const adminHash = bcrypt.hashSync('admin123', 10);
  const studentHash = bcrypt.hashSync('student123', 10);

  db.prepare('INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)').run('admin', adminHash, 'Quản trị viên', 'admin');
  db.prepare('INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)').run('instructor1', adminHash, 'Giảng viên 1', 'instructor');
  db.prepare('INSERT INTO users (username, password_hash, full_name, role, xp) VALUES (?, ?, ?, ?, ?)').run('student1', studentHash, 'Nguyễn Văn A', 'student', 150);
  db.prepare('INSERT INTO users (username, password_hash, full_name, role, xp) VALUES (?, ?, ?, ?, ?)').run('student2', studentHash, 'Trần Thị B', 'student', 80);

  // Courses
  db.prepare('INSERT INTO courses (name, description, price, instructor_id) VALUES (?, ?, ?, ?)').run('Lập trình Web Cơ bản', 'HTML, CSS, JavaScript, Node.js cơ bản và nâng cao. Xây dựng ứng dụng web từ frontend đến backend.', 0, 2);
  db.prepare('INSERT INTO courses (name, description, price, instructor_id) VALUES (?, ?, ?, ?)').run('Cấu trúc Dữ liệu và Giải thuật', 'SQL, thiết kế CSDL quan hệ, tối ưu truy vấn, indexing và transaction.', 299000, 2);
  db.prepare('INSERT INTO courses (name, description, price, instructor_id) VALUES (?, ?, ?, ?)').run('Trí tuệ nhân tạo (AI)', 'Machine Learning, Deep Learning, xử lý ngôn ngữ tự nhiên và thị giác máy tính.', 499000, 2);

  // Assignments
  db.prepare('INSERT INTO assignments (course_id, title, description, due_date) VALUES (?, ?, ?, ?)').run(1, 'Bài tập 1: CV cá nhân', 'Tạo trang CV cá nhân bằng HTML/CSS responsive.', '2026-07-20');
  db.prepare('INSERT INTO assignments (course_id, title, description, due_date) VALUES (?, ?, ?, ?)').run(1, 'Bài tập 2: Todo App', 'Xây dựng ứng dụng Todo List bằng JavaScript.', '2026-07-30');
  db.prepare('INSERT INTO assignments (course_id, title, description, due_date) VALUES (?, ?, ?, ?)').run(2, 'Bài tập 1: Thiết kế ERD', 'Thiết kế Entity-Relationship Diagram cho hệ thống quản lý thư viện.', '2026-07-25');
  db.prepare('INSERT INTO assignments (course_id, title, description, due_date) VALUES (?, ?, ?, ?)').run(3, 'Bài tập 1: Phân loại Iris', 'Sử dụng scikit-learn phân loại bộ dữ liệu Iris.', '2026-08-01');

  // Enroll student1 in courses 1 and 2
  db.prepare('INSERT INTO enrollments (user_id, course_id) VALUES (?, ?)').run(3, 1);
  db.prepare('INSERT INTO enrollments (user_id, course_id) VALUES (?, ?)').run(3, 2);

  // ── Sample Quiz for Course 1 ──
  db.prepare('INSERT INTO quizzes (course_id, title, description, time_limit, max_attempts) VALUES (?, ?, ?, ?, ?)').run(1, 'Kiểm tra HTML/CSS cơ bản', 'Bài kiểm tra trắc nghiệm kiến thức HTML và CSS nền tảng.', 15, 3);

  // Question 1
  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(1, 'HTML là viết tắt của gì?', 1, 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(1, 'Hyper Text Markup Language', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(1, 'High Tech Modern Language', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(1, 'Home Tool Markup Language', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(1, 'Hyperlinks and Text Markup Language', 0);

  // Question 2
  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(1, 'Thẻ nào dùng để tạo liên kết?', 1, 2);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(2, '<a>', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(2, '<link>', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(2, '<href>', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(2, '<url>', 0);

  // Question 3
  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(1, 'CSS property nào thay đổi màu chữ?', 1, 3);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(3, 'color', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(3, 'font-color', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(3, 'text-color', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(3, 'foreground-color', 0);

  // Question 4
  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(1, 'Thẻ nào dùng cho tiêu đề lớn nhất?', 1, 4);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(4, '<h1>', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(4, '<heading>', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(4, '<h6>', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(4, '<title>', 0);

  // Question 5
  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(1, 'Thuộc tính nào dùng để căn giữa flex items?', 1, 5);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(5, 'justify-content: center', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(5, 'text-align: center', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(5, 'align: center', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(5, 'margin: center', 0);

  // ── Sample Quiz for Course 2 ──
  db.prepare('INSERT INTO quizzes (course_id, title, description, time_limit, max_attempts) VALUES (?, ?, ?, ?, ?)').run(2, 'Kiểm tra SQL cơ bản', 'Kiến thức cơ bản về ngôn ngữ truy vấn SQL.', 10, 2);

  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(2, 'Lệnh nào dùng để truy vấn dữ liệu?', 1, 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(6, 'SELECT', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(6, 'GET', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(6, 'FETCH', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(6, 'RETRIEVE', 0);

  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(2, 'Từ khóa nào dùng để lọc dữ liệu?', 1, 2);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(7, 'WHERE', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(7, 'FILTER', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(7, 'HAVING', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(7, 'WHEN', 0);

  db.prepare('INSERT INTO questions (quiz_id, question_text, points, order_num) VALUES (?, ?, ?, ?)').run(2, 'JOIN nào trả về tất cả bản ghi từ bảng bên trái?', 1, 3);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(8, 'LEFT JOIN', 1);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(8, 'RIGHT JOIN', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(8, 'INNER JOIN', 0);
  db.prepare('INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)').run(8, 'CROSS JOIN', 0);

  // ── Badges ──
  db.prepare('INSERT INTO badges (name, description, icon, color, requirement_type, requirement_value) VALUES (?, ?, ?, ?, ?, ?)').run('Người mới', 'Đăng ký tài khoản', 'bi-star-fill', '#60a5fa', 'register', 1);
  db.prepare('INSERT INTO badges (name, description, icon, color, requirement_type, requirement_value) VALUES (?, ?, ?, ?, ?, ?)').run('Học viên chăm chỉ', 'Đăng ký 3 khóa học', 'bi-book-fill', '#34d399', 'enroll', 3);
  db.prepare('INSERT INTO badges (name, description, icon, color, requirement_type, requirement_value) VALUES (?, ?, ?, ?, ?, ?)').run('Nộp bài đầu tiên', 'Nộp bài tập lần đầu', 'bi-send-fill', '#a78bfa', 'submit', 1);
  db.prepare('INSERT INTO badges (name, description, icon, color, requirement_type, requirement_value) VALUES (?, ?, ?, ?, ?, ?)').run('Quiz Master', 'Đạt 100% trong quiz', 'bi-trophy-fill', '#fbbf24', 'perfect_quiz', 1);
  db.prepare('INSERT INTO badges (name, description, icon, color, requirement_type, requirement_value) VALUES (?, ?, ?, ?, ?, ?)').run('7 ngày liên tục', 'Đăng nhập 7 ngày liên tục', 'bi-fire', '#f87171', 'streak', 7);
  db.prepare('INSERT INTO badges (name, description, icon, color, requirement_type, requirement_value) VALUES (?, ?, ?, ?, ?, ?)').run('Người hỗ trợ', 'Trả lời 5 bài trên diễn đàn', 'bi-chat-heart-fill', '#fb923c', 'forum_reply', 5);

  // Give student1 the "Người mới" badge
  db.prepare('INSERT INTO user_badges (user_id, badge_id) VALUES (?, ?)').run(2, 1);

  // ── Welcome Notification for student1 ──
  db.prepare('INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)').run(2, 'Chào mừng bạn!', 'Chào mừng bạn đến với Student Portal. Hãy bắt đầu khám phá các khóa học!', 'success', '/student/dashboard');
  db.prepare('INSERT INTO notifications (user_id, title, message, type, link) VALUES (?, ?, ?, ?, ?)').run(2, 'Bài kiểm tra mới', 'Khóa "Lập trình Web" vừa có bài kiểm tra trắc nghiệm mới.', 'info', '/student/courses/1');

  // ── Sample Forum Post ──
  db.prepare('INSERT INTO forum_posts (course_id, user_id, title, content) VALUES (?, ?, ?, ?)').run(1, 3, 'Làm sao để căn giữa một div?', 'Chào mọi người, mình đang học CSS cơ bản nhưng không biết cách tốt nhất để căn giữa một thẻ div cả theo chiều dọc và ngang. Ai giúp mình với!');
  db.prepare('INSERT INTO forum_replies (post_id, user_id, content, is_best_answer) VALUES (?, ?, ?, ?)').run(1, 2, 'Bạn có thể dùng Flexbox nhé: display: flex; align-items: center; justify-content: center;', 1);

  // ── Sample Library Documents ──
  db.prepare('INSERT INTO library_documents (title, description, filename, filepath, category, uploaded_by, downloads_count) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'Tài liệu ôn thi Lập trình Web', 
    'Tổng hợp 100 câu hỏi phỏng vấn Frontend thường gặp.', 
    '100-cau-hoi-frontend.pdf', 
    '/uploads/library/100-cau-hoi-frontend.pdf', 
    'CNTT', 
    1, 
    45
  );
  db.prepare('INSERT INTO library_documents (title, description, filename, filepath, category, uploaded_by, downloads_count) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    'Bí kíp Tiếng Anh Giao Tiếp', 
    'Sách điện tử hướng dẫn luyện phát âm chuẩn giọng Mỹ.', 
    'english-pronunciation.pdf', 
    '/uploads/library/english-pronunciation.pdf', 
    'Ngoại ngữ', 
    2, 
    120
  );

  // ── Sample Study Tasks for student1 ──
  db.prepare('INSERT INTO study_tasks (user_id, title, description, status) VALUES (?, ?, ?, ?)').run(3, 'Đọc chương 1 sách Clean Code', 'Đọc hiểu và note lại các quy tắc đặt tên.', 'done');
  db.prepare('INSERT INTO study_tasks (user_id, title, description, status) VALUES (?, ?, ?, ?)').run(3, 'Làm bài tập Javascript buổi 2', 'Hoàn thành Todo list app.', 'in_progress');
  db.prepare('INSERT INTO study_tasks (user_id, title, description, status) VALUES (?, ?, ?, ?)').run(3, 'Ôn tập React Hooks', 'Xem lại video bài giảng về useEffect.', 'todo');

  console.log('✅ Full sample data seeded (users, courses, quizzes, badges, notifications, forum, library, study plan)!');
  console.log('   🔑 Admin:   admin / admin123');
  console.log('   🔑 Student: student1 / student123');
}

module.exports = { initDatabase, getDb: () => db };
