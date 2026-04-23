# 📚 StudyHub — Library Management System
**Global Reciprocal Colleges | Final Project**

---

## ✅ REQUIREMENTS

| Tool | Version |
|------|---------|
| Python | 3.10+ |
| MySQL / XAMPP | 5.7+ |
| pip | latest |

---

## 🚀 STEP-BY-STEP SETUP

### STEP 1 — Start MySQL
- Open **XAMPP Control Panel**
- Click **Start** next to **Apache** and **MySQL**

---

### STEP 2 — Import the Database
1. Open your browser → go to `http://localhost/phpmyadmin`
2. Click **"New"** → Type database name: `studyhub_db` → Click **Create**
3. Click on `studyhub_db` (left panel)
4. Click **"Import"** tab
5. Click **"Choose File"** → Select `database.sql` from this folder
6. Click **"Go"** at the bottom

✅ This creates all tables and sample data automatically.

---

### STEP 3 — Install Python dependencies
Open a **Terminal / Command Prompt** in this folder and run:

```
pip install -r requirements.txt
```

---

### STEP 4 — Configure Database Password (if needed)
Open `app.py` with any text editor.
Find this section:

```python
app.config['MYSQL_PASSWORD'] = ''  # ← change this if your MySQL has a password
```

If your XAMPP MySQL has no password, leave it as `''`.

---

### STEP 5 — Run the Application
In the terminal (inside the project folder):

```
python app.py
```

You will see:
```
* Running on http://0.0.0.0:5000
```

---

### STEP 6 — Open in Browser
Go to: **http://localhost:5000**

**Default Login:**
| Username | Password |
|----------|----------|
| admin    | admin123 |

---

## 📁 PROJECT STRUCTURE

```
studyhub/
├── app.py              ← Flask backend (all API routes)
├── database.sql        ← MySQL schema + sample data
├── requirements.txt    ← Python dependencies
├── README.txt          ← This file
├── templates/
│   ├── login.html      ← Login page
│   └── dashboard.html  ← Main app (all sections)
└── static/
    ├── css/
    │   └── style.css   ← All styles
    └── js/
        └── app.js      ← Frontend logic + API calls
```

---

## 🗃️ DATABASE TABLES

| Table | Description |
|-------|-------------|
| `librarians` | System users (login accounts) |
| `books` | Book catalog |
| `students` | Student records |
| `transactions` | Borrow & return records |
| `history_log` | Audit trail of all actions |

---

## ✨ FEATURES

- ✅ Login / Logout with session
- ✅ Dashboard with live stats
- ✅ Books Catalog — Add, Edit, Delete, Filter
- ✅ Borrow & Return transactions
- ✅ Student management — Add, Edit, Delete
- ✅ Activity History with CSV Export
- ✅ Reports with category & monthly charts
- ✅ Global search
- ✅ Toast notifications
- ✅ Fully connected to MySQL database

---

*Developed for Final Project Presentation*
