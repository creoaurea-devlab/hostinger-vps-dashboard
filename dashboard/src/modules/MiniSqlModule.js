const fs = require('fs');
const path = require('path');
const ModuleInterface = require('./ModuleInterface');
let Database;

try {
  Database = require('better-sqlite3');
} catch (e) {
  // Graceful fallback if not installed yet
  Database = null;
}

class MiniSqlModule extends ModuleInterface {
  get name() {
    return 'MiniSQL';
  }

  get basePath() {
    return '/api/minisql';
  }

  register(router) {
    const dbPath = path.join(__dirname, '..', '..', '..', '.context', 'minisql.db');

    router.post('/', (req, res) => {
      if (!Database) {
        return res.status(500).json({ error: 'better-sqlite3 is not installed' });
      }

      const { query } = req.body;
      if (!query || typeof query !== 'string') {
        return res.status(400).json({ error: 'SQL query is required' });
      }

      // Ensure directory exists
      const dbDir = path.dirname(dbPath);
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
      }

      try {
        const db = new Database(dbPath);
        
        // Very basic query runner
        // For SELECT queries, use .all(), otherwise use .run()
        const isSelect = query.trim().toUpperCase().startsWith('SELECT');
        const stmt = db.prepare(query);
        
        let result;
        if (isSelect) {
          result = stmt.all();
        } else {
          result = stmt.run();
        }
        
        db.close();
        res.json({ success: true, result });
      } catch (err) {
        res.status(500).json({ error: 'SQL error', details: err.message });
      }
    });
  }
}

module.exports = MiniSqlModule;
