from flask import Flask, render_template, request, jsonify, redirect, url_for, session, flash
from flask_mysqldb import MySQL
from datetime import datetime, timedelta
import os

app = Flask(__name__)
app.secret_key = 'studyhub_secret_key_2024'

# mysql config
app.config['MYSQL_HOST']     = 'localhost'
app.config['MYSQL_USER']     = 'root'
app.config['MYSQL_PASSWORD'] = ''          
app.config['MYSQL_DB']       = 'studyhub_db'
app.config['MYSQL_CURSORCLASS'] = 'DictCursor'

mysql = MySQL(app)
# auth routes
@app.route('/', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form['username']
        password = request.form['password']
        cur = mysql.connection.cursor()
        cur.execute("SELECT * FROM librarians WHERE username = %s AND password = %s", (username, password))
        user = cur.fetchone()
        cur.close()
        if user:
            session['logged_in'] = True
            session['user_id']   = user['id']
            session['username']  = user['username']
            session['full_name'] = user['full_name']
            return redirect(url_for('dashboard'))
        flash('Invalid credentials. Please try again.', 'error')
    return render_template('login.html')

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

def login_required(f):
    from functools import wraps
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get('logged_in'):
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated

# main dashboard
@app.route('/dashboard')
@login_required
def dashboard():
    cur = mysql.connection.cursor()
    cur.execute("SELECT COUNT(*) as total FROM books")
    total_books = cur.fetchone()['total']
    cur.execute("SELECT COUNT(*) as total FROM books WHERE status = 'available'")
    available_books = cur.fetchone()['total']
    cur.execute("SELECT COUNT(*) as total FROM books WHERE status = 'borrowed'")
    borrowed_books = cur.fetchone()['total']
    cur.execute("SELECT COUNT(*) as total FROM transactions WHERE status = 'overdue'")
    overdue_books = cur.fetchone()['total']
    cur.execute("""
        SELECT h.*, s.name as student_name FROM history_log h
        LEFT JOIN students s ON h.user_ref = s.id
        ORDER BY h.created_at DESC LIMIT 10
    """)
    recent_activity = cur.fetchall()
    cur.close()
    return render_template('dashboard.html',
        total_books=total_books,
        available_books=available_books,
        borrowed_books=borrowed_books,
        overdue_books=overdue_books,
        recent_activity=recent_activity
    )

# books api
@app.route('/api/books', methods=['GET'])
@login_required
def get_books():
    filter_status = request.args.get('filter', 'all')
    search = request.args.get('search', '')
    cur = mysql.connection.cursor()
    query = "SELECT * FROM books WHERE 1=1"
    params = []
    if filter_status != 'all':
        query += " AND status = %s"
        params.append(filter_status)
    if search:
        query += " AND (title LIKE %s OR author LIKE %s OR isbn LIKE %s)"
        like = f'%{search}%'
        params.extend([like, like, like])
    query += " ORDER BY id DESC"
    cur.execute(query, params)
    books = cur.fetchall()
    cur.close()
    return jsonify(books)

@app.route('/api/books', methods=['POST'])
@login_required
def add_book():
    data = request.json
    cur = mysql.connection.cursor()
    cur.execute("""
        INSERT INTO books (title, author, isbn, category, quantity, status)
        VALUES (%s, %s, %s, %s, %s, 'available')
    """, (data['title'], data['author'], data['isbn'], data['category'], data.get('quantity', 1)))
    mysql.connection.commit()
    book_id = cur.lastrowid
    log_history(cur, 'Book Added', f"{data['title']} by {data['author']}", session.get('username', 'System'))
    mysql.connection.commit()
    cur.close()
    return jsonify({'success': True, 'id': book_id})

@app.route('/api/books/<int:book_id>', methods=['PUT'])
@login_required
def update_book(book_id):
    data = request.json
    cur = mysql.connection.cursor()
    cur.execute("""
        UPDATE books SET title=%s, author=%s, isbn=%s, category=%s, quantity=%s WHERE id=%s
    """, (data['title'], data['author'], data['isbn'], data['category'], data.get('quantity', 1), book_id))
    mysql.connection.commit()
    cur.close()
    return jsonify({'success': True})

@app.route('/api/books/<int:book_id>', methods=['DELETE'])
@login_required
def delete_book(book_id):
    cur = mysql.connection.cursor()
    cur.execute("SELECT title FROM books WHERE id = %s", (book_id,))
    book = cur.fetchone()
    cur.execute("DELETE FROM books WHERE id = %s", (book_id,))
    mysql.connection.commit()
    if book:
        log_history(cur, 'Book Deleted', book['title'], session.get('username', 'System'))
        mysql.connection.commit()
    cur.close()
    return jsonify({'success': True})

# students api
@app.route('/api/students', methods=['GET'])
@login_required
def get_students():
    search = request.args.get('search', '')
    cur = mysql.connection.cursor()
    if search:
        like = f'%{search}%'
        cur.execute("SELECT * FROM students WHERE name LIKE %s OR student_id LIKE %s OR email LIKE %s ORDER BY id DESC",
                    (like, like, like))
    else:
        cur.execute("SELECT * FROM students ORDER BY id DESC")
    students = cur.fetchall()
    cur.close()
    return jsonify(students)

@app.route('/api/students', methods=['POST'])
@login_required
def add_student():
    data = request.json
    cur = mysql.connection.cursor()
    cur.execute("SELECT id FROM students WHERE student_id = %s", (data['student_id'],))
    if cur.fetchone():
        return jsonify({'success': False, 'message': 'Student ID already exists'})
    cur.execute("""
        INSERT INTO students (student_id, name, grade, email, status)
        VALUES (%s, %s, %s, %s, 'active')
    """, (data['student_id'], data['name'], data['grade'], data['email']))
    mysql.connection.commit()
    log_history(cur, 'Student Added', data['name'], session.get('username', 'System'))
    mysql.connection.commit()
    cur.close()
    return jsonify({'success': True})

@app.route('/api/students/<int:student_id>', methods=['PUT'])
@login_required
def update_student(student_id):
    data = request.json
    cur = mysql.connection.cursor()
    cur.execute("""
        UPDATE students SET name=%s, grade=%s, email=%s WHERE id=%s
    """, (data['name'], data['grade'], data['email'], student_id))
    mysql.connection.commit()
    cur.close()
    return jsonify({'success': True})

@app.route('/api/students/<int:student_id>', methods=['DELETE'])
@login_required
def delete_student(student_id):
    cur = mysql.connection.cursor()
    cur.execute("DELETE FROM students WHERE id = %s", (student_id,))
    mysql.connection.commit()
    cur.close()
    return jsonify({'success': True})

# transaction api
@app.route('/api/transactions', methods=['GET'])
@login_required
def get_transactions():
    filter_status = request.args.get('filter', 'all')
    cur = mysql.connection.cursor()

    # Auto-update overdue
    cur.execute("""
        UPDATE transactions SET status='overdue'
        WHERE status='active' AND due_date < CURDATE()
    """)
    mysql.connection.commit()
    query = "SELECT * FROM transactions WHERE 1=1"
    params = []
    if filter_status != 'all':
        query += " AND status = %s"
        params.append(filter_status)
    query += " ORDER BY id DESC"
    cur.execute(query, params)
    txns = cur.fetchall()
    for t in txns:
        if t.get('borrow_date'):
            t['borrow_date'] = str(t['borrow_date'])
        if t.get('due_date'):
            t['due_date'] = str(t['due_date'])
        if t.get('return_date'):
            t['return_date'] = str(t['return_date'])
    cur.close()
    return jsonify(txns)

@app.route('/api/transactions', methods=['POST'])
@login_required
def add_transaction():
    data = request.json
    cur = mysql.connection.cursor()
    cur.execute("SELECT * FROM students WHERE student_id = %s", (data['student_id'],))
    student = cur.fetchone()
    if not student:
        return jsonify({'success': False, 'message': 'Student ID not found'})
    cur.execute("SELECT * FROM books WHERE isbn = %s", (data['book_isbn'],))
    book = cur.fetchone()
    if not book:
        return jsonify({'success': False, 'message': 'Book ISBN not found'})
    if book['status'] != 'available':
        return jsonify({'success': False, 'message': f'Book is currently {book["status"]}'})
    borrow_date = datetime.now().date()
    due_date = borrow_date + timedelta(days=int(data.get('duration', 14)))
    txn_id = f"TXN{datetime.now().strftime('%Y%m%d%H%M%S')}"
    cur.execute("""
        INSERT INTO transactions (txn_id, student_name, student_ref, book_title, book_ref, borrow_date, due_date, status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, 'active')
    """, (txn_id, student['name'], student['id'], book['title'], book['id'], borrow_date, due_date))
    cur.execute("UPDATE books SET status='borrowed' WHERE id=%s", (book['id'],))
    cur.execute("UPDATE students SET books_borrowed = books_borrowed + 1 WHERE id=%s", (student['id'],))
    mysql.connection.commit()
    log_history(cur, 'Book Borrowed', f"{book['title']} — {student['name']}", session.get('username', 'System'))
    mysql.connection.commit()
    cur.close()
    return jsonify({'success': True, 'txn_id': txn_id})

@app.route('/api/transactions/<int:txn_id>/return', methods=['POST'])
@login_required
def return_book(txn_id):
    cur = mysql.connection.cursor()
    cur.execute("SELECT * FROM transactions WHERE id = %s", (txn_id,))
    txn = cur.fetchone()
    if not txn or txn['status'] == 'returned':
        return jsonify({'success': False, 'message': 'Transaction not found or already returned'})
    cur.execute("UPDATE transactions SET status='returned', return_date=CURDATE() WHERE id=%s", (txn_id,))
    cur.execute("UPDATE books SET status='available' WHERE id=%s", (txn['book_ref'],))
    cur.execute("UPDATE students SET books_borrowed = GREATEST(books_borrowed - 1, 0) WHERE id=%s", (txn['student_ref'],))
    mysql.connection.commit()
    log_history(cur, 'Book Returned', f"{txn['book_title']} — {txn['student_name']}", session.get('username', 'System'))
    mysql.connection.commit()
    cur.close()
    return jsonify({'success': True})

# history api
@app.route('/api/history', methods=['GET'])
@login_required
def get_history():
    cur = mysql.connection.cursor()
    cur.execute("SELECT * FROM history_log ORDER BY created_at DESC LIMIT 100")
    history = cur.fetchall()
    for h in history:
        if h.get('created_at'):
            h['created_at'] = str(h['created_at'])
    cur.close()
    return jsonify(history)

# reports api
@app.route('/api/reports', methods=['GET'])
@login_required
def get_reports():
    cur = mysql.connection.cursor()
    today = datetime.now().date()
    cur.execute("SELECT COUNT(*) as c FROM transactions WHERE DATE(borrow_date) = %s", (today,))
    today_checkouts = cur.fetchone()['c']
    cur.execute("SELECT COUNT(*) as c FROM transactions WHERE DATE(return_date) = %s", (today,))
    today_returns = cur.fetchone()['c']
    cur.execute("""
        SELECT DATE_FORMAT(borrow_date, '%Y-%m') as month, COUNT(*) as count
        FROM transactions GROUP BY month ORDER BY month DESC LIMIT 6
    """)
    monthly = cur.fetchall()
    cur.execute("SELECT category, COUNT(*) as count FROM books GROUP BY category")
    by_category = cur.fetchall()
    cur.close()
    return jsonify({
        'today_checkouts': today_checkouts,
        'today_returns': today_returns,
        'monthly': monthly,
        'by_category': by_category
    })

# stats api
@app.route('/api/stats', methods=['GET'])
@login_required
def get_stats():
    cur = mysql.connection.cursor()
    cur.execute("SELECT COUNT(*) as total FROM books")
    total = cur.fetchone()['total']
    cur.execute("SELECT COUNT(*) as avail FROM books WHERE status='available'")
    avail = cur.fetchone()['avail']
    cur.execute("SELECT COUNT(*) as borrow FROM books WHERE status='borrowed'")
    borrow = cur.fetchone()['borrow']
    cur.execute("SELECT COUNT(*) as over FROM transactions WHERE status='overdue'")
    over = cur.fetchone()['over']
    cur.close()
    return jsonify({'total': total, 'available': avail, 'borrowed': borrow, 'overdue': over})

# helper
def log_history(cur, action, details, user='System'):
    cur.execute("""
        INSERT INTO history_log (action, details, performed_by, ip_address)
        VALUES (%s, %s, %s, %s)
    """, (action, details, user, request.remote_addr or '127.0.0.1'))

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
