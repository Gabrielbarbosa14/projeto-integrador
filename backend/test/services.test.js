const assert = require("node:assert/strict");
const { after, test } = require("node:test");

process.env.DB_PATH = ":memory:";
process.env.JWT_SECRET = "test-secret-with-at-least-thirty-two-bytes";

const db = require("../src/config/database");
const authService = require("../src/services/authService");
const projetoService = require("../src/services/projetoService");
const usuarioModel = require("../src/models/usuario");
const authMiddleware = require("../src/middlewares/authMiddleware");
const colaboradorService = require("../src/services/colaboradorService");
const arquivoService = require("../src/services/arquivoService");
const colaboradorModel = require("../src/models/colaborador");
const moderacaoService = require("../src/services/moderacaoService");
const socialService = require("../src/services/socialService");

after(() => {
  db.close();
});

test("cadastra, autentica e emite um token aceito pelo middleware", async () => {
  const registration = await authService.register({
    nome: "Aluna Senac",
    email: "  ALUNA@EXEMPLO.COM ",
    senha: "senha-segura-123",
  });

  assert.equal(registration.user.email, "aluna@exemplo.com");
  assert.equal("senha_hash" in registration.user, false);
  assert.equal(
    usuarioModel
      .findByEmail("aluna@exemplo.com")
      .senha_hash.includes("senha-segura-123"),
    false,
  );
  assert.match(
    usuarioModel.findByEmail("aluna@exemplo.com").senha_hash,
    /^scrypt\$/,
  );

  const req = { headers: { authorization: `Bearer ${registration.token}` } };
  let authError;
  authMiddleware(req, {}, (error) => {
    authError = error;
  });
  assert.equal(authError, undefined);
  assert.equal(req.user.id, registration.user.id);

  const login = await authService.login({
    email: "ALUNA@EXEMPLO.COM",
    senha: "senha-segura-123",
  });
  assert.equal(login.user.id, registration.user.id);
  assert.equal("senha_hash" in login.user, false);
  assert.equal(login.token.split(".").length, 3);

  await assert.rejects(
    authService.register({
      nome: "Outra aluna",
      email: "aluna@exemplo.com",
      senha: "outra-senha-segura",
    }),
    { statusCode: 409 },
  );
  await assert.rejects(
    authService.login({ email: "aluna@exemplo.com", senha: "senha-incorreta" }),
    { statusCode: 401 },
  );
  await assert.rejects(
    authService.register({
      nome: "A",
      email: "nao-e-email",
      senha: "curta",
    }),
    { statusCode: 400 },
  );
});

test("aplica regras de visibilidade e propriedade aos projetos", () => {
  const owner = usuarioModel.create({
    nome: "Dono do Projeto",
    email: "dono@exemplo.com",
    senhaHash: "hash-dono",
  });
  const otherUser = usuarioModel.create({
    nome: "Outro Aluno",
    email: "outro@exemplo.com",
    senhaHash: "hash-outro",
  });
  const collaborator = usuarioModel.create({
    nome: "Integrante do Projeto",
    email: "integrante@exemplo.com",
    senhaHash: "hash-integrante",
  });
  const sameClassStudent = usuarioModel.create({
    nome: "Aluna da Mesma Turma",
    email: "mesmaturma@exemplo.com",
    senhaHash: "hash-mesma-turma",
    tipo: "aluno",
    turma: "TI-2026",
  });
  const otherClassStudent = usuarioModel.create({
    nome: "Aluna de Outra Turma",
    email: "outraturma@exemplo.com",
    senhaHash: "hash-outra-turma",
    tipo: "aluno",
    turma: "DS-2026",
  });
  const teacher = usuarioModel.create({
    nome: "Professor da Turma",
    email: "professor@exemplo.com",
    senhaHash: "hash-professor",
    tipo: "professor",
    turma: "TI-2026",
  });
  const administrator = usuarioModel.create({
    nome: "Administrador",
    email: "administrador-sete@exemplo.com",
    senhaHash: "hash-administrador",
    tipo: "administrador",
  });

  const publicProject = projetoService.createProject({
    usuarioId: owner.id,
    nome: "Projeto Público",
    descricao: "Projeto visível para a comunidade.",
    tecnologias: ["Node.js", "SQLite"],
    githubUrl: "https://github.com/senac/projeto",
    curso: "Técnico em Informática para Internet",
    turma: "TI-2026",
    tema: "Acessibilidade",
    ano: 2026,
    professorResponsavel: "Professor(a) Senac",
  });
  const privateProject = projetoService.createProject({
    usuarioId: owner.id,
    nome: "Projeto Privado",
    descricao: "Rascunho do grupo.",
    visibilidade: "privado",
  });
  const classProject = projetoService.createProject({
    usuarioId: owner.id,
    nome: "Projeto da Turma",
    descricao: "Projeto exclusivo da turma.",
    tecnologias: ["React"],
    turma: "TI-2026",
    visibilidade: "turma",
  });

  moderacaoService.approveProject(publicProject.id, administrator.id);

  assert.deepEqual(
    projetoService.listPublicProjects().map((project) => project.id),
    [publicProject.id],
  );
  assert.equal(
    projetoService.findPublicProjectById(publicProject.id).nome,
    "Projeto Público",
  );
  assert.throws(() => projetoService.findPublicProjectById(privateProject.id), {
    statusCode: 404,
  });
  assert.throws(
    () =>
      projetoService.updateProject(publicProject.id, otherUser.id, {
        nome: "Alterado",
      }),
    { statusCode: 403 },
  );
  assert.throws(
    () =>
      projetoService.createProject({
        usuarioId: owner.id,
        nome: "Link Inválido",
        descricao: "Link com protocolo não permitido.",
        githubUrl: "javascript:alert(1)",
      }),
    { statusCode: 400 },
  );

  const updatedProject = projetoService.updateProject(
    publicProject.id,
    owner.id,
    {
      tecnologias: ["TypeScript"],
      visibilidade: "turma",
      tema: "Educação digital",
      ano: 2026,
    },
  );
  assert.deepEqual(updatedProject.tecnologias, ["TypeScript"]);
  assert.equal(updatedProject.visibilidade, "turma");
  assert.equal(updatedProject.tema, "Educação digital");

  assert.throws(
    () =>
      projetoService.updateProject(publicProject.id, owner.id, {
        ano: 1999,
      }),
    { statusCode: 400 },
  );

  assert.equal(projetoService.listPublicProjects().length, 0);
  assert.equal(
    projetoService.removeProject(privateProject.id, owner.id).id,
    privateProject.id,
  );
  assert.equal(publicProject.curso, "Técnico em Informática para Internet");
  assert.equal(publicProject.turma, "TI-2026");
  assert.equal(publicProject.tema, "Acessibilidade");
  assert.equal(publicProject.ano, 2026);
  assert.equal(publicProject.professor_responsavel, "Professor(a) Senac");

  const added = colaboradorService.addCollaborator(publicProject.id, owner.id, {
    usuarioId: collaborator.id,
    funcao: "Front-end",
  });
  assert.equal(added.usuario_id, collaborator.id);
  assert.equal(added.funcao, "Front-end");

  assert.throws(
    () =>
      colaboradorService.addCollaborator(publicProject.id, owner.id, {
        usuarioId: collaborator.id,
        funcao: "Back-end",
      }),
    { statusCode: 409 },
  );

  assert.throws(
    () =>
      colaboradorService.addCollaborator(publicProject.id, otherUser.id, {
        usuarioId: collaborator.id,
        funcao: "Back-end",
      }),
    { statusCode: 403 },
  );

  const updated = colaboradorService.updateCollaborator(
    publicProject.id,
    owner.id,
    collaborator.id,
    { funcao: "Desenvolvedor Back-end" },
  );
  assert.equal(updated.funcao, "Desenvolvedor Back-end");

  const collaborators = colaboradorService.listCollaborators(
    publicProject.id,
    owner.id,
  );
  assert.equal(collaborators[0].funcao, "Autor");
  assert.equal(collaborators[1].usuario_id, collaborator.id);

  const removed = colaboradorService.removeCollaborator(
    publicProject.id,
    owner.id,
    collaborator.id,
  );
  assert.equal(removed.usuario_id, collaborator.id);

  assert.equal(
    projetoService.canUserAccessProject(classProject, sameClassStudent.id),
    true,
  );
  assert.equal(
    projetoService.canUserAccessProject(classProject, teacher.id),
    true,
  );
  assert.equal(
    projetoService.canUserAccessProject(classProject, otherClassStudent.id),
    false,
  );

  assert.throws(
    () =>
      projetoService.findProjectByIdForUser(
        classProject.id,
        otherClassStudent.id,
      ),
    { statusCode: 404 },
  );

  const mineForOwner = projetoService.listUserProjects(owner.id);
  assert.ok(mineForOwner.some((project) => project.id === classProject.id));

  colaboradorModel.add({
    projetoId: classProject.id,
    usuarioId: sameClassStudent.id,
    funcao: "Documentação",
  });

  const mineForCollaborator = projetoService.listUserProjects(
    sameClassStudent.id,
  );
  assert.ok(
    mineForCollaborator.some((project) => project.id === classProject.id),
  );

  const mineForOtherStudent = projetoService.listUserProjects(
    otherClassStudent.id,
  );
  assert.ok(
    !mineForOtherStudent.some((project) => project.id === classProject.id),
  );
});

test("gerencia anexos de projetos com autorização", () => {
  const owner = usuarioModel.create({
    nome: "Autor dos Anexos",
    email: "anexos@exemplo.com",
    senhaHash: "hash-anexos",
  });
  const outsider = usuarioModel.create({
    nome: "Usuário Externo",
    email: "externo@exemplo.com",
    senhaHash: "hash-externo",
  });

  const project = projetoService.createProject({
    usuarioId: owner.id,
    nome: "Projeto para Upload",
    descricao: "Projeto usado para validar anexos.",
    tecnologias: ["Node.js"],
    githubUrl: "https://github.com/exemplo/projeto-upload",
    curso: "Técnico em Informática",
    turma: "TI-2026",
    tema: "Upload de Arquivos",
    ano: 2026,
  });

  const savedFiles = arquivoService.saveFiles(project.id, owner.id, [
    {
      originalname: "apresentacao.pdf",
      filename: "arquivo-teste.pdf",
      mimetype: "application/pdf",
      size: 1024,
    },
  ]);

  assert.equal(savedFiles.length, 1);
  assert.equal(savedFiles[0].nome_original, "apresentacao.pdf");
  assert.equal(savedFiles[0].categoria, "documento");
  assert.equal(arquivoService.listFiles(project.id, owner.id).length, 1);

  assert.throws(
    () =>
      arquivoService.saveFiles(project.id, outsider.id, [
        {
          originalname: "intruso.png",
          filename: "intruso.png",
          mimetype: "image/png",
          size: 512,
        },
      ]),
    { statusCode: 403 },
  );

  assert.throws(
    () => arquivoService.removeFile(project.id, savedFiles[0].id, outsider.id),
    { statusCode: 403 },
  );

  const removed = arquivoService.removeFile(
    project.id,
    savedFiles[0].id,
    owner.id,
  );
  assert.equal(removed.id, savedFiles[0].id);
  assert.equal(arquivoService.listFiles(project.id, owner.id).length, 0);
});

test("modera projetos por professor da turma ou administrador", () => {
  const owner = usuarioModel.create({
    nome: "Aluno Moderado",
    email: "moderado@exemplo.com",
    senhaHash: "hash-moderado",
    tipo: "aluno",
    turma: "TI-2026",
  });
  const teacher = usuarioModel.create({
    nome: "Professor Moderador",
    email: "moderador-sete@exemplo.com",
    senhaHash: "hash-moderado",
    tipo: "professor",
    turma: "TI-2026",
  });
  const otherTeacher = usuarioModel.create({
    nome: "Outro Professor",
    email: "outroprofessor@exemplo.com",
    senhaHash: "hash-outro-professor",
    tipo: "professor",
    turma: "DS-2026",
  });
  const administrator = usuarioModel.create({
    nome: "Administrador",
    email: "administrador@exemplo.com",
    senhaHash: "hash-administrador",
    tipo: "administrador",
  });

  const project = projetoService.createProject({
    usuarioId: owner.id,
    nome: "Projeto para Moderar",
    descricao: "Projeto público aguardando aprovação.",
    tecnologias: ["Node.js"],
    turma: "TI-2026",
    visibilidade: "publico",
  });

  assert.equal(project.estado_moderacao, "pendente");

  assert.throws(
    () => moderacaoService.approveProject(project.id, otherTeacher.id),
    { statusCode: 403 },
  );

  const approved = moderacaoService.approveProject(project.id, teacher.id);
  assert.equal(approved.estado_moderacao, "aprovado");

  assert.throws(() => moderacaoService.approveProject(project.id, teacher.id), {
    statusCode: 409,
  });

  const history = moderacaoService.listModerationHistory(project.id, owner.id);
  assert.equal(history.length, 1);
  assert.equal(history[0].decisao, "aprovado");

  const rejected = projetoService.createProject({
    usuarioId: owner.id,
    nome: "Projeto Rejeitado",
    descricao: "Projeto público que será rejeitado.",
    tecnologias: ["React"],
    turma: "TI-2026",
    visibilidade: "publico",
  });

  assert.throws(
    () => moderacaoService.rejectProject(rejected.id, teacher.id, "curto"),
    { statusCode: 400 },
  );

  const rejectedResult = moderacaoService.rejectProject(
    rejected.id,
    teacher.id,
    "O projeto precisa de uma descrição técnica mais completa.",
  );
  assert.equal(rejectedResult.estado_moderacao, "rejeitado");
});

test("gerencia favoritos, comentários e visualizações", () => {
  const owner = usuarioModel.create({
    nome: "Autor Social",
    email: "autor-social@exemplo.com",
    senhaHash: "hash-autor-social",
  });
  const commenter = usuarioModel.create({
    nome: "Pessoa Comentadora",
    email: "comentadora@exemplo.com",
    senhaHash: "hash-comentadora",
  });
  const outsider = usuarioModel.create({
    nome: "Pessoa Externa",
    email: "externa-social@exemplo.com",
    senhaHash: "hash-externa-social",
  });

  const project = projetoService.createProject({
    usuarioId: owner.id,
    nome: "Projeto Social",
    descricao: "Projeto usado para testar interações sociais.",
    tecnologias: ["React", "Node.js"],
    visibilidade: "publico",
  });

  project.estado_moderacao = "aprovado";
  require("../src/models/projeto").update(project.id, {
    status: project.status,
  });

  const admin = usuarioModel.create({
    nome: "Administrador Social",
    email: "admin-social@exemplo.com",
    senhaHash: "hash-admin-social",
    tipo: "administrador",
  });
  moderacaoService.approveProject(project.id, admin.id);

  const favorite = socialService.toggleFavorite(project.id, commenter.id);
  assert.equal(favorite.favoritado, true);
  assert.equal(favorite.totalFavoritos, 1);

  const unfavorite = socialService.toggleFavorite(project.id, commenter.id);
  assert.equal(unfavorite.favoritado, false);
  assert.equal(unfavorite.totalFavoritos, 0);

  socialService.toggleFavorite(project.id, commenter.id);

  const comment = socialService.createComment(
    project.id,
    commenter.id,
    "Excelente projeto para a comunidade.",
  );
  assert.equal(comment.autor_nome, "Pessoa Comentadora");

  const updated = socialService.updateComment(
    comment.id,
    commenter.id,
    "Comentário atualizado com mais detalhes.",
  );
  assert.equal(updated.texto, "Comentário atualizado com mais detalhes.");

  assert.throws(
    () =>
      socialService.updateComment(
        comment.id,
        outsider.id,
        "Alteração indevida.",
      ),
    { statusCode: 403 },
  );

  const view = socialService.registerView(project.id, outsider.id);
  assert.equal(view.totalVisualizacoes, 1);

  const status = socialService.getSocialStatus(project.id, commenter.id);
  assert.equal(status.favoritado, true);
  assert.equal(status.totalFavoritos, 1);
  assert.equal(status.totalVisualizacoes, 1);
  assert.equal(status.totalComentarios, 1);

  assert.throws(() => socialService.removeComment(comment.id, outsider.id), {
    statusCode: 403,
  });

  // Mantém esta chamada separada para confirmar autorização administrativa.
  const removedByOwner = socialService.removeComment(comment.id, commenter.id);
  assert.equal(removedByOwner.id, comment.id);
});
