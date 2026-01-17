import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import sqlite3 from "sqlite3";

const db = new sqlite3.Database("./tasks.db");
const server = new Server(
  { name: "task-manager", version: "1.0.0" },
  { capabilities: { resources: {}, tools: {} } }
);

// Definindo o recurso que a IA vai "ler"
server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [{
    uri: "sqlite://tasks",
    name: "Banco de Dados de Tarefas",
    mimeType: "application/json"
  }]
}));

// Lógica para buscar os dados
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  return new Promise((resolve) => {
    db.all("SELECT * FROM tasks", (err, rows) => {
      resolve({ contents: [{ uri: request.params.uri, text: JSON.stringify(rows) }] });
    });
  });
});

// Definindo as ferramentas (tools) disponíveis
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "list_tasks",
      description: "Lista todas as tarefas do banco de dados",
      inputSchema: { type: "object", properties: {} }
    },
    {
      name: "add_task",
      description: "Adiciona uma nova tarefa ao banco de dados",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string", description: "Título da tarefa" },
          description: { type: "string", description: "Descrição da tarefa" }
        },
        required: ["title"]
      }
    },
    {
      name: "complete_task",
      description: "Marca uma tarefa como concluída",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "number", description: "ID da tarefa" }
        },
        required: ["id"]
      }
    },
    {
      name: "delete_task",
      description: "Remove uma tarefa do banco de dados",
      inputSchema: {
        type: "object",
        properties: {
          id: { type: "number", description: "ID da tarefa" }
        },
        required: ["id"]
      }
    }
  ]
}));

// Lógica para executar as ferramentas
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  switch (name) {
    case "list_tasks":
      return new Promise((resolve) => {
        db.all("SELECT * FROM tasks", (err, rows) => {
          resolve({ content: [{ type: "text", text: JSON.stringify(rows, null, 2) }] });
        });
      });

    case "add_task":
      return new Promise((resolve) => {
        db.run(
          "INSERT INTO tasks (title, description) VALUES (?, ?)",
          [args.title, args.description || null],
          function (err) {
            if (err) {
              resolve({ content: [{ type: "text", text: `Erro: ${err.message}` }] });
            } else {
              resolve({ content: [{ type: "text", text: `Tarefa criada com ID: ${this.lastID}` }] });
            }
          }
        );
      });

    case "complete_task":
      return new Promise((resolve) => {
        db.run("UPDATE tasks SET completed = 1 WHERE id = ?", [args.id], function (err) {
          if (err) {
            resolve({ content: [{ type: "text", text: `Erro: ${err.message}` }] });
          } else if (this.changes === 0) {
            resolve({ content: [{ type: "text", text: `Tarefa ${args.id} não encontrada` }] });
          } else {
            resolve({ content: [{ type: "text", text: `Tarefa ${args.id} marcada como concluída!` }] });
          }
        });
      });

    case "delete_task":
      return new Promise((resolve) => {
        // RoutingGen Security: Validação de tipo para prevenir inputs maliciosos
        const taskId = Number(args.id);
        if (!Number.isInteger(taskId) || taskId <= 0) {
          resolve({ content: [{ type: "text", text: `Erro: ID inválido. Deve ser um número inteiro positivo.` }] });
          return;
        }
        
        db.run("DELETE FROM tasks WHERE id = ?", [taskId], function (err) {
          if (err) {
            resolve({ content: [{ type: "text", text: `Erro: ${err.message}` }] });
          } else if (this.changes === 0) {
            resolve({ content: [{ type: "text", text: `Tarefa ${taskId} não encontrada` }] });
          } else {
            resolve({ content: [{ type: "text", text: `Tarefa ${taskId} removida com sucesso!` }] });
          }
        });
      });

    default:
      return { content: [{ type: "text", text: `Ferramenta desconhecida: ${name}` }] };
  }
});

const transport = new StdioServerTransport();
await server.connect(transport);