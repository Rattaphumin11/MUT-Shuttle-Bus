import oracledb from 'oracledb';
import net from 'net';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envCandidates = [
  path.resolve(__dirname, '.env'),
  path.resolve(__dirname, '../.env'),
  path.resolve(__dirname, '.env.example'),
  path.resolve(__dirname, '../.env.example'),
];
for (const envPath of envCandidates) {
  if (fs.existsSync(envPath)) {
    dotenv.config({ path: envPath });
  }
}

oracledb.outFormat = oracledb.OUT_FORMAT_OBJECT;
oracledb.autoCommit = true;

export interface OracleConfig {
  user: string;
  password?: string;
  connectString: string;
}

const dbHost = process.env.DB_HOST || '203.209.54.16';
const dbPort = Number(process.env.DB_PORT || '1521');
const dbService = process.env.DB_SERVICE || 'database1';

export const oracleConfig: OracleConfig = {
  user: process.env.DB_USER || process.env.ORACLE_USER || 'DBT69071',
  password: process.env.DB_PASSWORD || process.env.ORACLE_PASSWORD || '57782',
  connectString:
    process.env.ORACLE_CONNECT_STRING ||
    process.env.DB_CONNECT_STRING ||
    `${dbHost}:${dbPort}/${dbService}`,
};

let poolPromise: Promise<oracledb.Pool> | null = null;
let oracleLive = false;
let probePromise: Promise<boolean> | null = null;

function parseHostPort(connectString: string): { host: string; port: number } {
  const hostPortPart = connectString.split('/')[0] || '';
  const [h, p] = hostPortPart.split(':');
  return {
    host: h || dbHost,
    port: Number(p || dbPort || 1521),
  };
}

function quickTcpProbe(host: string, port: number, timeoutMs = 2200): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port, timeout: timeoutMs }, () => {
      socket.destroy();
      resolve(true);
    });
    socket.on('timeout', () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('error', () => {
      socket.destroy();
      resolve(false);
    });
  });
}

export async function initOracleIfReachable(): Promise<boolean> {
  if (probePromise) return probePromise;
  probePromise = (async () => {
    const { host, port } = parseHostPort(oracleConfig.connectString);
    const tcpOk = await quickTcpProbe(host, port, 2200);
    if (!tcpOk) {
      oracleLive = false;
      return false;
    }
    try {
      poolPromise = oracledb.createPool({
        user: oracleConfig.user,
        password: oracleConfig.password,
        connectString: oracleConfig.connectString,
        poolMin: 1,
        poolMax: 4,
        poolIncrement: 1,
        poolTimeout: 60,
        queueMax: 200,
        queueTimeout: 15000,
        connectTimeout: 6,
      });
      const pool = await poolPromise;
      const conn = await pool.getConnection();
      await conn.execute('SELECT SYSDATE FROM DUAL');
      await conn.close();
      oracleLive = true;
      console.log(`✅ [Oracle Live Connected]: ${oracleConfig.user}@${oracleConfig.connectString}`);
      return true;
    } catch (err: any) {
      console.warn(`⚠️ [Oracle Live Unavailable]: ${err?.message}`);
      poolPromise = null;
      oracleLive = false;
      return false;
    }
  })();
  return probePromise;
}

export function isOracleLive(): boolean {
  return oracleLive;
}

export async function testOracleConnection(): Promise<{ connected: boolean; info: string }> {
  if (!probePromise) {
    await initOracleIfReachable();
  }
  return {
    connected: oracleLive,
    info: oracleLive
      ? `Connected to Oracle DB: ${oracleConfig.user}@${oracleConfig.connectString}`
      : `SQLite Active (Oracle ${oracleConfig.user}@${oracleConfig.connectString} unreachable from current network)`,
  };
}

export async function executeOracleQuery(sql: string, params: any[] | Record<string, any> = []): Promise<any> {
  if (!probePromise) {
    await initOracleIfReachable();
  }
  if (!oracleLive || !poolPromise) {
    return {
      success: false,
      simulated: true,
      rows: [],
    };
  }
  let conn: oracledb.Connection | undefined;
  try {
    const pool = await poolPromise;
    conn = await pool.getConnection();
    const res = await conn.execute(sql, params);
    return {
      success: true,
      rows: res.rows || [],
      rowsAffected: res.rowsAffected || 0,
    };
  } catch (err: any) {
    console.error('[Oracle SQL Error]:', err?.message);
    throw err;
  } finally {
    if (conn) {
      try {
        await conn.close();
      } catch {}
    }
  }
}
