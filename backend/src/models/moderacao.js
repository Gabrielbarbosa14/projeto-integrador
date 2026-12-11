const db = require("../config/database");

const setDecision = db.prepare(`
  UPDATE projetos
  SET estado_moderacao = @decisao,
      moderado_por = @moderadorId,
      moderado_em = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
      motivo_rejeicao = @motivo,
      atualizado_em = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = @projetoId
`);

const addHistory = db.prepare(`
  INSERT INTO projeto_moderacao (
    projeto_id,
    moderador_id,
    decisao,
    motivo
  )
  VALUES (
    @projetoId,
    @moderadorId,
    @decisao,
    @motivo
  )
`);

function decide({ projetoId, moderadorId, decisao, motivo = null }) {
  const transaction = db.transaction(() => {
    setDecision.run({ projetoId, moderadorId, decisao, motivo });
    addHistory.run({ projetoId, moderadorId, decisao, motivo });
  });
  transaction();

  return db.prepare("SELECT * FROM projetos WHERE id = ?").get(projetoId);
}

function listHistory(projetoId) {
  return db
    .prepare(
      `
    SELECT
      pm.id,
      pm.projeto_id,
      pm.moderador_id,
      pm.decisao,
      pm.motivo,
      pm.criado_em,
      u.nome AS moderador_nome
    FROM projeto_moderacao pm
    JOIN usuarios u ON u.id = pm.moderador_id
    WHERE pm.projeto_id = ?
    ORDER BY pm.criado_em DESC, pm.id DESC
  `,
    )
    .all(projetoId);
}

module.exports = { decide, listHistory };
