from flask import Flask, jsonify, request, render_template, redirect, url_for, flash, send_file
from flask_login import LoginManager, UserMixin, login_user, logout_user, login_required, current_user
from flask_bcrypt import Bcrypt
from datetime import datetime, timedelta
import random
import string
import database as db
import csv
from io import StringIO, BytesIO
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import inch

# --- SETUP ---
app = Flask(__name__)
app.config['SECRET_KEY'] = 'your_secret_key_goes_here_12345'
bcrypt = Bcrypt(app)
login_manager = LoginManager()
login_manager.init_app(app)
login_manager.login_view = 'login'

# --- USER MODEL ---
class User(UserMixin):
    def __init__(self, id, full_name, email, password_hash):
        self.id = id
        self.full_name = full_name
        self.email = email
        self.password_hash = password_hash

    @staticmethod
    def get(user_id):
        conn = db.get_db_connection()
        row = conn.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
        conn.close()
        if row:
            return User(
                id=row['id'],
                full_name=row['full_name'],
                email=row['email'],
                password_hash=row['password_hash']
            )
        return None


@login_manager.user_loader
def load_user(user_id):
    return User.get(user_id)

# -------------------------
# AUTH PAGES
# -------------------------
@app.route('/login')
def login():
    return render_template('login.html')


@app.route('/signup')
def signup():
    return render_template('signup.html')


@app.route('/logout')
@login_required
def logout():
    logout_user()
    return redirect(url_for('login'))

# -------------------------
# SIGNUP POST
# -------------------------
@app.route('/signup_post', methods=['POST'])
def signup_post():
    full_name = request.form.get('full_name')
    email = request.form.get('email')
    password = request.form.get('password')

    if not (4 <= len(password) <= 8):
        flash('Password must be 4-8 characters long.')
        return redirect(url_for('signup'))

    if not password.isalnum():
        flash('Password must contain only letters and numbers.')
        return redirect(url_for('signup'))

    if db.get_user_by_email(email):
        flash('Email already exists. Please log in.')
        return redirect(url_for('signup'))

    password_hash = bcrypt.generate_password_hash(password).decode('utf-8')
    if db.add_user_to_db(full_name, email, password_hash):
        flash('Account created successfully!')
        return redirect(url_for('login'))

    flash('An error occurred. Try again.')
    return redirect(url_for('signup'))

# -------------------------
# LOGIN POST
# -------------------------
@app.route('/login_post', methods=['POST'])
def login_post():
    email = request.form.get('email')
    password = request.form.get('password')

    user_row = db.get_user_by_email(email)

    if user_row and bcrypt.check_password_hash(user_row['password_hash'], password):
        user = User(
            id=user_row['id'],
            full_name=user_row['full_name'],
            email=user_row['email'],
            password_hash=user_row['password_hash']
        )
        login_user(user)
        
        # Add default categories if user doesn't have any
        categories = db.get_categories(user_row['id'])
        if not categories:
            db.add_default_categories(user_row['id'])
        
        # Sync existing expense categories
        db.sync_expense_categories(user_row['id'])
        
        return redirect(url_for('index'))
    else:
        flash('Wrong email or password.')
        return redirect(url_for('login'))

# -------------------------
# FORGOT PASSWORD
# -------------------------
@app.route('/forgot-password')
def forgot_password():
    return render_template('forgot_password.html')


@app.route('/forgot-password', methods=['POST'])
def forgot_password_post():
    email = request.form.get('email')
    user = db.get_user_by_email(email)

    if not user:
        flash('No account with that email.')
        return redirect(url_for('forgot_password'))

    token = ''.join(random.choices(string.ascii_letters + string.digits, k=32))
    expiry = datetime.now() + timedelta(hours=1)

    db.store_reset_token(email, token, expiry)
    reset_url = url_for('reset_password', token=token, _external=True)

    flash(f"Reset link (dev only): {reset_url}")
    return redirect(url_for('login'))


@app.route('/reset-password/<token>')
def reset_password(token):
    email = db.verify_reset_token(token)
    if not email:
        flash('Invalid or expired link.')
        return redirect(url_for('login'))
    return render_template('reset_password.html', token=token)


@app.route('/reset-password/<token>', methods=['POST'])
def reset_password_post(token):
    email = db.verify_reset_token(token)
    if not email:
        flash('Invalid or expired link.')
        return redirect(url_for('login'))

    password = request.form.get('password')
    confirm = request.form.get('confirm_password')

    if not password or not confirm:
        flash("All fields required.")
        return redirect(url_for('reset_password', token=token))

    if password != confirm:
        flash("Passwords don't match.")
        return redirect(url_for('reset_password', token=token))

    if not (4 <= len(password) <= 8) or not password.isalnum():
        flash("Password must be 4–8 characters and alphanumeric.")
        return redirect(url_for('reset_password', token=token))

    password_hash = bcrypt.generate_password_hash(password).decode('utf-8')

    conn = db.get_db_connection()
    conn.execute(
        "UPDATE users SET password_hash=?, reset_token=NULL, reset_token_expiry=NULL WHERE email=?",
        (password_hash, email)
    )
    conn.commit()
    conn.close()

    flash("Password reset successfully!")
    return redirect(url_for('login'))

# -------------------------
# HOME
# -------------------------
@app.route('/dashboard')
@login_required
def dashboard():
    return render_template('dashboard.html', full_name=current_user.full_name)

@app.route('/transactions')
@login_required
def transactions():
    return render_template('transactions_page.html', full_name=current_user.full_name)

@app.route('/categories')
@login_required
def categories():
    return render_template('categories_page.html', full_name=current_user.full_name)

@app.route('/upcoming')
@login_required
def upcoming():
    return render_template('upcoming_page.html', full_name=current_user.full_name)

@app.route('/reminders')
@login_required
def reminders():
    return render_template('reminders_page.html', full_name=current_user.full_name)

@app.route('/')
@login_required
def index():
    return redirect(url_for('dashboard'))

# -------------------------
# EXPENSES API
# -------------------------
@app.route('/api/get_expenses')
@login_required
def get_expenses():
    period = request.args.get('period')
    start = request.args.get('start')
    end = request.args.get('end')

    today = datetime.now().date()

    if start and end:
        rows = db.get_expenses_from_db(current_user.id, start)
        rows = [e for e in rows if e['date'] <= end]
        return jsonify(rows)

    if period == "today":
        start_date = today
    elif period == "week":
        start_date = today - timedelta(days=6)
    else:
        start_date = None

    rows = db.get_expenses_from_db(current_user.id, start_date)
    return jsonify(rows)

@app.route('/api/add_expense', methods=['POST'])
@login_required
def add_expense():
    try:
        data = request.json
        name = data['name']
        category = data['category']
        amount = float(data['amount'])
        vibe = data.get('vibe', '😐')
        date_str = data.get('date')

        # Don't force negative amount - let frontend handle income/expense
        db.add_expense_to_db(name, category, amount, vibe, current_user.id, date_str)

        return jsonify({"status": "success"}), 201
    except Exception as e:
        print("Error:", e)
        return jsonify({"status": "error"}), 400

# -------------------------
# MONTHLY BALANCE API
# -------------------------
@app.route('/api/monthly_balance', methods=['GET', 'POST'])
@login_required
def monthly_balance():
    from datetime import datetime
    
    if request.method == 'POST':
        # Set monthly balance
        data = request.json
        balance = float(data['balance'])
        month_str = data.get('month', datetime.now().strftime('%Y-%m'))
        
        # Import the functions from database_functions
        import database_functions as dbf
        dbf.set_monthly_balance(current_user.id, month_str, balance)
        
        return jsonify({"status": "success"})
    
    else:
        # Get monthly balance and remaining
        month_str = request.args.get('month', datetime.now().strftime('%Y-%m'))
        
        import database_functions as dbf
        balance = dbf.get_monthly_balance(current_user.id, month_str)
        expenses = dbf.get_current_month_expenses(current_user.id)
        remaining = balance - expenses
        
        return jsonify({
            "balance": balance,
            "expenses": expenses,
            "remaining": remaining
        })

@app.route('/api/monthly_comparison')
@login_required
def monthly_comparison():
    """Get last month vs current month expenses"""
    import database as db
    
    current_month = db.get_current_month_expenses(current_user.id)
    last_month = db.get_last_month_expenses(current_user.id)
    
    return jsonify({
        "current_month": current_month,
        "last_month": last_month,
        "difference": current_month - last_month,
        "percentage_change": ((current_month - last_month) / last_month * 100) if last_month > 0 else 0
    })

@app.route('/api/30_day_expenses')
@login_required
def thirty_day_expenses():
    """Get expenses for last 30 days"""
    import database as db
    expenses = db.get_30_day_expenses(current_user.id)
    return jsonify(expenses)

@app.route('/api/category_percentages')
@login_required
def category_percentages():
    """Get category percentages based on current month expenses"""
    from datetime import datetime
    import database as db
    
    current_month = datetime.now().strftime('%Y-%m')
    expenses_by_category = db.get_monthly_expenses_by_category(current_user.id, current_month)
    total_expenses = sum(expenses_by_category.values())
    
    percentages = {}
    for category, amount in expenses_by_category.items():
        percentages[category] = round((amount / total_expenses * 100), 1) if total_expenses > 0 else 0
    
    return jsonify(percentages)

# -------------------------
# CATEGORY API (FIXED)
# -------------------------
@app.route('/api/categories', methods=['GET'])
@login_required
def list_categories():
    return jsonify(db.get_categories(current_user.id))


@app.route('/api/categories', methods=['POST'])
@login_required
def add_category():
    data = request.json or {}
    name = (data.get('name') or "").strip()

    if not name:
        return jsonify({"status": "error", "message": "Category name required"}), 400

    success = db.add_category(current_user.id, name)

    if success:
        return jsonify({"status": "success", "message": "Category added"}), 201
    else:
        return jsonify({"status": "error", "message": "Category already exists"}), 400


# -------------------------
# SUMMARY API
# -------------------------
@app.route('/api/summary')
@login_required
def summary():
    now = datetime.now()
    result = db.get_summary_for_month(current_user.id, now.year, now.month)

    user_conn = db.get_db_connection()
    row = user_conn.execute("SELECT budget FROM users WHERE id = ?", (current_user.id,)).fetchone()
    user_conn.close()

    budget = row['budget'] if row else 0
    spent = sum(result["by_category"].values()) if result.get("by_category") else 0

    return jsonify({
        "by_category": result["by_category"],
        "by_day": result["by_day"],
        "budget": budget,
        "spent": spent,
        "remaining": budget - spent,
        "progress": min((spent / budget * 100) if budget > 0 else 0, 100)
    })

# -------------------------
# SET BUDGET
# -------------------------
@app.route('/api/budget', methods=['POST'])
@login_required
def set_budget():
    try:
        budget = float(request.json['budget'])
        if budget < 0:
            return jsonify({"status": "error"}), 400

        conn = db.get_db_connection()
        conn.execute("UPDATE users SET budget = ? WHERE id = ?", (budget, current_user.id))
        conn.commit()
        conn.close()

        return jsonify({"status": "success", "budget": budget})
    except:
        return jsonify({"status": "error"}), 400


# -------------------------
# UPCOMING + TRANSACTIONS
# -------------------------
@app.route('/api/upcoming', methods=['POST'])
@login_required
def add_upcoming():
    data = request.get_json()
    db.add_upcoming(
        current_user.id, 
        data['text'], 
        data['due_date'], 
        data.get('category', ''), 
        data.get('amount', 0)
    )
    return jsonify({"status": "success"})

@app.route('/api/upcoming/<int:item_id>', methods=['DELETE'])
@login_required
def delete_upcoming(item_id):
    conn = db.get_db_connection()
    conn.execute('DELETE FROM upcoming WHERE id=? AND user_id=?', (item_id, current_user.id))
    conn.commit()
    conn.close()
    return jsonify({"status": "success"})

@app.route('/api/upcoming')
@login_required
def get_upcoming():
    upcoming = db.get_upcoming(current_user.id)
    print(f"Found {len(upcoming)} upcoming items for user {current_user.id}: {upcoming}")
    return jsonify(upcoming)


@app.route('/api/transactions')
@login_required
def get_transactions():
    conn = db.get_db_connection()
    rows = conn.execute(
        'SELECT * FROM expenses WHERE user_id=? ORDER BY date DESC, id DESC LIMIT 10',
        (current_user.id,)
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])


# -------------------------
# EXPORT PDF
# -------------------------
@app.route('/api/export')
@login_required
def export_pdf():
    period = request.args.get('period')
    start = request.args.get('start')
    end = request.args.get('end')

    today = datetime.now().date()

    if start and end:
        rows = db.get_expenses_from_db(current_user.id, start)
        rows = [e for e in rows if e['date'] <= end]
    else:
        if period == 'today':
            start_date = today
        elif period == 'week':
            start_date = today - timedelta(days=6)
        else:
            start_date = None
        rows = db.get_expenses_from_db(current_user.id, start_date)

    buf = BytesIO()
    pdf = canvas.Canvas(buf, pagesize=letter)

    width, height = letter
    margin = 0.75 * inch
    y = height - margin

    pdf.setFont("Helvetica-Bold", 16)
    pdf.drawString(margin, y, "Expenses Export")
    y -= 0.3 * inch

    pdf.setFont("Helvetica-Bold", 10)
    headers = ["ID", "Name", "Category", "Amount", "Date", "Vibe"]
    col_x = [margin, margin + 1*inch, margin + 2.5*inch,
             margin + 4*inch, margin + 5*inch, margin + 6*inch]

    for hx, htxt in zip(col_x, headers):
        pdf.drawString(hx, y, htxt)
    y -= 0.25 * inch

    pdf.setFont("Helvetica", 10)
    for r in rows:
        if y < margin:
            pdf.showPage()
            y = height - margin
            pdf.setFont("Helvetica", 10)

        values = [
            str(r['id']),
            r['name'][:20],
            r['category'][:15],
            f"₹{r['amount']:.2f}",
            r['date'],
            r['vibe']
        ]

        for vx, val in zip(col_x, values):
            pdf.drawString(vx, y, val)
        y -= 0.22 * inch

    pdf.save()
    pdf_bytes = buf.getvalue()
    buf.close()

    return pdf_bytes, 200, {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="expenses.pdf"'
    }


# -------------------------
# MISSING API ENDPOINTS
# -------------------------
@app.route('/api/expenses_by_category')
@login_required
def expenses_by_category():
    category = request.args.get('category')
    if not category:
        return jsonify({"status": "error", "message": "Category required"}), 400
    
    conn = db.get_db_connection()
    rows = conn.execute(
        'SELECT * FROM expenses WHERE user_id=? AND category=? ORDER BY date DESC', 
        (current_user.id, category)
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/reminders', methods=['POST'])
@login_required
def add_reminder():
    data = request.get_json()
    db.add_reminder(
        current_user.id, 
        data['text'], 
        data['due_date'], 
        data.get('category', '')
    )
    return jsonify({"status": "success"})

@app.route('/api/reminders/<int:reminder_id>', methods=['DELETE'])
@login_required
def delete_reminder(reminder_id):
    conn = db.get_db_connection()
    conn.execute('DELETE FROM reminders WHERE id=? AND user_id=?', (reminder_id, current_user.id))
    conn.commit()
    conn.close()
    return jsonify({"status": "success"})

@app.route('/api/reminders')
@login_required
def get_reminders_api():
    reminders = db.get_reminders(current_user.id)
    return jsonify(reminders)

@app.route('/api/delete_expense/<int:expense_id>', methods=['DELETE'])
@login_required
def delete_expense(expense_id):
    print(f"Attempting to delete expense {expense_id} for user {current_user.id}")
    success = db.delete_expense_from_db(current_user.id, expense_id)
    print(f"Delete result: {success}")
    if success:
        return jsonify({"status": "success"})
    else:
        return jsonify({"status": "error", "message": "Expense not found"}), 404

# -------------------------
# INITIALIZE DB
# -------------------------
db.create_users_table()
db.create_expenses_table()
db.create_budgets_table()
db.create_categories_table()
db.create_reminders_table()
db.create_upcoming_table()

# -------------------------
# RUN APP
# -------------------------
if __name__ == '__main__':
    app.run(debug=True)
