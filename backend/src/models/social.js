const db = require("../config/database");

const addFavorite = db.prepare(`
  INSERT OR IGNORE INTO projeto_favoritos (projeto_id, usuario_id)
  VALUES (@projetoId, @usuarioId)
`);

const removeFavorite = db.prepare(`
  DELETE FROM projeto_favoritos
  WHERE projeto_id = @projetoId AND usuario_id = @usuarioId
`);

function toggleFavorite(projetoId, usuarioId) {
  const existing = db
    .prepare(
      `
    SELECT 1 FROM projeto_favoritos
    WHERE projeto_id = ? AND usuario_id = ?
  `,
    )
    .get(projetoId, usuarioId);

  if (existing) {
    removeFavorite.run({ projetoId, usuarioId });
  } else {
    addFavorite.run({ projetoId, usuarioId });
  }

  return isFavorite(projetoId, usuarioId);
}

function isFavorite(projetoId, usuarioId) {
  if (!usuarioId) return false;
  return Boolean(
    db
      .prepare(
        `
    SELECT 1 FROM projeto_favoritos
    WHERE projeto_id = ? AND usuario_id = ?
  `,
      )
      .get(projetoId, usuarioId),
  );
}

function favoriteCount(projetoId) {
  return db
    .prepare(
      `
    SELECT COUNT(*) AS total
    FROM projeto_favoritos
    WHERE projeto_id = ?
  `,
    )
    .get(projetoId).total;
}

function listFavorites(usuarioId) {
  return db
    .prepare(
      `
    SELECT p.*
    FROM projeto_favoritos pf
    JOIN projetos p ON p.id = pf.projeto_id
    WHERE pf.usuario_id = ?
    ORDER BY pf.criado_em DESC
  `,
    )
    .all(usuarioId);
}

function createComment(projetoId, usuarioId, texto) {
  const result = db
    .prepare(
      `
    INSERT INTO projeto_comentarios (projeto_id, usuario_id, texto)
    VALUES (@projetoId, @usuarioId, @texto)
  `,
    )
    .run({ projetoId, usuarioId, texto });

  return findComment(Number(result.lastInsertRowid));
}

function findComment(commentId) {
  return (
    db
      .prepare(
        `
    SELECT
      pc.id,
      pc.projeto_id,
      pc.usuario_id,
      pc.texto,
      pc.criado_em,
      pc.atualizado_em,
      u.nome AS autor_nome,
      u.tipo AS autor_tipo
    FROM projeto_comentarios pc
    JOIN usuarios u ON u.id = pc.usuario_id
    WHERE pc.id = ?
  `,
      )
      .get(commentId) || null
  );
}

function listComments(projetoId) {
  return db
    .prepare(
      `
    SELECT
      pc.id,
      pc.projeto_id,
      pc.usuario_id,
      pc.texto,
      pc.criado_em,
      pc.atualizado_em,
      u.nome AS autor_nome,
      u.tipo AS autor_tipo
    FROM projeto_comentarios pc
    JOIN usuarios u ON u.id = pc.usuario_id
    WHERE pc.projeto_id = ?
    ORDER BY pc.criado_em DESC, pc.id DESC
  `,
    )
    .all(projetoId);
}

function updateComment(commentId, texto) {
  const result = db
    .prepare(
      `
    UPDATE projeto_comentarios
    SET texto = @texto,
        atualizado_em = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = @commentId
  `,
    )
    .run({ commentId, texto });

  return result.changes > 0 ? findComment(commentId) : null;
}

function removeComment(commentId) {
  const current = findComment(commentId);
  if (!current) return null;
  db.prepare("DELETE FROM projeto_comentarios WHERE id = ?").run(commentId);
  return current;
}

function incrementViews(projetoId) {
  db.prepare(
    `
    INSERT INTO projeto_visualizacoes (projeto_id, total)
    VALUES (?, 1)
    ON CONFLICT(projeto_id) DO UPDATE SET
      total = total + 1,
      atualizado_em = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  `,
  ).run(projetoId);

  return viewCount(projetoId);
}

function viewCount(projetoId) {
  return (
    db
      .prepare(
        `
    SELECT total FROM projeto_visualizacoes WHERE projeto_id = ?
  `,
      )
      .get(projetoId)?.total || 0
  );
}

module.exports = {
  createComment,
  favoriteCount,
  findComment,
  incrementViews,
  isFavorite,
  listComments,
  listFavorites,
  removeComment,
  toggleFavorite,
  updateComment,
  viewCount,
};
