const moderacaoService = require("../services/moderacaoService");
const asyncHandler = require("../utils/asyncHandler");

const approve = asyncHandler((req, res) => {
  const projeto = moderacaoService.approveProject(req.params.id, req.user.id);

  res.status(200).json({
    ok: true,
    message: "Projeto aprovado com sucesso.",
    projeto,
  });
});

const reject = asyncHandler((req, res) => {
  const projeto = moderacaoService.rejectProject(
    req.params.id,
    req.user.id,
    req.body?.motivo,
  );

  res.status(200).json({
    ok: true,
    message: "Projeto rejeitado.",
    projeto,
  });
});

const history = asyncHandler((req, res) => {
  const historico = moderacaoService.listModerationHistory(
    req.params.id,
    req.user.id,
  );

  res.status(200).json({
    ok: true,
    historico,
  });
});

module.exports = { approve, history, reject };
