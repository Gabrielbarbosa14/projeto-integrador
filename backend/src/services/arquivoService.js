const fs = require("node:fs");
const path = require("node:path");
const projetoModel = require("../models/projeto");
const colaboradorModel = require("../models/colaborador");
const arquivoModel = require("../models/arquivo");
const { uploadDirectory } = require("../middlewares/uploadMiddleware");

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

function findProject(projectId) {
  const projeto = projetoModel.findById(projectId);
  if (!projeto) {
    throw createError("Projeto não encontrado.", 404);
  }
  return projeto;
}

function canReadProject(projeto, requesterId) {
  return (
    projeto.visibilidade === "publico" || projeto.usuario_id === requesterId
  );
}

function canManageProject(projeto, requesterId) {
  return (
    projeto.usuario_id === requesterId ||
    Boolean(colaboradorModel.find(projeto.id, requesterId))
  );
}

function categorizeFile(file) {
  if (file.mimetype.startsWith("image/")) return "imagem";
  if (file.mimetype.startsWith("video/")) return "video";
  return "documento";
}

function listFiles(projectId, requesterId) {
  const id = requirePositiveInteger(projectId, "ID do projeto");
  const projeto = findProject(id);

  if (!canReadProject(projeto, requesterId)) {
    throw createError("Projeto não encontrado.", 404);
  }

  return arquivoModel.listByProject(id);
}

function saveFiles(projectId, requesterId, files = []) {
  const id = requirePositiveInteger(projectId, "ID do projeto");
  const projeto = findProject(id);

  if (!canManageProject(projeto, requesterId)) {
    throw createError("Você não tem permissão para adicionar arquivos.", 403);
  }

  if (!Array.isArray(files) || files.length === 0) {
    throw createError("Nenhum arquivo foi enviado.", 400);
  }

  return files.map((file) =>
    arquivoModel.create({
      projetoId: id,
      nomeOriginal: file.originalname,
      nomeArmazenado: file.filename,
      tipoMime: file.mimetype,
      tamanho: file.size,
      categoria: categorizeFile(file),
    }),
  );
}

function findDownload(projectId, fileId, requesterId) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const arquivoId = requirePositiveInteger(fileId, "ID do arquivo");
  const projeto = findProject(projetoId);

  if (!canReadProject(projeto, requesterId)) {
    throw createError("Projeto não encontrado.", 404);
  }

  const arquivo = arquivoModel.findById(arquivoId);
  if (!arquivo || arquivo.projeto_id !== projetoId) {
    throw createError("Arquivo não encontrado.", 404);
  }

  const filePath = path.resolve(uploadDirectory, arquivo.nome_armazenado);
  if (!fs.existsSync(filePath)) {
    throw createError("Arquivo não encontrado no armazenamento.", 404);
  }

  return { arquivo, filePath };
}

function removeFile(projectId, fileId, requesterId) {
  const projetoId = requirePositiveInteger(projectId, "ID do projeto");
  const arquivoId = requirePositiveInteger(fileId, "ID do arquivo");
  const projeto = findProject(projetoId);

  if (!canManageProject(projeto, requesterId)) {
    throw createError("Você não tem permissão para remover arquivos.", 403);
  }

  const arquivo = arquivoModel.findById(arquivoId);
  if (!arquivo || arquivo.projeto_id !== projetoId) {
    throw createError("Arquivo não encontrado.", 404);
  }

  const removed = arquivoModel.remove(arquivoId);
  const filePath = path.resolve(uploadDirectory, removed.nome_armazenado);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  return removed;
}

module.exports = { listFiles, removeFile, saveFiles, findDownload };
