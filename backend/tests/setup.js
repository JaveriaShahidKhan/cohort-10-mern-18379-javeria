// Test bootstrap: the API validates its environment at require time, so every
// variable it needs is provided here. Tests never touch a real database - the
// repositories are stubbed with Sinon in the specs.
process.env.NODE_ENV = process.env.NODE_ENV || "test";
process.env.LOG_LEVEL = process.env.LOG_LEVEL || "silent";
process.env.DB_HOST = process.env.DB_HOST || "127.0.0.1";
process.env.DB_PORT = process.env.DB_PORT || "3306";
process.env.DB_NAME = process.env.DB_NAME || "notes_app_test";
process.env.DB_USER = process.env.DB_USER || "test";
process.env.DB_PASSWORD = process.env.DB_PASSWORD || "test";
process.env.CLIENT_URL = process.env.CLIENT_URL || "http://169.58.108.61:9200";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret-at-least-32-characters-long";
