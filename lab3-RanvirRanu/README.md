# Lab 4 Sample Implementation (React + Node + JWT, bcryptjs only)

This project is a working implementation of the Lab 4 sign-up sheet application using:

- **Backend**: Node.js, Express, JWT, `bcryptjs`, file-based JSON storage in `server/data`
- **Frontend**: React + Vite client in `client/`
- **Auth**: Local users with bcrypt-hashed passwords, JWT for authorization, roles: `admin`, `ta`, `student`

## Admin credentials

The seed `users.json` contains an admin account:

- **username**: `admin`
- **password**: `Admin123!`  (capital A, exclamation mark)

The password hash was generated with bcrypt and is verified using `bcryptjs` in all routes.

---

## Project structure

- `server/`
  - `index.js` – Express app + route mounting + static deploy + uploads dir creation
  - `auth.js` – JWT helpers, `verifyToken`, `requireRole`, `verifyCredentials`
  - `helpers.js` – JSON read/write utilities (stores data in `server/data`)
  - `routes/open.js` – public endpoints:
    - `POST /api/open/login`
    - `GET /api/open/search`
    - `GET /api/open/courses/:id/sheets`
  - `routes/secure.js` – authenticated endpoints for students (and TA/admin in student mode):
    - `POST /api/secure/change-password`
    - `GET /api/secure/student/my-signups`
    - `GET /api/secure/student/available`
    - `POST /api/secure/student/signup`
    - `POST /api/secure/student/leave`
  - `routes/admin.js` – TA & admin endpoints:
    - Admin-only:
      - `POST /api/admin/promote-ta`
      - `POST /api/admin/reset-password`
    - TA/admin:
      - Full course CRUD (with constraints)
      - Add members individually or from CSV
      - Sign-up sheet and slot management
      - Grading mode, grade entry & audit
  - `data/users.json` – seed users
  - `data/courses.json`, `data/sheets.json` – app data
- `client/`
  - `src/App.jsx` – Root, handles authentication state & role-based views
  - `src/api.js` – Wrapper around the REST API
  - `src/components/*` – UI components grouped by role

---

## Running locally

### 1. Backend

```bash
cd server
npm install
npm start
```

Server runs on **http://localhost:3000**.

### 2. Frontend (dev mode)

```bash
cd client
npm install
npm run dev
```

Vite dev server runs on **http://localhost:5173** and proxies `/api` to the backend.

Open `http://localhost:5173` in your browser.

---

## Building & serving React through Express (for AWS deploy)

When you are ready to deploy:

1. Build the React app:

   ```bash
   cd client
   npm install   # if not already done
   npm run build
   ```

   This creates a `dist/` folder.

2. Copy the build into `server/public`:

   ```bash
   cd ..
   mkdir -p server/public
   cp -r client/dist/* server/public/
   ```

3. Start the server:

   ```bash
   cd server
   npm install   # if not already done
   npm start
   ```

4. Now the React app is served by Express at:

   ```text
   http://localhost:3000/
   ```

---

## Deploying to an AWS EC2 instance

1. **Launch EC2** (Ubuntu 22.04, t2.micro is fine) and open inbound rules:
   - TCP 22 from your IP (SSH)
   - TCP 3000 from 0.0.0.0/0 (for Express + React build)

2. **Upload the ZIP** to the server:

   ```bash
   scp -i your-key.pem lab4_clean.zip ubuntu@EC2_PUBLIC_IP:/home/ubuntu
   ```

3. **Unzip & install**:

   ```bash
   ssh -i your-key.pem ubuntu@EC2_PUBLIC_IP
   cd /home/ubuntu
   sudo apt update
   sudo apt install unzip -y
   unzip lab4_clean.zip
   cd lab4_clean/server
   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
   sudo apt-get install -y nodejs
   npm install
   ```

4. **Build the client & copy into public**:

   ```bash
   cd ../client
   npm install
   npm run build
   cd ..
   mkdir -p server/public
   cp -r client/dist/* server/public/
   ```

5. **Run the server**:

   ```bash
   cd server
   npm start
   ```

6. Visit:

   ```text
   http://EC2_PUBLIC_IP:3000/
   ```

---

## How to demo the lab

Below is a suggested flow that lines up with the rubric sections.

### 1. Unauthenticated user flow

1. Go to the root URL (e.g. `http://localhost:3000` or your EC2 URL).
2. Point out:
   - Application name
   - Short “about” description
   - Login panel
   - Search box for course code/name/section.
3. Use the search field to:
   - Show how unauthenticated users can search sign-up sheets.
   - Expand a course result and show:
     - All sheets for that course
     - Each slot’s date/time, capacity and current sign-ups.

This covers:
- Start page requirements
- Public search & expand behaviour

### 2. Admin login & account management

1. Log in as:
   - `admin` / `Admin123!`
2. Show:
   - JWT-based login (you can mention token stored in localStorage and sent in `Authorization: Bearer ...`).
   - Role shown in top bar as `admin`.
3. Demonstrate password change flow:
   - Explain that regular users can be forced to change on first login (via `mustChangePassword` flag).
   - For admin we left `mustChangePassword = false` so demo is smooth.

Then show administrator powers:

- Promote a user to TA (once you’ve created them as a student via TA member tools).
- Reset password of any user (via API / admin endpoints if you choose to expose UI).

### 3. TA functionality

While logged in as `admin`, you can effectively demo TA features because admin inherits TA powers.

**(a) Courses**

1. Go to **Courses** tab in TA console.
2. Create a new course (e.g., `2025W`, `Web Technologies`, section `001`).
3. Show:
   - Duplicate term+section is rejected.
   - Deletion is prevented if tied to existing sheets.

**(b) Members**

1. Switch to **Members** tab.
2. Select the course you just created.
3. Add one or two students with:
   - First/last name
   - Username
   - Initial password
4. Show:
   - They are added to `users.json` and `course.members`.
   - `mustChangePassword` is set to `true` for new users.
5. (Optional) Demonstrate CSV upload:
   - Prepare a CSV like:

     ```text
     Doe, John, jdoe1, Pass123!
     Smith, Jane, jsmith2, Pass456!
     ```

   - Upload it and show that only new users are created and attached.

**(c) Sheets & slots**

1. Go to **Sheets & Slots** tab.
2. Select the course.
3. Create a sign-up sheet (e.g. assignment “Lab 4 Demo”).
4. Add a few slots:
   - Use `datetime-local` inputs for start/end time.
   - Show that overlapping slots are rejected.
5. Show that deleting a sheet fails once there are sign-ups.

### 4. Student functionality

1. Log out.
2. Log in as one of the students you created.
   - On first login, show the **mandatory change password modal**:
     - Attempt to use the app without changing (it’s blocked).
     - Change password and log in again.
3. Once logged in:
   - Go to **Available slots** tab.
   - Show that:
     - Only slots at least 1 hour in the future are available.
     - Slots in courses they’re enrolled in appear.
   - Sign up for a slot:
     - If slot is full, sign-up fails.
   - Go to **My slots** tab:
     - Show list of slots they’re signed up for.
   - Try leaving a slot:
     - If within 2 hours, leaving fails.
     - Otherwise, leaving works and member count decreases.

### 5. Grading mode (TA)

1. Log back in as `admin` (or a TA).
2. Go to **Grading** tab.
3. Explain:
   - It finds the current or next slot based on server time.
   - Shows slot number, timing, and list of signed-up students.
4. Click **Grade / edit** for a student:
   - Modal shows current mark/bonus/penalty and previous comments.
   - Enter a mark, bonuses, penalties, and a **required** comment.
   - Show:
     - Cannot save without a comment.
     - On save, comment is appended, audit history updated with user+time.
5. (Optional) Use the audit endpoint to show the last change information.

---

## Notes about security & non-functional requirements

- All password operations use **bcryptjs** with a salt.
- All protected routes require **JWT** in `Authorization: Bearer ...`.
- Input validation:
  - Backend checks required fields and business rules (time windows, maxMembers, overlaps).
  - Frontend uses basic form constraints and confirmation dialogs for destructive actions.
- The codebase is split into small, focused modules and React components for maintainability.

This gives you a strong, end-to-end demo story that you can follow roughly in this order:

1. Public view & search
2. Admin login
3. TA operations: courses → members → sheets/slots
4. Student view: first login password change, sign-up/leave
5. TA grading & audit

You can then map each of these demo steps directly to items in the lab rubric / test report.
