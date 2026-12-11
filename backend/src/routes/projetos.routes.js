const express = require("express");
const projetoController = require("../controllers/projetoController");
const authMiddleware = require("../middlewares/authMiddleware");
const colaboradorController = require("../controllers/colaboradorController");
const arquivoController = require("../controllers/arquivoController");
const moderacaoController = require("../controllers/moderacaoController");
const socialController = require("../controllers/socialController");
const { upload } = require("../middlewares/uploadMiddleware");

const router = express.Router();

router.get("/", projetoController.listPublic);
router.get("/me", authMiddleware, projetoController.listMine);
router.get("/:id", authMiddleware.optional, projetoController.findById);
router.post("/", authMiddleware, projetoController.create);
router.put("/:id", authMiddleware, projetoController.update);
router.delete("/:id", authMiddleware, projetoController.remove);

router.get(
  "/:id/colaboradores",
  authMiddleware.optional,
  colaboradorController.list,
);
router.post("/:id/colaboradores", authMiddleware, colaboradorController.add);
router.put(
  "/:id/colaboradores/:usuarioId",
  authMiddleware,
  colaboradorController.update,
);
router.delete(
  "/:id/colaboradores/:usuarioId",
  authMiddleware,
  colaboradorController.remove,
);

router.get("/:id/arquivos", authMiddleware.optional, arquivoController.list);
router.post(
  "/:id/arquivos",
  authMiddleware,
  upload.array("arquivos", 20),
  arquivoController.upload,
);
router.get(
  "/:id/arquivos/:arquivoId/download",
  authMiddleware.optional,
  arquivoController.download,
);
router.delete(
  "/:id/arquivos/:arquivoId",
  authMiddleware,
  arquivoController.remove,
);

router.post(
  "/:id/moderar/aprovar",
  authMiddleware,
  moderacaoController.approve,
);
router.post(
  "/:id/moderar/rejeitar",
  authMiddleware,
  moderacaoController.reject,
);
router.get(
  "/:id/moderar/historico",
  authMiddleware,
  moderacaoController.history,
);

router.post("/:id/favorito", authMiddleware, socialController.toggleFavorite);
router.get("/favoritos/me", authMiddleware, socialController.listFavorites);
router.get("/:id/social", authMiddleware.optional, socialController.status);
router.post(
  "/:id/visualizacao",
  authMiddleware.optional,
  socialController.registerView,
);
router.get(
  "/:id/comentarios",
  authMiddleware.optional,
  socialController.listComments,
);
router.post("/:id/comentarios", authMiddleware, socialController.createComment);
router.put(
  "/comentarios/:comentarioId",
  authMiddleware,
  socialController.updateComment,
);
router.delete(
  "/comentarios/:comentarioId",
  authMiddleware,
  socialController.removeComment,
);

module.exports = router;
