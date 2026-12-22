import os from 'node:os';
import path from 'node:path';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgresql://omdev:omdev@localhost:5432/om_portfolio_test';
process.env.UPLOAD_DIR = path.join(os.tmpdir(), `om-portfolio-test-uploads-${process.pid}`);
process.env.CORS_ORIGINS = 'http://localhost:5173';
process.env.API_PUBLIC_URL = 'http://localhost:4000';
process.env.ADMIN_EMAIL = 'admin@test.dev';
process.env.ADMIN_PASSWORD = 'correct-horse-battery-staple';
process.env.MAIL_TO = '';
process.env.SMTP_HOST = '';
