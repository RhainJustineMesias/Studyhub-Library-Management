
function showSection(id, el) {
    document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
    document.getElementById(id).classList.add('active');
    document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
    if (el) el.classList.add('active');
    // lazy-load section data
    if (id === 'books')    loadBooks();
    if (id === 'borrow')   loadTransactions();
    if (id === 'students') loadStudents();
    if (id === 'history')  loadHistory();
    if (id === 'reports')  loadReports();
}

// ── Modal ────────────────────────────────────────────────────────
function openModal(id) { document.getElementById(id).classList.add('active'); }
function closeModal(id) { document.getElementById(id).classList.remove('active'); }
window.addEventListener('click', e => {
    if (e.target.classList.contains('modal')) e.target.classList.remove('active');
});

// ── Toast ────────────────────────────────────────────────────────
function showToast(message, type = 'success') {
    const icons = { success: 'check-circle', error: 'times-circle', warning: 'exclamation-circle' };
    const colors = { success: 'var(--success)', error: 'var(--danger)', warning: 'var(--warning)' };
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas fa-${icons[type]}" style="color:${colors[type]};font-size:1.3rem;"></i><span>${message}</span>`;
    container.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(110%)';
        setTimeout(() => toast.remove(), 350); }, 3000);
}

// ── Stats Refresh ────────────────────────────────────────────────
async function refreshStats() {
    const res = await fetch('/api/stats');
    const d   = await res.json();
    document.getElementById('totalBooks').textContent    = d.total;
    document.getElementById('availableBooks').textContent = d.available;
    document.getElementById('borrowedBooks').textContent  = d.borrowed;
    document.getElementById('overdueBooks').textContent   = d.overdue;
}

function refreshData() {
    const btn = event.target.closest('button');
    btn.innerHTML = '<span class="loader"></span> Refreshing...';
    btn.disabled = true;
    Promise.all([refreshStats(), loadBooks(), loadTransactions(), loadStudents()])
        .then(() => {
            btn.innerHTML = '<i class="fas fa-sync-alt"></i> Refresh';
            btn.disabled = false;
            showToast('Data refreshed!', 'success');
        });
}

// ── Books ────────────────────────────────────────────────────────
let currentBookFilter = 'all';

async function loadBooks(filter = currentBookFilter, search = '') {
    currentBookFilter = filter;
    const res = await fetch(`/api/books?filter=${filter}&search=${encodeURIComponent(search)}`);
    const books = await res.json();
    const grid  = document.getElementById('bookGrid');

    const coverMap = { Fiction:'📚', Literature:'📗', Mathematics:'📐', Science:'🔭',
                       History:'🏛️', 'Non-Fiction':'💻' };

    grid.innerHTML = books.length === 0
        ? `<div class="empty-state" style="grid-column:1/-1;">
               <i class="fas fa-book-open"></i><p>No books found</p></div>`
        : books.map(b => `
        <div class="book-card">
            <div class="book-cover">
                ${b.cover_emoji || coverMap[b.category] || '📚'}
                <span class="book-status status-${b.status}">${b.status}</span>
            </div>
            <div class="book-info">
                <div class="book-title">${b.title}</div>
                <div class="book-author">${b.author}</div>
                <div class="book-meta">
                    <span>${b.category}</span>
                    <span style="font-size:.75rem;">${b.isbn}</span>
                </div>
                <div style="display:flex;gap:.5rem;margin-top:.75rem;">
                    <button class="btn-icon btn-edit" onclick="editBook(${b.id},'${esc(b.title)}','${esc(b.author)}','${esc(b.isbn)}','${esc(b.category)}',${b.quantity})" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteBook(${b.id},'${esc(b.title)}')" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        </div>`).join('');
}

function filterBooks(filter, el) {
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');
    loadBooks(filter);
}

function editBook(id, title, author, isbn, category, qty) {
    document.getElementById('editBookId').value    = id;
    document.getElementById('bookTitle').value     = title;
    document.getElementById('bookAuthor').value    = author;
    document.getElementById('bookIsbn').value      = isbn;
    document.getElementById('bookCategory').value  = category;
    document.getElementById('bookQty').value       = qty;
    document.getElementById('bookModalTitle').textContent = 'Edit Book';
    openModal('addBookModal');
}

async function saveBook() {
    const id    = document.getElementById('editBookId').value;
    const data  = {
        title:    document.getElementById('bookTitle').value.trim(),
        author:   document.getElementById('bookAuthor').value.trim(),
        isbn:     document.getElementById('bookIsbn').value.trim(),
        category: document.getElementById('bookCategory').value,
        quantity: parseInt(document.getElementById('bookQty').value) || 1
    };
    if (!data.title || !data.author || !data.isbn) return showToast('Please fill in all required fields.', 'warning');

    const url    = id ? `/api/books/${id}` : '/api/books';
    const method = id ? 'PUT' : 'POST';
    const res    = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body:JSON.stringify(data) });
    const result = await res.json();
    if (result.success) {
        showToast(id ? 'Book updated!' : 'Book added!', 'success');
        closeModal('addBookModal');
        document.getElementById('editBookId').value = '';
        document.getElementById('bookModalTitle').textContent = 'Add New Book';
        loadBooks(); refreshStats();
    } else { showToast(result.message || 'Error saving book.', 'error'); }
}

async function deleteBook(id, title) {
    if (!confirm(`Delete "${title}"?`)) return;
    const res = await fetch(`/api/books/${id}`, { method:'DELETE' });
    const r   = await res.json();
    if (r.success) { showToast('Book deleted.', 'success'); loadBooks(); refreshStats(); }
    else showToast('Error deleting book.', 'error');
}

// ── Transactions ─────────────────────────────────────────────────
let currentTxnFilter = 'all';

async function loadTransactions(filter = currentTxnFilter) {
    currentTxnFilter = filter;
    const res  = await fetch(`/api/transactions?filter=${filter}`);
    const txns = await res.json();
    const tbody = document.getElementById('transactionsTable');
    tbody.innerHTML = txns.length === 0
        ? '<tr><td colspan="7" style="text-align:center;padding:2rem;color:#aaa;">No transactions found</td></tr>'
        : txns.map(t => `
        <tr>
            <td><strong>#${t.txn_id}</strong></td>
            <td>${t.student_name}</td>
            <td>${t.book_title}</td>
            <td>${t.borrow_date}</td>
            <td>${t.due_date}</td>
            <td><span class="badge badge-${t.status === 'active' ? 'success' : t.status === 'overdue' ? 'danger' : 'warning'}">${t.status}</span></td>
            <td>
                ${t.status !== 'returned'
                    ? `<button class="btn-icon btn-edit" onclick="returnBook(${t.id})" title="Return Book">
                           <i class="fas fa-undo"></i></button>`
                    : '<span class="badge badge-success">Returned</span>'}
            </td>
        </tr>`).join('');
}

function filterTransactions(filter, el) {
    document.querySelectorAll('#borrow .filter-tab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');
    loadTransactions(filter);
}

async function confirmBorrow() {
    const data = {
        student_id: document.getElementById('borrowStudentId').value.trim(),
        book_isbn:  document.getElementById('borrowBookIsbn').value.trim(),
        duration:   document.getElementById('borrowDuration').value
    };
    if (!data.student_id || !data.book_isbn) return showToast('Please fill in Student ID and Book ISBN.', 'warning');
    const res    = await fetch('/api/transactions', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data) });
    const result = await res.json();
    if (result.success) {
        showToast(`Borrowed! Transaction: ${result.txn_id}`, 'success');
        closeModal('borrowModal');
        document.getElementById('borrowStudentId').value = '';
        document.getElementById('borrowBookIsbn').value  = '';
        loadTransactions(); loadBooks(); refreshStats();
    } else { showToast(result.message || 'Borrow failed.', 'error'); }
}

async function returnBook(txnId) {
    if (!confirm('Mark this book as returned?')) return;
    const res = await fetch(`/api/transactions/${txnId}/return`, { method:'POST' });
    const r   = await res.json();
    if (r.success) { showToast('Book returned successfully!', 'success'); loadTransactions(); loadBooks(); refreshStats(); }
    else showToast(r.message || 'Error returning book.', 'error');
}

// ── Students ─────────────────────────────────────────────────────
async function loadStudents(search = '') {
    const res  = await fetch(`/api/students?search=${encodeURIComponent(search)}`);
    const list = await res.json();
    const tbody = document.getElementById('studentsTable');
    tbody.innerHTML = list.length === 0
        ? '<tr><td colspan="7" style="text-align:center;padding:2rem;color:#aaa;">No students found</td></tr>'
        : list.map(s => `
        <tr>
            <td>${s.student_id}</td>
            <td><strong>${s.name}</strong></td>
            <td>${s.grade || '—'}</td>
            <td>${s.email || '—'}</td>
            <td>${s.books_borrowed} books</td>
            <td><span class="badge badge-${s.status === 'active' ? 'success' : 'warning'}">${s.status}</span></td>
            <td>
                <div class="action-btns">
                    <button class="btn-icon btn-edit" onclick="openEditStudent(${s.id},'${esc(s.name)}','${esc(s.grade)}','${esc(s.email)}')" title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="btn-icon btn-delete" onclick="deleteStudent(${s.id},'${esc(s.name)}')" title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>`).join('');
}

function searchStudents() {
    loadStudents(document.getElementById('studentSearch').value);
}

async function saveStudent() {
    const data = {
        name:       document.getElementById('studentName').value.trim(),
        student_id: document.getElementById('studentIdInput').value.trim(),
        grade:      document.getElementById('studentGrade').value.trim(),
        email:      document.getElementById('studentEmail').value.trim()
    };
    if (!data.name || !data.student_id) return showToast('Name and Student ID are required.', 'warning');
    const res = await fetch('/api/students', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data) });
    const r   = await res.json();
    if (r.success) {
        showToast('Student added!', 'success');
        closeModal('addStudentModal');
        ['studentName','studentIdInput','studentGrade','studentEmail'].forEach(id => document.getElementById(id).value = '');
        loadStudents();
    } else { showToast(r.message || 'Error adding student.', 'error'); }
}

function openEditStudent(id, name, grade, email) {
    document.getElementById('editStuDbId').value  = id;
    document.getElementById('editStuName').value  = name;
    document.getElementById('editStuGrade').value = grade;
    document.getElementById('editStuEmail').value = email;
    openModal('editStudentModal');
}

async function updateStudent() {
    const id   = document.getElementById('editStuDbId').value;
    const data = {
        name:  document.getElementById('editStuName').value.trim(),
        grade: document.getElementById('editStuGrade').value.trim(),
        email: document.getElementById('editStuEmail').value.trim()
    };
    const res = await fetch(`/api/students/${id}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data) });
    const r   = await res.json();
    if (r.success) { showToast('Student updated!', 'success'); closeModal('editStudentModal'); loadStudents(); }
    else showToast('Error updating student.', 'error');
}

async function deleteStudent(id, name) {
    if (!confirm(`Delete student "${name}"?`)) return;
    const res = await fetch(`/api/students/${id}`, { method:'DELETE' });
    const r   = await res.json();
    if (r.success) { showToast('Student deleted.', 'success'); loadStudents(); }
    else showToast('Error deleting student.', 'error');
}

// ── History ──────────────────────────────────────────────────────
async function loadHistory() {
    const res   = await fetch('/api/history');
    const items = await res.json();
    const tbody = document.getElementById('historyTable');
    tbody.innerHTML = items.map(h => `
        <tr>
            <td>${h.created_at}</td>
            <td>${h.performed_by}</td>
            <td><strong>${h.action}</strong></td>
            <td>${h.details}</td>
            <td><code>${h.ip_address}</code></td>
        </tr>`).join('');
}

function exportHistory() {
    fetch('/api/history').then(r => r.json()).then(items => {
        const csv = 'Date,Performed By,Action,Details,IP\n' +
            items.map(h => `"${h.created_at}","${h.performed_by}","${h.action}","${h.details}","${h.ip_address}"`).join('\n');
        const blob = new Blob([csv], { type:'text/csv' });
        const a    = document.createElement('a');
        a.href     = URL.createObjectURL(blob);
        a.download = 'studyhub_history.csv';
        a.click();
        showToast('Exported to CSV!', 'success');
    });
}

// ── Reports ──────────────────────────────────────────────────────
async function loadReports() {
    const res  = await fetch('/api/reports');
    const data = await res.json();
    document.getElementById('todayCheckouts').textContent = data.today_checkouts;
    document.getElementById('todayReturns').textContent   = data.today_returns;

    // Category chart
    const catDiv = document.getElementById('categoryChart');
    const maxCat = Math.max(...data.by_category.map(c => c.count), 1);
    catDiv.innerHTML = data.by_category.map(c => `
        <div style="display:flex;align-items:center;gap:1rem;">
            <span style="width:120px;font-size:.9rem;color:#555;">${c.category}</span>
            <div style="flex:1;background:#f1f5f9;border-radius:8px;height:22px;overflow:hidden;">
                <div style="width:${(c.count/maxCat*100).toFixed(1)}%;height:100%;
                    background:linear-gradient(90deg,#667eea,#764ba2);border-radius:8px;
                    transition:width .6s ease;"></div>
            </div>
            <span style="width:30px;text-align:right;font-weight:600;">${c.count}</span>
        </div>`).join('');

    // Monthly bar chart
    const monthDiv = document.getElementById('monthlyChart');
    const maxM = Math.max(...data.monthly.map(m => m.count), 1);
    monthDiv.innerHTML = data.monthly.reverse().map(m => `
        <div style="display:flex;flex-direction:column;align-items:center;flex:1;gap:.4rem;">
            <span style="font-size:.8rem;font-weight:600;">${m.count}</span>
            <div style="width:100%;background:linear-gradient(180deg,#667eea,#764ba2);
                border-radius:6px 6px 0 0;
                height:${(m.count/maxM*140).toFixed(0)}px;
                transition:height .6s ease;"></div>
            <span style="font-size:.75rem;color:#888;">${m.month}</span>
        </div>`).join('');
}

// ── Global Search ────────────────────────────────────────────────
document.getElementById('globalSearch').addEventListener('input', e => {
    const term = e.target.value.trim();
    if (term.length >= 2) loadBooks(currentBookFilter, term);
    else if (term.length === 0) loadBooks(currentBookFilter, '');
});

// ── Utility ──────────────────────────────────────────────────────
function esc(str) {
    return (str || '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// ── Init ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    loadBooks();
    refreshStats();
});
