const db = require("../config/database");

const projectFields = `
  id,
  usuario_id,
  nome,
  descricao,
  tecnologias,
  github_url,
  demo_url,
  curso,
  turma,
  tema,
  ano,
  professor_responsavel,
  estado_moderacao,
  moderado_por,
  moderado_em,
  motivo_rejeicao,
  status,
  visibilidade,
  criado_em,
  atualizado_em
`;

const findByIdQuery = db.prepare(`
  SELECT ${projectFields}
  FROM projetos
  WHERE id = ?
`);

const createProject = db.prepare(`
  INSERT INTO projetos (
    usuario_id,
    nome,
    descricao,
    tecnologias,
    github_url,
    demo_url,
    curso,
    turma,
    tema,
    ano,
    professor_responsavel,
    estado_moderacao,
    moderado_por,
    moderado_em,
    motivo_rejeicao,
    status,
    visibilidade
  )
  VALUES (
    @usuarioId,
    @nome,
    @descricao,
    @tecnologias,
    @githubUrl,
    @demoUrl,
    @curso,
    @turma,
    @tema,
    @ano,
    @professorResponsavel,
    @estadoModeracao,
    @moderadoPor,
    @moderadoEm,
    @motivoRejeicao,
    @status,
    @visibilidade
  )
`);

const updateProject = db.prepare(`
  UPDATE projetos
  SET nome = @nome,
      descricao = @descricao,
      tecnologias = @tecnologias,
      github_url = @githubUrl,
      demo_url = @demoUrl,
      curso = @curso,
      turma = @turma,
      tema = @tema,
      ano = @ano,
      professor_responsavel = @professorResponsavel,
      estado_moderacao = @estadoModeracao,
      moderado_por = @moderadoPor,
      moderado_em = @moderadoEm,
      motivo_rejeicao = @motivoRejeicao,
      status = @status,
      visibilidade = @visibilidade,
      atualizado_em = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE id = @id
`);

function mapProject(row) {
  if (!row) {
    return null;
  }

  return {
    ...row,
    tecnologias: JSON.parse(row.tecnologias),
  };
}

function findById(id) {
  return mapProject(findByIdQuery.get(id));
}

function list({ usuarioId, visibilidade } = {}) {
  const filters = [];
  const parameters = {};

  if (usuarioId !== undefined) {
    filters.push("usuario_id = @usuarioId");
    parameters.usuarioId = usuarioId;
  }

  if (visibilidade !== undefined) {
    filters.push("visibilidade = @visibilidade");
    parameters.visibilidade = visibilidade;

    if (visibilidade === "publico") {
      filters.push("estado_moderacao = 'aprovado'");
    }
  }

  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `
      SELECT ${projectFields}
      FROM projetos
      ${whereClause}
      ORDER BY criado_em DESC, id DESC
    `,
    )
    .all(parameters);

  return rows.map(mapProject);
}

function create({
  usuarioId,
  nome,
  descricao,
  tecnologias = [],
  githubUrl = null,
  demoUrl = null,
  curso = null,
  turma = null,
  tema = null,
  ano = null,
  professorResponsavel = null,
  estadoModeracao = "aprovado",
  moderadoPor = null,
  moderadoEm = null,
  motivoRejeicao = null,
  status = "ativo",
  visibilidade = "publico",
}) {
  const result = createProject.run({
    usuarioId,
    nome: nome.trim(),
    descricao: descricao.trim(),
    tecnologias: JSON.stringify(tecnologias),
    githubUrl,
    demoUrl,
    curso,
    turma,
    tema,
    ano,
    professorResponsavel,
    estadoModeracao,
    moderadoPor,
    moderadoEm,
    motivoRejeicao,
    status,
    visibilidade,
  });

  return findById(Number(result.lastInsertRowid));
}

function update(id, changes) {
  const currentProject = findById(id);
  if (!currentProject) {
    return null;
  }

  updateProject.run({
    id,
    nome:
      changes.nome === undefined ? currentProject.nome : changes.nome.trim(),
    descricao:
      changes.descricao === undefined
        ? currentProject.descricao
        : changes.descricao.trim(),
    tecnologias:
      changes.tecnologias === undefined
        ? JSON.stringify(currentProject.tecnologias)
        : JSON.stringify(changes.tecnologias),
    githubUrl:
      changes.githubUrl === undefined
        ? currentProject.github_url
        : changes.githubUrl,
    demoUrl:
      changes.demoUrl === undefined ? currentProject.demo_url : changes.demoUrl,
    curso: changes.curso === undefined ? currentProject.curso : changes.curso,
    turma: changes.turma === undefined ? currentProject.turma : changes.turma,
    tema: changes.tema === undefined ? currentProject.tema : changes.tema,
    ano: changes.ano === undefined ? currentProject.ano : changes.ano,
    professorResponsavel:
      changes.professorResponsavel === undefined
        ? currentProject.professor_responsavel
        : changes.professorResponsavel,
    estadoModeracao:
      changes.estadoModeracao === undefined
        ? currentProject.estado_moderacao
        : changes.estadoModeracao,
    moderadoPor:
      changes.moderadoPor === undefined
        ? currentProject.moderado_por
        : changes.moderadoPor,
    moderadoEm:
      changes.moderadoEm === undefined
        ? currentProject.moderado_em
        : changes.moderadoEm,
    motivoRejeicao:
      changes.motivoRejeicao === undefined
        ? currentProject.motivo_rejeicao
        : changes.motivoRejeicao,
    status:
      changes.status === undefined ? currentProject.status : changes.status,
    visibilidade:
      changes.visibilidade === undefined
        ? currentProject.visibilidade
        : changes.visibilidade,
  });

  return findById(id);
}

function remove(id) {
  const currentProject = findById(id);
  if (!currentProject) {
    return null;
  }

  db.prepare("DELETE FROM projetos WHERE id = ?").run(id);
  return currentProject;
}

function search({
  visibilidade,
  search,
  curso,
  turma,
  tema,
  tecnologia,
  autor,
  ano,
  order = "recentes",
  page = 1,
  limit = 12,
} = {}) {
  const filters = [];
  const parameters = {};

  if (visibilidade !== undefined) {
    filters.push("p.visibilidade = @visibilidade");
    parameters.visibilidade = visibilidade;

    if (visibilidade === "publico") {
      filters.push("p.estado_moderacao = 'aprovado'");
    }
  }
  if (curso) {
    filters.push("p.curso LIKE @curso");
    parameters.curso = `%${curso}%`;
  }
  if (turma) {
    filters.push("p.turma LIKE @turma");
    parameters.turma = `%${turma}%`;
  }
  if (tema) {
    filters.push("p.tema LIKE @tema");
    parameters.tema = `%${tema}%`;
  }
  if (ano !== undefined) {
    filters.push("p.ano = @ano");
    parameters.ano = ano;
  }
  if (tecnologia) {
    filters.push("p.tecnologias LIKE @tecnologia");
    parameters.tecnologia = `%${tecnologia}%`;
  }
  if (autor) {
    filters.push("u.nome LIKE @autor");
    parameters.autor = `%${autor}%`;
  }
  if (search) {
    filters.push(`(
      p.nome LIKE @search OR
      p.descricao LIKE @search OR
      p.tema LIKE @search OR
      p.curso LIKE @search OR
      p.turma LIKE @search OR
      p.tecnologias LIKE @search OR
      u.nome LIKE @search
    )`);
    parameters.search = `%${search}%`;
  }

  const whereClause = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const orderClause =
    order === "nome"
      ? "ORDER BY p.nome COLLATE NOCASE ASC, p.id ASC"
      : "ORDER BY p.criado_em DESC, p.id DESC";

  const countRow = db
    .prepare(
      `
    SELECT COUNT(*) AS total
    FROM projetos p
    JOIN usuarios u ON u.id = p.usuario_id
    ${whereClause}
  `,
    )
    .get(parameters);

  parameters.offset = (page - 1) * limit;
  parameters.limit = limit;

  const rows = db
    .prepare(
      `
    SELECT
      p.id,
      p.usuario_id,
      p.nome,
      p.descricao,
      p.tecnologias,
      p.github_url,
      p.demo_url,
      p.curso,
      p.turma,
      p.tema,
      p.ano,
      p.professor_responsavel,
      p.estado_moderacao,
      p.moderado_por,
      p.moderado_em,
      p.motivo_rejeicao,
      p.status,
      p.visibilidade,
      p.criado_em,
      p.atualizado_em,
      u.nome AS autor_nome
    FROM projetos p
    JOIN usuarios u ON u.id = p.usuario_id
    ${whereClause}
    ${orderClause}
    LIMIT @limit OFFSET @offset
  `,
    )
    .all(parameters);

  return {
    projetos: rows.map((row) => ({
      ...mapProject(row),
      autor_nome: row.autor_nome,
    })),
    total: countRow.total,
  };
}

module.exports = {
  create,
  findById,
  list,
  remove,
  search,
  update,
};
