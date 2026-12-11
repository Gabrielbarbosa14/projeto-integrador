const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

const configuredPath =
  process.env.DB_PATH || "./data/projeto-integrador.sqlite";
const databasePath =
  configuredPath === ":memory:"
    ? configuredPath
    : path.resolve(__dirname, "../../", configuredPath);

if (databasePath !== ":memory:") {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
}

const db = new Database(databasePath);

db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");
db.pragma("busy_timeout = 5000");

db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
    email TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK (length(trim(email)) > 0),
    senha_hash TEXT NOT NULL,
    tipo TEXT NOT NULL DEFAULT 'aluno'
      CHECK (tipo IN ('aluno', 'professor', 'empresa', 'administrador')),
    curso TEXT,
    turma TEXT,
    matricula TEXT,
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS projetos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    nome TEXT NOT NULL CHECK (length(trim(nome)) > 0),
    descricao TEXT NOT NULL CHECK (length(trim(descricao)) > 0),
    tecnologias TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tecnologias)),
    github_url TEXT,
    demo_url TEXT,
    curso TEXT,
    turma TEXT,
    tema TEXT,
    ano INTEGER,
    professor_responsavel TEXT,
    status TEXT NOT NULL DEFAULT 'ativo' CHECK (length(trim(status)) > 0),
    visibilidade TEXT NOT NULL DEFAULT 'publico'
      CHECK (visibilidade IN ('publico', 'turma', 'privado')),
    estado_moderacao TEXT NOT NULL DEFAULT 'aprovado'
      CHECK (estado_moderacao IN ('rascunho', 'pendente', 'aprovado', 'rejeitado')),
    moderador_id INTEGER,
    moderador_em TEXT,
    motivo_rejeicao TEXT,
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projeto_colaboradores (
    projeto_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    funcao TEXT NOT NULL DEFAULT 'Integrante'
      CHECK (length(trim(funcao)) > 0),
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (projeto_id, usuario_id),
    FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projeto_arquivos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    projeto_id INTEGER NOT NULL,
    nome_original TEXT NOT NULL CHECK (length(trim(nome_original)) > 0),
    nome_armazenado TEXT NOT NULL UNIQUE,
    tipo_mime TEXT NOT NULL,
    tamanho INTEGER NOT NULL CHECK (tamanho >= 0),
    categoria TEXT NOT NULL
      CHECK (categoria IN ('imagem', 'video', 'documento', 'pasta')),
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projeto_moderacao (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    projeto_id INTEGER NOT NULL,
    moderador_id INTEGER NOT NULL,
    decisao TEXT NOT NULL
      CHECK (decisao IN ('pendente', 'aprovado', 'rejeitado')),
    motivo TEXT,
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE,
    FOREIGN KEY (moderador_id) REFERENCES usuarios(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projeto_favoritos (
    projeto_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (projeto_id, usuario_id),
    FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projeto_comentarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    projeto_id INTEGER NOT NULL,
    usuario_id INTEGER NOT NULL,
    texto TEXT NOT NULL CHECK (length(trim(texto)) BETWEEN 1 AND 1000),
    criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS projeto_visualizacoes (
    projeto_id INTEGER PRIMARY KEY,
    total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
    atualizado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    FOREIGN KEY (projeto_id) REFERENCES projetos(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_projetos_usuario_id ON projetos(usuario_id);
  CREATE INDEX IF NOT EXISTS idx_projetos_visibilidade_criado_em
    ON projetos(visibilidade, criado_em DESC);
  CREATE INDEX IF NOT EXISTS idx_projeto_colaboradores_usuario
    ON projeto_colaboradores(usuario_id);
  CREATE INDEX IF NOT EXISTS idx_projeto_arquivos_projeto
    ON projeto_arquivos(projeto_id, criado_em DESC);
  CREATE INDEX IF NOT EXISTS idx_projeto_moderacao_projeto
    ON projeto_moderacao(projeto_id, criado_em DESC);
  CREATE INDEX IF NOT EXISTS idx_projeto_favoritos_usuario
    ON projeto_favoritos(usuario_id, criado_em DESC);
  CREATE INDEX IF NOT EXISTS idx_projeto_comentarios_projeto
    ON projeto_comentarios(projeto_id, criado_em DESC);
`);

// Adiciona os novos campos em bancos criados antes desta expansão.
const userColumns = db.prepare("PRAGMA table_info(usuarios)").all();
const existingUserColumns = new Set(userColumns.map((column) => column.name));

if (!existingUserColumns.has("tipo")) {
  db.exec(
    "ALTER TABLE usuarios ADD COLUMN tipo TEXT NOT NULL DEFAULT 'aluno' CHECK (tipo IN ('aluno', 'professor', 'empresa', 'administrador'))",
  );
}
if (!existingUserColumns.has("curso")) {
  db.exec("ALTER TABLE usuarios ADD COLUMN curso TEXT");
}
if (!existingUserColumns.has("turma")) {
  db.exec("ALTER TABLE usuarios ADD COLUMN turma TEXT");
}
if (!existingUserColumns.has("matricula")) {
  db.exec("ALTER TABLE usuarios ADD COLUMN matricula TEXT");
}

const projectColumns = db.prepare("PRAGMA table_info(projetos)").all();
const existingProjectColumns = new Set(
  projectColumns.map((column) => column.name),
);

if (!existingProjectColumns.has("curso")) {
  db.exec("ALTER TABLE projetos ADD COLUMN curso TEXT");
}
if (!existingProjectColumns.has("turma")) {
  db.exec("ALTER TABLE projetos ADD COLUMN turma TEXT");
}
if (!existingProjectColumns.has("tema")) {
  db.exec("ALTER TABLE projetos ADD COLUMN tema TEXT");
}
if (!existingProjectColumns.has("ano")) {
  db.exec("ALTER TABLE projetos ADD COLUMN ano INTEGER");
}
if (!existingProjectColumns.has("professor_responsavel")) {
  db.exec("ALTER TABLE projetos ADD COLUMN professor_responsavel TEXT");
}
if (!existingProjectColumns.has("estado_moderacao")) {
  db.exec(
    "ALTER TABLE projetos ADD COLUMN estado_moderacao TEXT NOT NULL DEFAULT 'aprovado' CHECK (estado_moderacao IN ('rascunho', 'pendente', 'aprovado', 'rejeitado'))",
  );
}
if (!existingProjectColumns.has("moderado_por")) {
  db.exec("ALTER TABLE projetos ADD COLUMN moderado_por INTEGER");
}
if (!existingProjectColumns.has("moderado_em")) {
  db.exec("ALTER TABLE projetos ADD COLUMN moderado_em TEXT");
}
if (!existingProjectColumns.has("motivo_rejeicao")) {
  db.exec("ALTER TABLE projetos ADD COLUMN motivo_rejeicao TEXT");
}

module.exports = db;
