/**
 * 🧪 Script de Testes - Funcionalidade Delete Task
 * Arquiteto de Backend Sênior - Workshop MCP
 * 
 * Este script valida:
 * 1. Tentativa de deletar tarefa inexistente
 * 2. Deleção de tarefa existente com verificação
 */

import sqlite3 from "sqlite3";

const db = new sqlite3.Database("./tasks.db");

// Cores para output no terminal
const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m"
};

// Helpers
const log = {
  info: (msg) => console.log(`${colors.cyan}ℹ️  ${msg}${colors.reset}`),
  success: (msg) => console.log(`${colors.green}✅ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}❌ ${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}⚠️  ${msg}${colors.reset}`),
  header: (msg) => console.log(`\n${colors.bold}${colors.cyan}${"=".repeat(60)}\n${msg}\n${"=".repeat(60)}${colors.reset}\n`)
};

// Resultados dos testes
const testResults = {
  total: 0,
  passed: 0,
  failed: 0
};

// Funções auxiliares com Promises
function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

// Simula a lógica do delete_task do MCP (mesma lógica do server.js)
async function deleteTaskMCP(id) {
  // Validação de tipo (igual ao RoutingGen implementou)
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || taskId <= 0) {
    return { success: false, message: `Erro: ID inválido. Deve ser um número inteiro positivo.` };
  }
  
  try {
    const result = await dbRun("DELETE FROM tasks WHERE id = ?", [taskId]);
    if (result.changes === 0) {
      return { success: false, message: `Tarefa ${taskId} não encontrada` };
    } else {
      return { success: true, message: `Tarefa ${taskId} removida com sucesso!` };
    }
  } catch (err) {
    return { success: false, message: `Erro: ${err.message}` };
  }
}

// ============================================================
// TESTES
// ============================================================

async function test(name, testFn) {
  testResults.total++;
  log.info(`Executando: ${name}`);
  
  try {
    await testFn();
    testResults.passed++;
    log.success(`PASSOU: ${name}`);
    return true;
  } catch (error) {
    testResults.failed++;
    log.error(`FALHOU: ${name}`);
    log.error(`   Razão: ${error.message}`);
    return false;
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// Teste 1: Deletar tarefa que NÃO existe
async function testDeleteNonExistentTask() {
  const nonExistentId = 99999;
  
  // Primeiro, confirma que a tarefa não existe
  const taskBefore = await dbGet("SELECT * FROM tasks WHERE id = ?", [nonExistentId]);
  assert(taskBefore === undefined, `Tarefa ${nonExistentId} não deveria existir antes do teste`);
  
  // Tenta deletar
  const result = await deleteTaskMCP(nonExistentId);
  
  // Valida resposta
  assert(result.success === false, "Deleção de tarefa inexistente deveria retornar success=false");
  assert(result.message.includes("não encontrada"), `Mensagem deveria indicar que tarefa não foi encontrada. Recebido: ${result.message}`);
  
  log.info(`   Resposta do MCP: "${result.message}"`);
}

// Teste 2: Deletar tarefa existente e verificar remoção
async function testDeleteExistingTask() {
  // Cria uma tarefa de teste
  const insertResult = await dbRun(
    "INSERT INTO tasks (title, description) VALUES (?, ?)",
    ["Tarefa de Teste para Deletar", "Esta tarefa será deletada pelo teste"]
  );
  const testTaskId = insertResult.lastID;
  log.info(`   Tarefa de teste criada com ID: ${testTaskId}`);
  
  // Confirma que a tarefa existe
  const taskBefore = await dbGet("SELECT * FROM tasks WHERE id = ?", [testTaskId]);
  assert(taskBefore !== undefined, `Tarefa ${testTaskId} deveria existir após criação`);
  assert(taskBefore.title === "Tarefa de Teste para Deletar", "Título da tarefa deveria corresponder");
  log.info(`   Tarefa confirmada no banco: "${taskBefore.title}"`);
  
  // Executa a deleção via "MCP"
  const result = await deleteTaskMCP(testTaskId);
  
  // Valida resposta
  assert(result.success === true, `Deleção deveria ter sucesso. Recebido: ${result.message}`);
  assert(result.message.includes("removida com sucesso"), `Mensagem deveria confirmar remoção. Recebido: ${result.message}`);
  log.info(`   Resposta do MCP: "${result.message}"`);
  
  // VERIFICAÇÃO CRÍTICA: Confirma que a tarefa sumiu do banco
  const taskAfter = await dbGet("SELECT * FROM tasks WHERE id = ?", [testTaskId]);
  assert(taskAfter === undefined, `Tarefa ${testTaskId} NÃO deveria existir após deleção`);
  log.info(`   ✓ Verificação no banco: Tarefa ${testTaskId} não existe mais`);
}

// Teste 3: Validação de ID inválido (RoutingGen Security)
async function testInvalidIdValidation() {
  // Testa com string
  let result = await deleteTaskMCP("abc");
  assert(result.success === false, "ID string deveria ser rejeitado");
  assert(result.message.includes("ID inválido"), `Deveria retornar erro de ID inválido. Recebido: ${result.message}`);
  log.info(`   ID "abc": "${result.message}"`);
  
  // Testa com número negativo
  result = await deleteTaskMCP(-5);
  assert(result.success === false, "ID negativo deveria ser rejeitado");
  assert(result.message.includes("ID inválido"), `Deveria retornar erro de ID inválido. Recebido: ${result.message}`);
  log.info(`   ID -5: "${result.message}"`);
  
  // Testa com zero
  result = await deleteTaskMCP(0);
  assert(result.success === false, "ID zero deveria ser rejeitado");
  assert(result.message.includes("ID inválido"), `Deveria retornar erro de ID inválido. Recebido: ${result.message}`);
  log.info(`   ID 0: "${result.message}"`);
  
  // Testa com float
  result = await deleteTaskMCP(1.5);
  assert(result.success === false, "ID float deveria ser rejeitado");
  assert(result.message.includes("ID inválido"), `Deveria retornar erro de ID inválido. Recebido: ${result.message}`);
  log.info(`   ID 1.5: "${result.message}"`);
}

// Teste 4: Verificar integridade do banco após operações
async function testDatabaseIntegrity() {
  // Lista todas as tarefas
  const allTasks = await dbAll("SELECT * FROM tasks ORDER BY id");
  
  log.info(`   Total de tarefas no banco: ${allTasks.length}`);
  
  // Verifica que não há IDs duplicados
  const ids = allTasks.map(t => t.id);
  const uniqueIds = [...new Set(ids)];
  assert(ids.length === uniqueIds.length, "Não deveria haver IDs duplicados");
  
  // Verifica estrutura das tarefas
  for (const task of allTasks) {
    assert(typeof task.id === "number", `ID deveria ser número: ${task.id}`);
    assert(typeof task.title === "string", `Título deveria ser string: ${task.title}`);
    assert(task.completed === 0 || task.completed === 1, `Completed deveria ser 0 ou 1: ${task.completed}`);
  }
  
  log.info(`   ✓ Estrutura do banco está íntegra`);
  
  // Mostra tarefas restantes
  if (allTasks.length > 0) {
    log.info(`   Tarefas restantes:`);
    allTasks.forEach(t => {
      const status = t.completed ? "✓" : "○";
      log.info(`      [${status}] #${t.id}: ${t.title}`);
    });
  }
}

// ============================================================
// EXECUÇÃO DOS TESTES
// ============================================================

async function runAllTests() {
  log.header("🧪 SUITE DE TESTES - DELETE TASK (MCP Workshop)");
  
  console.log(`Iniciando testes em: ${new Date().toISOString()}\n`);
  
  // Executa cada teste
  await test("1. Deletar tarefa que NÃO existe", testDeleteNonExistentTask);
  console.log();
  
  await test("2. Deletar tarefa existente e verificar remoção", testDeleteExistingTask);
  console.log();
  
  await test("3. Validação de IDs inválidos (RoutingGen Security)", testInvalidIdValidation);
  console.log();
  
  await test("4. Verificar integridade do banco após operações", testDatabaseIntegrity);
  
  // Relatório final
  log.header("📊 RELATÓRIO FINAL");
  
  const successRate = ((testResults.passed / testResults.total) * 100).toFixed(0);
  
  console.log(`   Total de testes: ${testResults.total}`);
  console.log(`   ${colors.green}Passou: ${testResults.passed}${colors.reset}`);
  console.log(`   ${colors.red}Falhou: ${testResults.failed}${colors.reset}`);
  console.log(`   Taxa de sucesso: ${successRate}%\n`);
  
  if (testResults.failed === 0) {
    log.header("🎉 WORKSHOP CONCLUÍDO COM SUCESSO!");
    console.log(`${colors.green}${colors.bold}`);
    console.log("   ╔════════════════════════════════════════════════════╗");
    console.log("   ║  Todos os testes passaram com 100% de sucesso!     ║");
    console.log("   ║  A funcionalidade Delete Task está validada.       ║");
    console.log("   ║                                                    ║");
    console.log("   ║  ✓ Prepared Statements (SQL Injection Safe)        ║");
    console.log("   ║  ✓ Validação de Input (RoutingGen Approved)        ║");
    console.log("   ║  ✓ Tratamento de Erros                             ║");
    console.log("   ║  ✓ Verificação de Existência                       ║");
    console.log("   ╚════════════════════════════════════════════════════╝");
    console.log(`${colors.reset}`);
  } else {
    log.error(`\n   ⚠️  ${testResults.failed} teste(s) falharam. Revise o código.`);
    process.exit(1);
  }
  
  db.close();
}

// Executa
runAllTests().catch(err => {
  log.error(`Erro fatal: ${err.message}`);
  db.close();
  process.exit(1);
});
