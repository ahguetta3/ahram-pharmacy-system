import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("pharmacy.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS shifts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL, -- 'Morning' or 'Evening'
    start_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    end_time DATETIME,
    opening_cash REAL DEFAULT 0,
    opening_bankily REAL DEFAULT 0,
    opening_masrvi REAL DEFAULT 0,
    opening_sedad REAL DEFAULT 0,
    opening_bimbank REAL DEFAULT 0,
    closed_cash REAL,
    closed_bankily REAL,
    closed_masrvi REAL,
    closed_sedad REAL,
    closed_bimbank REAL,
    status TEXT DEFAULT 'Open' -- 'Open' or 'Closed'
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shift_id INTEGER,
    category TEXT NOT NULL,
    amount REAL NOT NULL,
    source TEXT NOT NULL, -- 'Cash' or 'Digital'
    digital_provider TEXT, -- 'Bankily', 'Masrvi', etc.
    is_from_opening INTEGER DEFAULT 0, -- 1 for Opening, 0 for Active/Income
    description TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shift_id) REFERENCES shifts(id)
  );

  CREATE TABLE IF NOT EXISTS transfers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shift_id INTEGER,
    from_fund TEXT NOT NULL,
    to_fund TEXT NOT NULL,
    amount REAL NOT NULL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (shift_id) REFERENCES shifts(id)
  );
`);

// Migration: Ensure all columns and tables exist
try {
  const tableInfo = db.prepare("PRAGMA table_info(expenses)").all() as any[];
  
  const ensureColumn = (colName: string, type: string) => {
    if (!tableInfo.some(col => col.name === colName)) {
      db.prepare(`ALTER TABLE expenses ADD COLUMN ${colName} ${type}`).run();
      console.log(`Migration: Added ${colName} column to expenses table`);
    }
  };

  ensureColumn('digital_provider', 'TEXT');
  ensureColumn('is_from_opening', 'INTEGER DEFAULT 0');
} catch (e) {
  console.error("Migration error (expenses):", e);
}

try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS transfers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shift_id INTEGER,
      from_fund TEXT NOT NULL,
      to_fund TEXT NOT NULL,
      amount REAL NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (shift_id) REFERENCES shifts(id)
    );
  `);
} catch (e) {
  console.error("Migration error (transfers):", e);
}

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // Helper to get current shift type based on hour
  const getShiftType = () => {
    const hour = new Date().getHours();
    return (hour >= 8 && hour < 16) ? 'Morning' : 'Evening';
  };

  // API Routes
  app.get("/api/current-shift", (req, res) => {
    let shift = db.prepare("SELECT * FROM shifts WHERE status = 'Open' ORDER BY id DESC LIMIT 1").get() as any;
    
    if (!shift) {
      // Create new shift. Try to get closing balance from last closed shift
      const lastShift = db.prepare("SELECT * FROM shifts WHERE status = 'Closed' ORDER BY id DESC LIMIT 1").get() as any;
      const type = getShiftType();
      
      const stmt = db.prepare(`
        INSERT INTO shifts (type, opening_cash, opening_bankily, opening_masrvi, opening_sedad, opening_bimbank)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      
      const info = stmt.run(
        type,
        lastShift?.closed_cash || 0,
        lastShift?.closed_bankily || 0,
        lastShift?.closed_masrvi || 0,
        lastShift?.closed_sedad || 0,
        lastShift?.closed_bimbank || 0
      );
      
      shift = db.prepare("SELECT * FROM shifts WHERE id = ?").get(info.lastInsertRowid);
    }
    
    res.json(shift);
  });

  app.post("/api/expenses", (req, res) => {
    try {
      const { shift_id, category, amount, source, digital_provider, is_from_opening, description } = req.body;
      console.log("Adding expense:", { shift_id, category, amount, source, is_from_opening });
      
      const stmt = db.prepare(`
        INSERT INTO expenses (shift_id, category, amount, source, digital_provider, is_from_opening, description)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      stmt.run(shift_id, category, amount, source, digital_provider, is_from_opening ? 1 : 0, description);
      res.json({ success: true });
    } catch (error) {
      console.error("Error adding expense:", error);
      res.status(500).json({ error: "Failed to add expense" });
    }
  });

  app.post("/api/transfers", (req, res) => {
    const { shift_id, from_fund, to_fund, amount } = req.body;
    const stmt = db.prepare(`
      INSERT INTO transfers (shift_id, from_fund, to_fund, amount)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(shift_id, from_fund, to_fund, amount);
    res.json({ success: true });
  });

  app.get("/api/transfers/:shift_id", (req, res) => {
    const transfers = db.prepare("SELECT * FROM transfers WHERE shift_id = ? ORDER BY timestamp DESC").all(req.params.shift_id);
    res.json(transfers);
  });

  app.get("/api/expenses/:shift_id", (req, res) => {
    const expenses = db.prepare("SELECT * FROM expenses WHERE shift_id = ? ORDER BY timestamp DESC").all(req.params.shift_id);
    res.json(expenses);
  });

  app.get("/api/shifts/history", (req, res) => {
    const shifts = db.prepare("SELECT * FROM shifts WHERE status = 'Closed' ORDER BY id DESC LIMIT 30").all();
    res.json(shifts);
  });

  app.post("/api/shifts/start", (req, res) => {
    const { type, opening_cash, opening_bankily, opening_masrvi, opening_sedad, opening_bimbank } = req.body;
    const stmt = db.prepare(`
      INSERT INTO shifts (type, opening_cash, opening_bankily, opening_masrvi, opening_sedad, opening_bimbank, status)
      VALUES (?, ?, ?, ?, ?, ?, 'Open')
    `);
    const result = stmt.run(type, opening_cash, opening_bankily, opening_masrvi, opening_sedad, opening_bimbank);
    res.json({ success: true, id: result.lastInsertRowid });
  });

  app.post("/api/shifts/close", (req, res) => {
    const { 
      id, 
      closed_cash, 
      closed_bankily, 
      closed_masrvi, 
      closed_sedad, 
      closed_bimbank 
    } = req.body;

    const stmt = db.prepare(`
      UPDATE shifts 
      SET closed_cash = ?, 
          closed_bankily = ?, 
          closed_masrvi = ?, 
          closed_sedad = ?, 
          closed_bimbank = ?, 
          status = 'Closed',
          end_time = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    
    stmt.run(closed_cash, closed_bankily, closed_masrvi, closed_sedad, closed_bimbank, id);
    res.json({ success: true });
  });

  app.get("/api/reports/monthly", (req, res) => {
    const month = req.query.month || new Date().toISOString().slice(0, 7); // YYYY-MM
    
    const summary = db.prepare(`
      SELECT 
        SUM(CASE WHEN is_from_opening = 0 THEN amount ELSE 0 END) as shift_expenses,
        SUM(CASE WHEN is_from_opening = 1 THEN amount ELSE 0 END) as opening_deductions,
        COUNT(*) as total_count
      FROM expenses 
      WHERE strftime('%Y-%m', timestamp) = ?
    `).get(month) as any;

    const dailyIncome = db.prepare(`
      SELECT 
        date(timestamp) as date,
        SUM(amount) as total_expenses
      FROM expenses
      WHERE strftime('%Y-%m', timestamp) = ?
      GROUP BY date(timestamp)
      ORDER BY date DESC
    `).all(month);

    res.json({ month, summary, dailyIncome });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(process.cwd(), "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(process.cwd(), "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
