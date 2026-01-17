import sqlite3 from "sqlite3";

const db = new sqlite3.Database("./tasks.db");

db.serialize(() => {
  // Cria a tabela de tarefas
  db.run(`
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT,
      completed BOOLEAN DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Insere algumas tarefas de exemplo
  const stmt = db.prepare("INSERT INTO tasks (title, description) VALUES (?, ?)");
  
  stmt.run("Aprender sobre MCP", "Entender como funciona o Model Context Protocol");
  stmt.run("Criar servidor MCP", "Implementar um servidor MCP customizado com Node.js");
  stmt.run("Testar integração", "Verificar se o Copilot consegue acessar os dados");
  
  stmt.finalize();

  console.log("✅ Banco de dados inicializado com sucesso!");
  console.log("📋 3 tarefas de exemplo foram criadas.");
});

db.close();
