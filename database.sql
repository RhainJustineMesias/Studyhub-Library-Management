

CREATE DATABASE IF NOT EXISTS studyhub_db;
USE studyhub_db;

-- ─── Librarians (Admin Users) ────────────────────────────────
CREATE TABLE IF NOT EXISTS librarians (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    username    VARCHAR(50)  UNIQUE NOT NULL,
    password    VARCHAR(255) NOT NULL,
    full_name   VARCHAR(100) NOT NULL,
    email       VARCHAR(100),
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─── Books ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS books (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    title       VARCHAR(255) NOT NULL,
    author      VARCHAR(150) NOT NULL,
    isbn        VARCHAR(30)  UNIQUE NOT NULL,
    category    VARCHAR(50)  NOT NULL,
    quantity    INT          DEFAULT 1,
    status      ENUM('available','borrowed','reserved') DEFAULT 'available',
    cover_emoji VARCHAR(10)  DEFAULT '📚',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─── Students ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS students (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    student_id     VARCHAR(20)  UNIQUE NOT NULL,
    name           VARCHAR(100) NOT NULL,
    grade          VARCHAR(20),
    email          VARCHAR(100),
    books_borrowed INT     DEFAULT 0,
    status         ENUM('active','warning','inactive') DEFAULT 'active',
    created_at     DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ─── Transactions (Borrow / Return) ──────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    txn_id       VARCHAR(30)  UNIQUE NOT NULL,
    student_name VARCHAR(100) NOT NULL,
    student_ref  INT,
    book_title   VARCHAR(255) NOT NULL,
    book_ref     INT,
    borrow_date  DATE NOT NULL,
    due_date     DATE NOT NULL,
    return_date  DATE DEFAULT NULL,
    status       ENUM('active','returned','overdue') DEFAULT 'active',
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_ref) REFERENCES students(id) ON DELETE SET NULL,
    FOREIGN KEY (book_ref)    REFERENCES books(id)    ON DELETE SET NULL
);

-- ─── History / Audit Log ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS history_log (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    action       VARCHAR(100) NOT NULL,
    details      TEXT,
    performed_by VARCHAR(100) DEFAULT 'System',
    user_ref     INT          DEFAULT NULL,
    ip_address   VARCHAR(50),
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
--  SEED DATA
-- ============================================================

-- Default librarian: username=admin  password=admin123
INSERT INTO librarians (username, password, full_name, email) VALUES
('admin',  'admin123',  'Carl Librarian', 'admin@studyhub.edu'),
('john',   'john123',   'John Doe',       'john@studyhub.edu');

-- Sample Books
INSERT INTO books (title, author, isbn, category, quantity, status, cover_emoji) VALUES
('The Great Gatsby',             'F. Scott Fitzgerald', '978-0743273565', 'Fiction',      3, 'available', '📚'),
('To Kill a Mockingbird',        'Harper Lee',          '978-0446310789', 'Fiction',      2, 'borrowed',  '📖'),
('1984',                         'George Orwell',       '978-0451524935', 'Fiction',      4, 'available', '📕'),
('Pride and Prejudice',          'Jane Austen',         '978-0141439518', 'Literature',   2, 'available', '📗'),
('The Catcher in the Rye',       'J.D. Salinger',       '978-0316769488', 'Fiction',      1, 'reserved',  '📘'),
('Calculus: Early Transcendentals','James Stewart',     '978-1285741550', 'Mathematics',  5, 'available', '📐'),
('A Brief History of Time',      'Stephen Hawking',     '978-0553380163', 'Science',      3, 'borrowed',  '🔭'),
('Sapiens',                      'Yuval Noah Harari',   '978-0062316097', 'History',      4, 'available', '🏛️'),
('Clean Code',                   'Robert C. Martin',    '978-0132350884', 'Non-Fiction',  2, 'available', '💻'),
('The Art of War',               'Sun Tzu',             '978-1599869773', 'History',      3, 'available', '⚔️');

-- Sample Students
INSERT INTO students (student_id, name, grade, email, books_borrowed, status) VALUES
('STU001', 'Alice Johnson',  '10-A', 'alice@school.edu',   2, 'active'),
('STU002', 'Bob Smith',      '11-B', 'bob@school.edu',     0, 'active'),
('STU003', 'Charlie Brown',  '9-C',  'charlie@school.edu', 1, 'active'),
('STU004', 'Diana Prince',   '12-A', 'diana@school.edu',   3, 'warning'),
('STU005', 'Edward Norton',  '10-B', 'edward@school.edu',  0, 'active');

-- Sample Transactions
INSERT INTO transactions (txn_id, student_name, student_ref, book_title, book_ref, borrow_date, due_date, status) VALUES
('TXN001', 'Alice Johnson', 1, 'To Kill a Mockingbird', 2, CURDATE() - INTERVAL 5 DAY,  CURDATE() + INTERVAL 9 DAY,  'active'),
('TXN002', 'Charlie Brown', 3, 'A Brief History of Time', 7, CURDATE() - INTERVAL 20 DAY, CURDATE() - INTERVAL 6 DAY, 'overdue'),
('TXN003', 'Diana Prince',  4, '1984',                  3, CURDATE() - INTERVAL 15 DAY, CURDATE() - INTERVAL 1 DAY, 'returned');

UPDATE transactions SET return_date = CURDATE() - INTERVAL 2 DAY WHERE txn_id = 'TXN003';

-- Sample History
INSERT INTO history_log (action, details, performed_by, ip_address) VALUES
('Book Borrowed',  'To Kill a Mockingbird — Alice Johnson', 'admin', '192.168.1.100'),
('Book Returned',  '1984 — Diana Prince',                   'john',  '192.168.1.100'),
('Overdue Notice', 'Sent reminder to Charlie Brown',        'System','127.0.0.1'),
('Book Added',     'Clean Code by Robert C. Martin',        'admin', '192.168.1.100'),
('Student Added',  'Edward Norton',                         'admin', '192.168.1.101');
