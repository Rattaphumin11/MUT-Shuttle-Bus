const oracledb = require('oracledb');
const path = require('path');
const fs = require('fs');

// Load .env files in priority order: server/.env -> root/.env -> server/.env.example -> root/.env.example
const envCandidates = [
  path.resolve(__dirname, '.env'),
  path.resolve(__dirname, '../.env'),
  path.resolve(__dirname, '.env.example'),
  path.resolve(__dirname, '../.env.example'),
];
for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    require('dotenv').config({ path: envPath });
  }
}

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.autoCommit = true;

const dbUser = process.env.DB_USER || process.env.ORACLE_USER || 'DBT69071';
const dbPassword = process.env.DB_PASSWORD || process.env.ORACLE_PASSWORD || '57782';
const dbHost = process.env.DB_HOST || '203.209.54.16';
const dbPort = process.env.DB_PORT || '1521';
const dbService = process.env.DB_SERVICE || 'database1';

const connectString =
  process.env.ORACLE_CONNECT_STRING ||
  process.env.DB_CONNECT_STRING ||
  `${dbHost}:${dbPort}/${dbService}`;

const dbConfig = {
  user: dbUser,
  password: dbPassword,
  connectString: connectString,
};

console.log(`🔌 Oracle Target: ${dbConfig.user}@${dbConfig.connectString}`);

let poolPromise = null;

async function getPool() {
  if (!poolPromise) {
    poolPromise = oracledb
      .createPool({
        user: dbConfig.user,
        password: dbConfig.password,
        connectString: dbConfig.connectString,
        poolMin: 1,
        poolMax: 4,
        poolIncrement: 1,
        poolTimeout: 60,
        queueMax: 200,
        queueTimeout: 15000,
        connectTimeout: 8,
      })
      .catch((err) => {
        poolPromise = null;
        throw err;
      });
  }
  return poolPromise;
}

async function executeQuery(sql, binds = [], options = {}) {
  let connection;
  try {
    const pool = await getPool();
    connection = await pool.getConnection();
    const result = await connection.execute(sql, binds, options);
    return result;
  } catch (err) {
    console.error('[Oracle DB Error]:', err.message);
    throw err;
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error('[Oracle DB Close Error]:', err.message);
      }
    }
  }
}

async function testConnection() {
  try {
    const result = await executeQuery('SELECT SYSDATE FROM DUAL');
    console.log('✅ Oracle Database Connected successfully at:', result.rows[0].SYSDATE);
    return true;
  } catch (err) {
    console.warn(`⚠️ Oracle Database Connection failed (${dbConfig.user}@${dbConfig.connectString}):`, err.message);
    return false;
  }
}

module.exports = {
  dbConfig,
  executeQuery,
  testConnection,
};
