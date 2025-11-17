Expense Tracker Application
A full-stack personal finance application built with Python and Flask. This app provides a secure, modern, and visually intuitive platform for users to track their expenses, manage budgets, and visualize their spending habits.

✨ Features
Secure User Authentication: Full signup, login, and logout functionality using Flask-Login. Passwords are fully secured and hashed using Flask-Bcrypt.

Dynamic Dashboard: A central hub displaying all key financial metrics in real-time:

Monthly Balance: Set a monthly budget and see your remaining funds.

Total Expenses: A quick overview of your total spending for the month.

Category Distribution: An interactive pie chart to see where your money is going.

30-Day Expense Structure: A bar chart that visualizes your spending for each day of the last 30 days.

Monthly Comparison: A bar chart comparing your current month's spending to the previous month.

Transaction Management: Easily add new expenses or income through an intuitive modal. All transactions are listed on a dedicated page with a filterable chart.

Category Management: Add new, custom spending categories to personalize your tracking.

Financial Planning: Dedicated pages to add, view, and delete upcoming bills and personal reminders so you never miss a payment.

Modern UI/UX: A sleek, dark-themed interface with a custom animated aurora background and a fixed sidebar for easy navigation.

💻 Technology Stack
This project is built with a modern, modular stack:

Backend:

Python 3

Flask: A lightweight web framework for handling routes and backend logic.

Flask-Login: Manages user sessions and secure authentication.

Flask-Bcrypt: For hashing user passwords.

ReportLab: For generating PDF expense reports.

Frontend:

HTML5

CSS3 (Custom): Used for all styling, including the dark theme, modal pop-ups, and animated aurora background.

JavaScript (ES6+): Handles all API calls, modal interactions, and dynamic chart rendering.

Chart.js: For creating all interactive and responsive charts.

Database:

SQLite: A file-based database for storing all user, transaction, and category data.

🚀 How to Run This Project Locally
To get this project running on your local machine, follow these steps:

1. Prerequisites
Python 3.6 or newer

pip (Python package installer)

2. Setup and Installation
Clone the repository (or download the files) and navigate into the folder:

Bash

git clone https://your-repository-url/expence-tracker2.git
cd expence-tracker2
Create and activate a virtual environment:

On Windows:

Bash

python -m venv venv
.\venv\Scripts\activate
On macOS/Linux:

Bash

python3 -m venv venv
source venv/bin/activate
Install the required dependencies:

First, create a file named requirements.txt in the main expence-tracker2 folder.

Copy and paste the following lines into it:

Flask
Flask-Login
Flask-Bcrypt
reportlab
Now, install the requirements:

Bash

pip install -r requirements.txt
Initialize the database:

The database.py script is set up to create all the necessary tables. Run it once:

Bash

python database.py
This will create the expenses.db file in your directory.

Run the application:

Bash

python app.py
View the app: Open your web browser and go to http://127.0.0.1:5000

📁 File Structure
Here is a brief overview of the key files in the project:

expence-tracker/
├── app.py                  # Main Flask application: routes, API endpoints, user auth
├── database.py             # Database connection, table creation (users, expenses, etc.)
├── database_functions.py   # Helper functions for database logic (monthly balance, etc.)
├── expenses.db             # The SQLite database file
├── requirements.txt        # List of Python dependencies
├──
├── static/
│   ├── image/              # Contains logo and UI images
│   ├── auth.css            # Custom CSS for login/signup pages
│   ├── script.js           # Main JavaScript file: API calls, Chart.js logic, modals
│   └── style.css           # Main stylesheet for the dashboard and all pages
│
└── templates/
    ├── dashboard.html      # The main dashboard page
    ├── transactions_page.html  # Page to view all transactions
    ├── categories_page.html    # Page to manage categories
    ├── upcoming_page.html      # Page for upcoming bills
    ├── reminders_page.html     # Page for reminders
    ├── login.html          # User login page
    ├── signup.html         # User signup page
    └── ...                 # Other HTML files
