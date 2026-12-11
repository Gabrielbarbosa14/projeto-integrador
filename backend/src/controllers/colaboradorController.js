const colaboradorService = require("../services/colaboradorService");
const asyncHandler = require("../utils/asyncHandler");

const list = asyncHandler((req, res) => {
  res.status(200).json({
    ok: true,
    integrantes: colaboradorService.listCollaborators(
      req.params.id,
      req.user?.id,
    ),
  });
});

const add = asyncHandler((req, res) => {
  const colaborador = colaboradorService.addCollaborator(
    req.params.id,
    req.user.id,
    req.body || {},
  );

  res.status(201).json({
    ok: true,
    message: "Colaborador adicionado com sucesso.",
    colaborador,
  });
});

const update = asyncHandler((req, res) => {
  const colaborador = colaboradorService.updateCollaborator(
    req.params.id,
    req.user.id,
    req.params.usuarioId,
    req.body || {},
  );

  res.status(200).json({
    ok: true,
    message: "Função do colaborador atualizada.",
    colaborador,
  });
});

const remove = asyncHandler((req, res) => {
  const colaborador = colaboradorService.removeCollaborator(
    req.params.id,
    req.user.id,
    req.params.usuarioId,
  );

  res.status(200).json({
    ok: true,
    message: "Colaborador removido do projeto.",
    colaborador,
  });
});

module.exports = { add, list, remove, update };
