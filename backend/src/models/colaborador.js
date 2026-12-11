const db = require("../config/database");

const addCollaborator = db.prepare(`
  INSERT INTO projeto_colaboradores (projeto_id, usuario_id, funcao)
  VALUES (@projetoId, @usuarioId, @funcao)
`);

const updateCollaborator = db.prepare(`
  UPDATE projeto_colaboradores
  SET funcao = @funcao
  WHERE projeto_id = @projetoId AND usuario_id = @usuarioId
`);

function findProjectCollaborator(projetoId, usuarioId) {
  return (
    db
      .prepare(
        `
      SELECT
        pc.projeto_id,
        pc.usuario_id,
        pc.funcao,
        pc.criado_em,
        u.nome,
        u.email,
        u.tipo,
        u.curso,
        u.turma,
        u.matricula
      FROM projeto_colaboradores pc
      JOIN usuarios u ON u.id = pc.usuario_id
      WHERE pc.projeto_id = ? AND pc.usuario_id = ?
    `,
      )
      .get(projetoId, usuarioId) || null
  );
}

function listProjectCollaborators(projetoId) {
  return db
    .prepare(
      `
      SELECT
        pc.projeto_id,
        pc.usuario_id,
        pc.funcao,
        pc.criado_em,
        u.nome,
        u.email,
        u.tipo,
        u.curso,
        u.turma,
        u.matricula
      FROM projeto_colaboradores pc
      JOIN usuarios u ON u.id = pc.usuario_id
      WHERE pc.projeto_id = ?
      ORDER BY pc.criado_em ASC, pc.usuario_id ASC
    `,
    )
    .all(projetoId);
}

function add({ projetoId, usuarioId, funcao = "Integrante" }) {
  addCollaborator.run({ projetoId, usuarioId, funcao });
  return findProjectCollaborator(projetoId, usuarioId);
}

function update(projetoId, usuarioId, funcao) {
  const result = updateCollaborator.run({ projetoId, usuarioId, funcao });
  return result.changes > 0
    ? findProjectCollaborator(projetoId, usuarioId)
    : null;
}

function remove(projetoId, usuarioId) {
  const current = findProjectCollaborator(projetoId, usuarioId);
  if (!current) {
    return null;
  }

  db.prepare(
    `
    DELETE FROM projeto_colaboradores
    WHERE projeto_id = ? AND usuario_id = ?
  `,
  ).run(projetoId, usuarioId);

  return current;
}

function listProjectsByUser(usuarioId) {
  return db
    .prepare(
      `
      SELECT projeto_id
      FROM projeto_colaboradores
      WHERE usuario_id = ?
      ORDER BY criado_em DESC
    `,
    )
    .all(usuarioId)
    .map((row) => row.projeto_id);
}

module.exports = {
  add,
  find: findProjectCollaborator,
  list: listProjectCollaborators,
  remove,
  update,
  listProjectsByUser,
};
