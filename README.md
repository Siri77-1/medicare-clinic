# MediCare – Mini Clinic Management System
Web app where patients book visits, doctors record consultations and admins manage the clinic.


Frontend: `cd frontend && npm install && npm run dev`, then open http://localhost:5173.

## Run
Needs Node 20+ and MongoDB (local or Atlas; put the Atlas connection string in MONGO_URI).

    cd backend
    npm install
    cp .env.example .env   # set JWT_SECRET
    npm run seed
    npm run dev

## Demo logins (development only, change before production)
Password `Demo@12345`: admin@medicare.test, doctor1..3@medicare.test, patient1..5@medicare.test

## API (base /api, send `Authorization: Bearer <token>`)
| Method | Path | Role |
|---|---|---|
| POST | /auth/register, /auth/login | public |
| GET | /doctors | any logged in |
| POST, PUT | /doctors, /doctors/:id (`active:false` deactivates) | admin |
| GET | /patients | admin |
| GET, PUT | /patients/me | patient |
| GET | /appointments?status=&page= | own / assigned / all |
| POST | /appointments | patient |
| PATCH | /appointments/:id/status | by role |
| GET | /consultations | doctor, patient (own) |
| POST | /consultations | doctor |
| GET | /admin/stats | admin |

Logout is done by the client discarding the token.

## Stack and structure
React (Vite), Bootstrap 5, Node.js, Express, MongoDB (Mongoose), JWT, bcrypt.

    backend/   server.js, routes.js, models.js, auth.js, seed.js, test.js
    frontend/  src/main.jsx, pages.jsx, api.jsx, styles.css
    postman/   MediCare_API_Collection.json

Flow: React -> REST API (/api) -> Mongoose -> MongoDB.

## Testing
`cd backend && npm test` with MongoDB running locally. It drops the `medicare_test` database. Result on MongoDB 9.0: 7 of 7 passed.
Postman: import the collection, seed a fresh database, then run the requests in order.

## MongoDB Atlas and deployment (not yet deployed)
1. Create a free Atlas cluster, a database user and a network access rule; put the connection string in `MONGO_URI`.
2. Backend (for example Render): root `backend`, start `npm start`, set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`.
3. Frontend (for example Vercel): root `frontend`, set `VITE_API_URL=https://<backend>/api`, and add a rewrite of all paths to `/index.html`.
Do not run the demo seed on a production database.

## GitHub
    git init && git add . && git commit -m "MediCare clinic system"
    git branch -M main && git remote add origin <your-repo-url> && git push -u origin main

## Screenshots
![Login](screenshots/login.png)
![Admin overview](screenshots/admin.png)
![Doctors](screenshots/doctors.png)
![Booking](screenshots/booking.png)
![Appointments](screenshots/appointments.png)
![Records](screenshots/records.png)

## Known limitations
- One 30-minute slot format, India time; no holidays or breaks.
- Token is kept in sessionStorage; logout does not revoke it on the server.
- No password reset or change; doctor temporary passwords cannot be changed in the app.
- Doctor and patient lists are not paginated.
- Frontend has no automated tests.

## Assignment checklist
| Requirement | Status |
|---|---|
| Authentication, roles | Done, API tested |
| Doctor and patient management | Done; only deactivation and permissions partly tested |
| Appointments, duplicate prevention | Done, API tested |
| Consultations, admin statistics | Done, API tested |
| Seed data, Postman collection | Done; collection not yet run |
| Responsive UI | Built; not visually verified |
| Screenshots, GitHub push | Done |
| Deployment | Pending |
