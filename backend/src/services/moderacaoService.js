const projetoModel = require("../models/projeto");
const usuarioModel = require("../models/usuario");
const moderacaoModel = require("../models/moderacao");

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

function findModerationAllowedProject(projectId, moderatorId) {
  const projeto = projetoModel.findById(projectId);
  if (!projeto) {
    throw createError("Projeto não encontrado.", 404);
  }

  const moderador = usuarioModel.findById(moderatorId);
  if (!moderador) {
    throw createError("Moderador não encontrado.", 404);
  }

  const isAdministrator = moderador.tipo === "administrador";
  const isClassTeacher =
    moderador.tipo === "professor" &&
    Boolean(moderador.turma) &&
    moderador.turma === projeto.turma;

  if (!isAdministrator && !isClassTeacher) {
    throw createError("Você não tem permissão para moderar este projeto.", 403);
  }

  return projeto;
}

function approveProject(projectId, moderatorId) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const moderadorId = requirePositiveInteger(moderatorId, "ID do moderador");
  const projeto = findModerationAllowedProject(projetoId, moderadorId);

  if (projeto.estado_moderacao === "aprovado") {
    throw createError("Este projeto já está aprovado.", 409);
  }

  if (!["pendente", "rejeitado"].includes(projeto.estado_moderacao)) {
    throw createError("Este projeto não pode ser aprovado neste estado.", 409);
  }

  return moderacaoModel.decide({
    projetoId,
    moderadorId,
    decisao: "aprovado",
    motivo: null,
  });
}

function rejectProject(projectId, moderatorId, motivo) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const moderadorId = requirePositiveInteger(moderatorId, "ID do moderador");
  const projeto = findModerationAllowedProject(projetoId, moderadorId);

  if (
    typeof motivo !== "string" ||
    motivo.trim().length < 10 ||
    motivo.trim().length > 1000
  ) {
    throw createError(
      "Motivo da rejeição deve ter entre 10 e 1000 caracteres.",
      400,
    );
  }

  if (!["pendente", "rejeitado"].includes(projeto.estado_moderacao)) {
    throw createError("Este projeto não pode ser rejeitado neste estado.", 409);
  }

  return moderacaoModel.decide({
    projetoId,
    moderadorId,
    decisao: "rejeitado",
    motivo: motivo.trim(),
  });
}

function listModerationHistory(projectId, requesterId) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const projeto = projetoModel.findById(projetoId);
  if (!projeto) {
    throw createError("Projeto não encontrado.", 404);
  }

  const requester = usuarioModel.findById(requesterId);
  if (
    projeto.usuario_id !== requesterId &&
    requester?.tipo !== "administrador"
  ) {
    throw createError(
      "Você não tem permissão para consultar esta moderação.",
      403,
    );
  }

  return moderacaoModel.listHistory(projetoId);
}

module.exports = {
  approveProject,
  listModerationHistory,
  rejectProject,
};
