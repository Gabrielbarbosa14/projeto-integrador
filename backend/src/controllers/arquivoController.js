const arquivoService = require("../services/arquivoService");
const asyncHandler = require("../utils/asyncHandler");

const list = asyncHandler((req, res) => {
  res.status(200).json({
    ok: true,
    arquivos: arquivoService.listFiles(req.params.id, req.user?.id),
  });
});

const upload = asyncHandler((req, res) => {
  const arquivos = arquivoService.saveFiles(
    req.params.id,
    req.user.id,
    req.files || [],
  );

  res.status(201).json({
    ok: true,
    message: "Arquivos enviados com sucesso.",
    arquivos,
  });
});

const download = asyncHandler((req, res, next) => {
  const { arquivo, filePath } = arquivoService.findDownload(
    req.params.id,
    req.params.arquivoId,
    req.user?.id,
  );

  res.download(filePath, arquivo.nome_original, (error) => {
    if (error && !res.headersSent) {
      next(error);
    }
  });
});

const remove = asyncHandler((req, res) => {
  const arquivo = arquivoService.removeFile(
    req.params.id,
    req.params.arquivoId,
    req.user.id,
  );

  res.status(200).json({
    ok: true,
    message: "Arquivo removido com sucesso.",
    arquivo,
  });
});

module.exports = { download, list, remove, upload };
