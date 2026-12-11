const projetoModel = require("../models/projeto");
const usuarioModel = require("../models/usuario");
const colaboradorModel = require("../models/colaborador");

const VISIBILITIES = new Set(["publico", "turma", "privado"]);
const MAX_TECHNOLOGIES = 30;

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function requirePositiveInteger(value, fieldName) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number <= 0) {
    throw createError(`${fieldName} inválido.`, 400);
  }

  return number;
}

function validateText(value, fieldName, { min = 1, max }) {
  if (
    typeof value !== "string" ||
    value.trim().length < min ||
    value.trim().length > max
  ) {
    throw createError(
      `${fieldName} deve ter entre ${min} e ${max} caracteres.`,
      400,
    );
  }

  return value.trim();
}

function validateUrl(value, fieldName) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.length > 2048) {
    throw createError(`${fieldName} inválido.`, 400);
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw createError(`${fieldName} deve ser uma URL válida.`, 400);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw createError(`${fieldName} deve usar HTTP ou HTTPS.`, 400);
  }

  return url.toString();
}

function validateTechnologies(value) {
  if (!Array.isArray(value) || value.length > MAX_TECHNOLOGIES) {
    throw createError(
      `Informe até ${MAX_TECHNOLOGIES} tecnologias em uma lista.`,
      400,
    );
  }

  return value.map((technology) =>
    validateText(technology, "Cada tecnologia", { max: 50 }),
  );
}

function validateVisibility(value) {
  if (!VISIBILITIES.has(value)) {
    throw createError("Visibilidade deve ser publico, turma ou privado.", 400);
  }

  return value;
}

function listPublicProjects(filters = {}) {
  if (Object.keys(filters).length === 0) {
    return projetoModel.list({ visibilidade: "publico" });
  }

  const page =
    filters.page === undefined
      ? 1
      : requirePositiveInteger(filters.page, "Página");
  const limitValue =
    filters.limit === undefined
      ? 12
      : requirePositiveInteger(filters.limit, "Limite");

  if (limitValue > 100) {
    throw createError("Limite máximo permitido é 100.", 400);
  }

  const order = filters.order === undefined ? "recentes" : filters.order;
  if (!["recentes", "nome"].includes(order)) {
    throw createError("Ordenação deve ser recentes ou nome.", 400);
  }

  let ano;
  if (filters.ano !== undefined) {
    ano = validateYear(filters.ano);
  }

  const result = projetoModel.search({
    visibilidade: "publico",
    search: validateSearch(filters.search),
    curso: validateSearch(filters.curso),
    turma: validateSearch(filters.turma),
    tema: validateSearch(filters.tema),
    tecnologia: validateSearch(filters.tecnologia),
    autor: validateSearch(filters.autor),
    ano,
    order,
    page,
    limit: limitValue,
  });

  const totalPages = Math.ceil(result.total / limitValue);

  return {
    projetos: result.projetos,
    paginacao: {
      pagina: page,
      limite: limitValue,
      total: result.total,
      totalPaginas: totalPages,
    },
  };
}

function findPublicProjectById(id) {
  const projectId = requirePositiveInteger(id, "ID do projeto");
  const project = projetoModel.findById(projectId);

  if (
    !project ||
    project.visibilidade !== "publico" ||
    project.estado_moderacao !== "aprovado"
  ) {
    throw createError("Projeto não encontrado.", 404);
  }

  return project;
}

function findProjectByIdForUser(id, userId) {
  const projectId = requirePositiveInteger(id, "ID do projeto");
  const project = projetoModel.findById(projectId);

  if (!project) {
    throw createError("Projeto não encontrado.", 404);
  }

  if (project.visibilidade !== "publico" && project.usuario_id !== userId) {
    throw createError("Projeto não encontrado.", 404);
  }

  return project;
}

function listUserProjects(userId) {
  const ownerId = requirePositiveInteger(userId, "ID do usuário");
  const ownedProjects = projetoModel.list({ usuarioId: ownerId });
  const collaborationIds = colaboradorModel.listProjectsByUser(ownerId);

  const combined = new Map();
  for (const project of ownedProjects) {
    combined.set(project.id, project);
  }

  for (const projectId of collaborationIds) {
    const project = projetoModel.findById(projectId);
    if (project) {
      combined.set(project.id, project);
    }
  }

  return [...combined.values()].sort((a, b) =>
    b.criado_em.localeCompare(a.criado_em),
  );
}

function createProject({
  usuarioId,
  nome,
  descricao,
  tecnologias = [],
  githubUrl,
  demoUrl,
  curso,
  turma,
  tema,
  ano,
  professorResponsavel,
  visibilidade = "publico",
} = {}) {
  const ownerId = requirePositiveInteger(usuarioId, "ID do usuário");
  if (!usuarioModel.findById(ownerId)) {
    throw createError("Usuário não encontrado.", 404);
  }

  const normalizedVisibility = validateVisibility(visibilidade);
  const estadoModeracao =
    normalizedVisibility === "publico" ? "pendente" : "aprovado";

  return projetoModel.create({
    usuarioId: ownerId,
    nome: validateText(nome, "Nome", { max: 150 }),
    descricao: validateText(descricao, "Descrição", { max: 10000 }),
    tecnologias: validateTechnologies(tecnologias),
    githubUrl: validateUrl(githubUrl, "Link do GitHub"),
    demoUrl: validateUrl(demoUrl, "Link da demonstração"),
    curso: validateOptionalText(curso, "Curso", 150),
    turma: validateOptionalText(turma, "Turma", 50),
    tema: validateOptionalText(tema, "Tema", 150),
    ano: validateYear(ano),
    professorResponsavel: validateOptionalText(
      professorResponsavel,
      "Professor responsável",
      100,
    ),
    visibilidade: normalizedVisibility,
    estadoModeracao,
  });
}

function updateProject(id, userId, changes = {}) {
  const projectId = requirePositiveInteger(id, "ID do projeto");
  const ownerId = requirePositiveInteger(userId, "ID do usuário");
  const project = projetoModel.findById(projectId);

  if (!project) {
    throw createError("Projeto não encontrado.", 404);
  }

  if (project.usuario_id !== ownerId) {
    throw createError("Você não tem permissão para alterar este projeto.", 403);
  }

  const allowedFields = new Set([
    "nome",
    "descricao",
    "tecnologias",
    "githubUrl",
    "demoUrl",
    "curso",
    "turma",
    "tema",
    "ano",
    "professorResponsavel",
    "status",
    "visibilidade",
  ]);
  if (Object.keys(changes).some((field) => !allowedFields.has(field))) {
    throw createError("A atualização contém campos não permitidos.", 400);
  }

  const validatedChanges = {};
  if (changes.nome !== undefined) {
    validatedChanges.nome = validateText(changes.nome, "Nome", { max: 150 });
  }
  if (changes.descricao !== undefined) {
    validatedChanges.descricao = validateText(changes.descricao, "Descrição", {
      max: 10000,
    });
  }
  if (changes.tecnologias !== undefined) {
    validatedChanges.tecnologias = validateTechnologies(changes.tecnologias);
  }
  if (changes.githubUrl !== undefined) {
    validatedChanges.githubUrl = validateUrl(
      changes.githubUrl,
      "Link do GitHub",
    );
  }
  if (changes.demoUrl !== undefined) {
    validatedChanges.demoUrl = validateUrl(
      changes.demoUrl,
      "Link da demonstração",
    );
  }
  if (changes.status !== undefined) {
    validatedChanges.status = validateText(changes.status, "Status", {
      max: 50,
    });
  }
  if (changes.visibilidade !== undefined) {
    validatedChanges.visibilidade = validateVisibility(changes.visibilidade);
  }
  if (changes.curso !== undefined) {
    validatedChanges.curso = validateOptionalText(changes.curso, "Curso", 150);
  }
  if (changes.turma !== undefined) {
    validatedChanges.turma = validateOptionalText(changes.turma, "Turma", 50);
  }
  if (changes.tema !== undefined) {
    validatedChanges.tema = validateOptionalText(changes.tema, "Tema", 150);
  }
  if (changes.ano !== undefined) {
    validatedChanges.ano = validateYear(changes.ano);
  }
  if (changes.professorResponsavel !== undefined) {
    validatedChanges.professorResponsavel = validateOptionalText(
      changes.professorResponsavel,
      "Professor responsável",
      100,
    );
  }

  if (Object.keys(validatedChanges).length === 0) {
    throw createError(
      "Informe ao menos um campo permitido para atualizar.",
      400,
    );
  }

  return projetoModel.update(projectId, validatedChanges);
}

function removeProject(id, userId) {
  const projectId = requirePositiveInteger(id, "ID do projeto");
  const ownerId = requirePositiveInteger(userId, "ID do usuário");
  const project = projetoModel.findById(projectId);

  if (!project) {
    throw createError("Projeto não encontrado.", 404);
  }

  if (project.usuario_id !== ownerId) {
    throw createError("Você não tem permissão para remover este projeto.", 403);
  }

  return projetoModel.remove(projectId);
}

function validateOptionalText(value, fieldName, max) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.trim().length > max) {
    throw createError(
      `${fieldName} deve ter no máximo ${max} caracteres.`,
      400,
    );
  }

  return value.trim();
}

function validateYear(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const year = Number(value);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw createError("Ano deve ser um número entre 2000 e 2100.", 400);
  }

  return year;
}

function validateSearch(value) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }

  if (typeof value !== "string" || value.trim().length > 150) {
    throw createError(
      "Filtro de pesquisa deve ter no máximo 150 caracteres.",
      400,
    );
  }

  return value.trim();
}

function canUserAccessProject(project, requesterId) {
  if (!project) {
    return false;
  }

  if (project.visibilidade === "publico") {
    return true;
  }

  if (!requesterId) {
    return false;
  }

  if (project.usuario_id === requesterId) {
    return true;
  }

  if (colaboradorModel.find(project.id, requesterId)) {
    return true;
  }

  const requester = usuarioModel.findById(requesterId);
  if (!requester) {
    return false;
  }

  if (requester.tipo === "administrador") {
    return true;
  }

  if (project.visibilidade === "turma") {
    if (requester.tipo === "professor") {
      return Boolean(requester.turma && requester.turma === project.turma);
    }

    if (requester.tipo === "aluno") {
      return Boolean(requester.turma && requester.turma === project.turma);
    }
  }

  return false;
}

module.exports = {
  createProject,
  findProjectByIdForUser,
  findPublicProjectById,
  listPublicProjects,
  listUserProjects,
  removeProject,
  updateProject,
  canUserAccessProject,
};
