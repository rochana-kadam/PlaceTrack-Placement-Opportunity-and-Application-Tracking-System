# TPO & Coordinator Deployment Checklist

1. **Database Preparation (MySQL 8+)**:
   - Create `placetrack` database (`utf8mb4_unicode_ci`).
   - Apply migrations sequentially: `000_baseline.sql` -> `001_student_module.sql` -> `002_coordinator_module.sql` -> `003_add_work_mode.sql`.
2. **Environment Configuration (`backend/.env`)**:
   - Configure `DATABASE_URL` pointing to MySQL 8+.
   - Set a production-grade `SECRET_KEY` and explicit `CORS_ORIGINS`.
3. **Verification Commands**:
   - Backend tests: `python -m pytest -q`
   - Frontend JS syntax check: `node --check frontend/js/pages/tpo-*.js`
   - Health probe: `GET /health` -> `200 {"status": "ok"}`
