const socialService = require("../services/socialService");
const asyncHandler = require("../utils/asyncHandler");

const toggleFavorite = asyncHandler((req, res) => {
  res.status(200).json({
    ok: true,
    favorito: socialService.toggleFavorite(req.params.id, req.user.id),
  });
});

const listFavorites = asyncHandler((req, res) => {
  res.status(200).json({
    ok: true,
    projetos: socialService.listFavorites(req.user.id),
  });
});

const status = asyncHandler((req, res) => {
  res.status(200).json({
    ok: true,
    social: socialService.getSocialStatus(req.params.id, req.user?.id),
  });
});

const registerView = asyncHandler((req, res) => {
  res.status(200).json({
    ok: true,
    visualizacao: socialService.registerView(req.params.id, req.user?.id),
  });
});

const listComments = asyncHandler((req, res) => {
  res.status(200).json({
    ok: true,
    comentarios: socialService.listComments(req.params.id, req.user?.id),
  });
});

const createComment = asyncHandler((req, res) => {
  const comentario = socialService.createComment(
    req.params.id,
    req.user.id,
    req.body?.texto,
  );

  res.status(201).json({
    ok: true,
    message: "Comentário publicado com sucesso.",
    comentario,
  });
});

const updateComment = asyncHandler((req, res) => {
  const comentario = socialService.updateComment(
    req.params.comentarioId,
    req.user.id,
    req.body?.texto,
  );

  res.status(200).json({
    ok: true,
    message: "Comentário atualizado com sucesso.",
    comentario,
  });
});

const removeComment = asyncHandler((req, res) => {
  const comentario = socialService.removeComment(
    req.params.comentarioId,
    req.user.id,
  );

  res.status(200).json({
    ok: true,
    message: "Comentário removido com sucesso.",
    comentario,
  });
});

module.exports = {
  createComment,
  listComments,
  listFavorites,
  registerView,
  removeComment,
  status,
  toggleFavorite,
  updateComment,
};
