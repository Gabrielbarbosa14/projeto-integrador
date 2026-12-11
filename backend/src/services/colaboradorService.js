const projetoModel = require("../models/projeto");
const usuarioModel = require("../models/usuario");
const colaboradorModel = require("../models/colaborador");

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

function validateRole(value) {
  const role =
    value === undefined || value === null || value === ""
      ? "Integrante"
      : value;

  if (
    typeof role !== "string" ||
    role.trim().length < 2 ||
    role.trim().length > 80
  ) {
    throw createError("Função deve ter entre 2 e 80 caracteres.", 400);
  }

  return role.trim();
}

function findManagedProject(projectId, userId) {
  const projeto = projetoModel.findById(projectId);
  if (!projeto) {
    throw createError("Projeto não encontrado.", 404);
  }

  if (projeto.usuario_id !== userId) {
    throw createError("Somente o autor pode gerenciar os integrantes.", 403);
  }

  return projeto;
}

function listCollaborators(projectId, requesterId) {
  const id = requirePositiveInteger(projectId, "ID do projeto");
  const projeto = projetoModel.findById(id);

  if (!projeto) {
    throw createError("Projeto não encontrado.", 404);
  }

  if (
    projeto.visibilidade !== "publico" &&
    projeto.usuario_id !== requesterId
  ) {
    throw createError("Projeto não encontrado.", 404);
  }

  const owner = usuarioModel.findById(projeto.usuario_id);
  const collaborators = colaboradorModel.list(id);

  return [
    {
      projeto_id: id,
      usuario_id: owner.id,
      funcao: "Autor",
      nome: owner.nome,
      email: owner.email,
      tipo: owner.tipo,
      curso: owner.curso,
      turma: owner.turma,
      matricula: owner.matricula,
    },
    ...collaborators,
  ];
}

function addCollaborator(projectId, requesterId, { usuarioId, funcao } = {}) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const ownerId = requirePositiveInteger(requesterId, "ID do usuário");
  findManagedProject(projetoId, ownerId);

  const colaboradorId = requirePositiveInteger(usuarioId, "ID do colaborador");
  if (!usuarioModel.findById(colaboradorId)) {
    throw createError("Usuário colaborador não encontrado.", 404);
  }

  const projeto = projetoModel.findById(projetoId);
  if (colaboradorId === projeto.usuario_id) {
    throw createError("O autor já é integrante principal do projeto.", 409);
  }

  if (colaboradorModel.find(projetoId, colaboradorId)) {
    throw createError("Usuário já é colaborador deste projeto.", 409);
  }

  try {
    return colaboradorModel.add({
      projetoId,
      usuarioId: colaboradorId,
      funcao: validateRole(funcao),
    });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_PRIMARYKEY") {
      throw createError("Usuário já é colaborador deste projeto.", 409);
    }
    throw error;
  }
}

function updateCollaborator(
  projectId,
  requesterId,
  collaboratorId,
  { funcao } = {},
) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const ownerId = requirePositiveInteger(requesterId, "ID do usuário");
  const usuarioId = requirePositiveInteger(collaboratorId, "ID do colaborador");
  findManagedProject(projetoId, ownerId);

  const collaborator = colaboradorModel.find(projetoId, usuarioId);
  if (!collaborator) {
    throw createError("Colaborador não encontrado.", 404);
  }

  return colaboradorModel.update(projetoId, usuarioId, validateRole(funcao));
}

function removeCollaborator(projectId, requesterId, collaboratorId) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const ownerId = requirePositiveInteger(requesterId, "ID do usuário");
  const usuarioId = requirePositiveInteger(collaboratorId, "ID do colaborador");
  findManagedProject(projetoId, ownerId);

  const removed = colaboradorModel.remove(projetoId, usuarioId);
  if (!removed) {
    throw createError("Colaborador não encontrado.", 404);
  }

  return removed;
}

module.exports = {
  addCollaborator,
  listCollaborators,
  removeCollaborator,
  updateCollaborator,
};
