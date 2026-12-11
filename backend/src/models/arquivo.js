const db = require("../config/database");

const insertFile = db.prepare(`
  INSERT INTO projeto_arquivos (
    projeto_id,
    nome_original,
    nome_armazenado,
    tipo_mime,
    tamanho,
    categoria
  )
  VALUES (
    @projetoId,
    @nomeOriginal,
    @nomeArmazenado,
    @tipoMime,
    @tamanho,
    @categoria
  )
`);

function mapFile(row) {
  if (!row) {
    return null;
  }

  return {
    ...row,
    url: `/api/projetos/${row.projeto_id}/arquivos/${row.id}/download`,
  };
}

function findById(id) {
  const row = db.prepare("SELECT * FROM projeto_arquivos WHERE id = ?").get(id);
  return mapFile(row);
}

function listByProject(projetoId) {
  const rows = db
    .prepare(
      `
      SELECT * FROM projeto_arquivos
      WHERE projeto_id = ?
      ORDER BY criado_em DESC, id DESC
    `,
    )
    .all(projetoId);

  return rows.map(mapFile);
}

function create(data) {
  const result = insertFile.run(data);
  return findById(Number(result.lastInsertRowid));
}

function remove(id) {
  const current = findById(id);
  if (!current) {
    return null;
  }

  db.prepare("DELETE FROM projeto_arquivos WHERE id = ?").run(id);
  return current;
}

module.exports = { create, findById, listByProject, remove };
