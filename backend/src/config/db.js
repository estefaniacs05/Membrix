const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'membrix_db',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,      // fechas como texto -> sin problemas de zona horaria
  decimalNumbers: true,   // DECIMAL como number
  charset: 'utf8mb4'
});

/** Ejecuta una consulta parametrizada (protección contra SQL Injection). */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Devuelve la primera fila o null. */
async function one(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

/** Ejecuta un bloque dentro de una transacción. */
async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function ping() {
  await pool.query('SELECT 1');
}

module.exports = { pool, query, one, transaction, ping };
