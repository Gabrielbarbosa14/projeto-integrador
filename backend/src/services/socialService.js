const projetoModel = require("../models/projeto");
const usuarioModel = require("../models/usuario");
const colaboradorModel = require("../models/colaborador");
const socialModel = require("../models/social");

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

function validateCommentText(text) {
  if (
    typeof text !== "string" ||
    text.trim().length < 1 ||
    text.trim().length > 1000
  ) {
    throw createError("Comentário deve ter entre 1 e 1000 caracteres.", 400);
  }
  return text.trim();
}

function canAccessProject(project, requesterId) {
  if (!project) return false;
  if (
    project.visibilidade === "publico" &&
    project.estado_moderacao === "aprovado"
  )
    return true;
  if (!requesterId) return false;
  if (project.usuario_id === requesterId) return true;
  if (colaboradorModel.find(project.id, requesterId)) return true;

  const requester = usuarioModel.findById(requesterId);
  if (!requester) return false;
  if (requester.tipo === "administrador") return true;

  if (project.visibilidade === "turma") {
    return Boolean(
      requester.turma &&
      requester.turma === project.turma &&
      ["aluno", "professor"].includes(requester.tipo),
    );
  }

  return false;
}

function findAccessibleProject(projectId, requesterId) {
  const id = requirePositiveInteger(projectId, "ID do projeto");
  const project = projetoModel.findById(id);
  if (!project || !canAccessProject(project, requesterId)) {
    throw createError("Projeto não encontrado.", 404);
  }
  return project;
}

function toggleFavorite(projectId, requesterId) {
  const id = requirePositiveInteger(projectId, "ID do projeto");
  const userId = requirePositiveInteger(requesterId, "ID do usuário");
  findAccessibleProject(id, userId);

  const favoritado = socialModel.toggleFavorite(id, userId);
  return {
    favoritado,
    totalFavoritos: socialModel.favoriteCount(id),
  };
}

function listFavorites(requesterId) {
  const userId = requirePositiveInteger(requesterId, "ID do usuário");
  const projects = socialModel.listFavorites(userId);
  return projects.filter((project) => canAccessProject(project, userId));
}

function getSocialStatus(projectId, requesterId) {
  const id = requirePositiveInteger(projectId, "ID do projeto");
  const project = findAccessibleProject(id, requesterId);

  return {
    projetoId: id,
    favoritado: socialModel.isFavorite(id, requesterId),
    totalFavoritos: socialModel.favoriteCount(id),
    totalVisualizacoes: socialModel.viewCount(id),
    totalComentarios: socialModel.listComments(id).length,
  };
}

function registerView(projectId, requesterId) {
  const project = findAccessibleProject(projectId, requesterId);
  return {
    projetoId: project.id,
    totalVisualizacoes: socialModel.incrementViews(project.id),
  };
}

function listComments(projectId, requesterId) {
  findAccessibleProject(projectId, requesterId);
  const id = requirePositiveInteger(projectId, "ID do projeto");
  return socialModel.listComments(id);
}

function createComment(projectId, requesterId, text) {
  const id = requirePositiveInteger(projectId, "ID do projeto");
  const userId = requirePositiveInteger(requesterId, "ID do usuário");
  const project = findAccessibleProject(id, userId);

  if (
    project.visibilidade === "publico" &&
    project.estado_moderacao !== "aprovado"
  ) {
    throw createError(
      "Comentários são permitidos apenas em projetos aprovados.",
      403,
    );
  }

  return socialModel.createComment(id, userId, validateCommentText(text));
}

function updateComment(commentId, requesterId, text) {
  const id = requirePositiveInteger(commentId, "ID do comentário");
  const userId = requirePositiveInteger(requesterId, "ID do usuário");
  const comment = socialModel.findComment(id);

  if (!comment) throw createError("Comentário não encontrado.", 404);
  if (comment.usuario_id !== userId) {
    throw createError(
      "Você não tem permissão para alterar este comentário.",
      403,
    );
  }

  return socialModel.updateComment(id, validateCommentText(text));
}

function removeComment(commentId, requesterId) {
  const id = requirePositiveInteger(commentId, "ID do comentário");
  const userId = requirePositiveInteger(requesterId, "ID do usuário");
  const comment = socialModel.findComment(id);

  if (!comment) throw createError("Comentário não encontrado.", 404);

  const requester = usuarioModel.findById(userId);
  if (comment.usuario_id !== userId && requester?.tipo !== "administrador") {
    throw createError(
      "Você não tem permissão para remover este comentário.",
      403,
    );
  }

  return socialModel.removeComment(id);
}

module.exports = {
  createComment,
  getSocialStatus,
  listComments,
  listFavorites,
  registerView,
  removeComment,
  toggleFavorite,
  updateComment,
};
