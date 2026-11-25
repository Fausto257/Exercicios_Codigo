// ======================================================
// IMPORTAÇÃO DOS MÓDULOS
// ======================================================

const express = require("express");
const mysql = require("mysql2");
const path = require("path");
const session = require("express-session");
const bcrypt = require("bcryptjs");


// ======================================================
// CONFIGURAÇÃO DO EXPRESS
// ======================================================

const app = express();

const port = 3001;


// ======================================================
// CONEXÃO COM O MARIA DB
// ======================================================

const conexao = mysql.createConnection({

    host: "localhost",
    user: "root",
    password: "",
    database: "cadastro",
    port: 3306

});


// ======================================================
// MIDDLEWARE PARA RECEBER JSON
// ======================================================

app.use(express.json());


// ======================================================
// CONFIGURAÇÃO DA SESSÃO
// ======================================================

app.use(
    session({
        secret: "chave-secreta-cadastro",
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true
        }

    })
);


// ======================================================
// ARQUIVOS ESTÁTICOS
// ======================================================
//
// Os arquivos ficam dentro da pasta public:
//
// public/
//     login.html
//     login.css
//     login.js
//     index.html
//     style.css
//     script.js
//
// index: false impede que o Express abra
// automaticamente o index.html.
//

app.use(
    express.static(
        path.join(__dirname, "public"),
        {
            index: false
        }
    )
);


// ======================================================
// CONEXÃO COM O BANCO
// ======================================================

conexao.connect((erro) => {

    if (erro) {

        console.error("Erro ao conectar ao banco:", erro);
        return;
    }

    console.log(
        "Conectado ao MariaDB!"
    );

});


// ======================================================
// MIDDLEWARE DE AUTENTICAÇÃO
// ======================================================
//
// Esta função verifica se existe um usuário
// armazenado na sessão.
//

function verificarAutenticacao(req, res, next) {

    if (req.session.usuario) {

        // Usuário autenticado.
        // Pode continuar.

        next();

        return;
    }


    // Usuário não autenticado.

    res.status(401).json({

        erro: "Usuário não autenticado."

    });

}


// ======================================================
// ROTA PRINCIPAL
// ======================================================
//
// Quando o usuário acessar:
//
// http://localhost:3000/
//
// o servidor verifica se existe uma sessão.
//
// Se não existir:
//     vai para login.html
//
// Se existir:
//     abre index.html
//

app.get("/", (req, res) => {

    if (!req.session.usuario) {

        return res.redirect(
            "/login.html"
        );

    }


    res.sendFile(
        path.join(
            __dirname,
            "public",
            "index.html"
        )
    );

});


// ======================================================
// LOGIN
// ======================================================
//
// POST /api/login
//
// Recebe:
//
// {
//     "usuario": "admin",
//     "senha": "123456"
// }
//

app.post("/api/login", (req, res) => {

    const {

        usuario,

        senha

    } = req.body;


    // --------------------------------------------------
    // VERIFICAÇÃO DOS CAMPOS
    // --------------------------------------------------

    if (
        !usuario ||
        !senha
    ) {

        return res.status(400).json({

            erro:
                "Usuário e senha são obrigatórios."

        });

    }


    // --------------------------------------------------
    // CONSULTA O USUÁRIO
    // --------------------------------------------------

    const sql = `

        SELECT

            id,

            usuario,

            senha,

            nome,

            ativo

        FROM usuarios

        WHERE usuario = ?

        LIMIT 1

    `;


    conexao.query(

        sql,

        [usuario],

        async (erro, resultados) => {

            // ------------------------------------------
            // ERRO NO BANCO
            // ------------------------------------------

            if (erro) {

                console.error(
                    "Erro no login:",
                    erro
                );

                return res.status(500).json({

                    erro:
                        "Erro ao realizar login."

                });

            }


            // ------------------------------------------
            // USUÁRIO NÃO ENCONTRADO
            // ------------------------------------------

            if (
                resultados.length === 0
            ) {

                return res.status(401).json({

                    erro:
                        "Usuário ou senha inválidos."

                });

            }


            // ------------------------------------------
            // RECUPERA O USUÁRIO
            // ------------------------------------------

            const usuarioBanco = resultados[0];


            // ------------------------------------------
            // VERIFICA SE O USUÁRIO ESTÁ ATIVO
            // ------------------------------------------

            if (
                !usuarioBanco.ativo
            ) {

                return res.status(403).json({

                    erro: "Usuário desativado."

                });

            }


            // ------------------------------------------
            // COMPARA A SENHA
            // ------------------------------------------

            const senhaCorreta =
                await bcrypt.compare(

                    senha,

                    usuarioBanco.senha

                );


            // ------------------------------------------
            // SENHA INCORRETA
            // ------------------------------------------

            if (!senhaCorreta) {

                return res.status(401).json({

                    erro: "Usuário ou senha inválidos."

                });

            }


            // ------------------------------------------
            // LOGIN AUTORIZADO
            // ------------------------------------------

            req.session.usuario = {

                id: usuarioBanco.id,

                usuario: usuarioBanco.usuario,

                nome: usuarioBanco.nome

            };


            // ------------------------------------------
            // RESPOSTA PARA O FRONT-END
            // ------------------------------------------

            res.json({

                mensagem:
                    "Login realizado com sucesso!",

                usuario: {

                    id: usuarioBanco.id,

                    usuario: usuarioBanco.usuario,

                    nome: usuarioBanco.nome

                }

            });

        }

    );

});


// ======================================================
// USUÁRIO LOGADO
// ======================================================
//
// GET /api/usuario-logado
//
// Retorna os dados do usuário que está na sessão.
//

app.get(

    "/api/usuario-logado",

    verificarAutenticacao,

    (req, res) => {

        res.json(
            req.session.usuario
        );

    }

);


// ======================================================
// LOGOUT
// ======================================================
//
// POST /api/logout
//
// Destrói a sessão atual.
//

app.post(

    "/api/logout",

    (req, res) => {

        req.session.destroy(

            (erro) => {

                if (erro) {

                    console.error("Erro ao sair:", erro);

                    return res.status(500).json({

                        erro: "Erro ao encerrar sessão."

                    });

                }


                res.json({

                    mensagem: "Logout realizado com sucesso."

                });

            }

        );

    }

);


// ======================================================
// CADASTRAR PESSOA - POST
// ======================================================
//
// POST /api/pessoas
//

app.post(

    "/api/pessoas",

    verificarAutenticacao,

    (req, res) => {

        const {

            nome,

            idade,

            telefone,

            cidade,

            codigo_cidade

        } = req.body;


        // ----------------------------------------------
        // VALIDAÇÃO DO NOME
        // ----------------------------------------------

        if (
            !nome ||
            nome.trim() === ""
        ) {

            return res.status(400).json({

                erro: "O nome é obrigatório."

            });

        }


        // ----------------------------------------------
        // VALIDAÇÃO DA IDADE
        // ----------------------------------------------

        if (

            idade === undefined ||

            idade === null ||

            idade < 18

        ) {

            return res.status(400).json({

                erro: "A idade deve ser igual ou superior a 18 anos."

            });

        }


        // ----------------------------------------------
        // VALIDAÇÃO DA CIDADE
        // ----------------------------------------------

        if (
            !cidade ||
            cidade.trim() === ""
        ) {

            return res.status(400).json({

                erro: "A cidade é obrigatória."

            });

        }


        // ----------------------------------------------
        // VALIDAÇÃO DO CÓDIGO DA CIDADE
        // ----------------------------------------------
        /*
                if (!codigo_cidade) {
        
                    return res.status(400).json({
        
                        erro:"O código da cidade é obrigatório."
        
                    });
        
                }
        */

        // ----------------------------------------------
        // REGRA DE NEGÓCIO DO STATUS
        // ----------------------------------------------

        let status;
        let vcodigo_cidade;

        if (cidade.toLowerCase() === "são paulo") {
            status = "Especial SP";
            vcodigo_cidade = 1001;
        }
        else if (cidade.toLowerCase() === "rio de janeiro") {
            status = "Especial RJ";
            vcodigo_cidade = 1002;
        }
        else {
            status = "Especial";
        }

        /*
        let status;


        if (

            cidade
                .trim()
                .toLowerCase() === "são paulo"

        ) {

            status =
                "Especial SP";

        } else {

            status =
                "Especial";

        }

*/
        // ----------------------------------------------
        // SQL INSERT
        // ----------------------------------------------

        const sql = `

            INSERT INTO pessoas

            (
                nome,
                idade,
                telefone,
                cidade,
                status,
                codigo_cidade
            )
            VALUES (?, ?, ?, ?, ?, ?)

        `;


        const valores = [

            nome.trim(),
            idade,
            telefone || "",
            cidade.trim(),
            status,
            vcodigo_cidade
        ];


        // ----------------------------------------------
        // EXECUTA INSERT
        // ----------------------------------------------

        conexao.query(

            sql,

            valores,

            (erro, resultado) => {

                if (erro) {

                    console.error("Erro ao cadastrar:", erro);

                    return res.status(500).json({

                        erro: "Erro ao cadastrar pessoa."

                    });

                }


                res.status(201).json({

                    mensagem: "Pessoa cadastrada com sucesso!",

                    id: resultado.insertId,

                    status: status

                });

            }

        );

    }

);


// ======================================================
// CONSULTAR TODAS AS PESSOAS
// OU PESQUISAR POR NOME
// ======================================================
//
// GET /api/pessoas
//
// GET /api/pessoas?nome=Carlos
//

app.get("/api/pessoas", verificarAutenticacao, (req, res) => {

    const nomePesquisa = req.query.nome || "";

    // ----------------------------------------------
    // SQL BASE
    // ----------------------------------------------

    let sql = `

            SELECT
                pessoas.id,
                pessoas.nome,
                pessoas.idade,
                pessoas.telefone,
                pessoas.cidade,
                pessoas.codigo_cidade,
                estados.sigla_estado,
                pessoas.status
            FROM pessoas
            INNER JOIN estados
                ON pessoas.codigo_cidade =
                   estados.codigo_cidade

        `;


    let params = [];


    // ----------------------------------------------
    // PESQUISA POR NOME
    // ----------------------------------------------

    if (
        nomePesquisa.trim() !== ""
    ) {

        sql += `WHERE pessoas.nome LIKE ?`;

        params.push(

            `%${nomePesquisa}%`

        );

    }


    // ----------------------------------------------
    // ORDENAÇÃO
    // ----------------------------------------------

    sql += `ORDER BY pessoas.id`;


    // ----------------------------------------------
    // EXECUTA SELECT
    // ----------------------------------------------

    conexao.query(

        sql,

        params,

        (erro, resultados) => {

            if (erro) {

                console.error("Erro ao consultar:", erro);
                return res.status(500).json({

                    erro: "Erro ao consultar pessoas."

                });

            }

            res.json(
                resultados
            );

        }

    );

}

);


// ======================================================
// CONSULTAR UMA PESSOA PELO ID
// ======================================================
//
// GET /api/pessoas/5
//

app.get(

    "/api/pessoas/:id",

    verificarAutenticacao,

    (req, res) => {

        const id =
            req.params.id;


        const sql = `

            SELECT
                pessoas.id,
                pessoas.nome,
                pessoas.idade,
                pessoas.telefone,
                pessoas.cidade,
                pessoas.codigo_cidade,
                estados.sigla_estado,
                pessoas.status
            FROM pessoas
            INNER JOIN estados
                ON pessoas.codigo_cidade =
                   estados.codigo_cidade
            WHERE pessoas.id = ?

        `;


        conexao.query(

            sql,

            [id],

            (erro, resultados) => {

                if (erro) {

                    console.error("Erro ao consultar pessoa:", erro);

                    return res.status(500).json({

                        erro: "Erro ao consultar pessoa."

                    });

                }


                if (
                    resultados.length === 0
                ) {

                    return res.status(404).json({

                        erro: "Pessoa não encontrada."

                    });

                }


                res.json(
                    resultados[0]
                );

            }

        );

    }

);


// ======================================================
// ALTERAR PESSOA - PUT
// ======================================================
//
// PUT /api/pessoas/5
//

app.put(

    "/api/pessoas/:id",

    verificarAutenticacao,

    (req, res) => {

        const id =
            req.params.id;


        const {

            nome,

            idade,

            telefone,

            cidade,

            codigo_cidade

        } = req.body;


        // ----------------------------------------------
        // VALIDAÇÃO DO NOME
        // ----------------------------------------------

        if (
            !nome ||
            nome.trim() === ""
        ) {

            return res.status(400).json({

                erro:
                    "O nome é obrigatório."

            });

        }


        // ----------------------------------------------
        // VALIDAÇÃO DA IDADE
        // ----------------------------------------------

        if (

            idade === undefined ||

            idade === null ||

            idade < 18

        ) {

            return res.status(400).json({

                erro:
                    "A idade deve ser igual ou superior a 18 anos."

            });

        }


        // ----------------------------------------------
        // VALIDAÇÃO DA CIDADE
        // ----------------------------------------------

        if (
            !cidade ||
            cidade.trim() === ""
        ) {

            return res.status(400).json({

                erro:
                    "A cidade é obrigatória."

            });

        }


        // ----------------------------------------------
        // VALIDAÇÃO DO CÓDIGO
        // ----------------------------------------------

        if (!codigo_cidade) {

            return res.status(400).json({

                erro:
                    "O código da cidade é obrigatório."

            });

        }


        // ----------------------------------------------
        // REGRA DE NEGÓCIO
        // ----------------------------------------------

        let status;


        if (

            cidade
                .trim()
                .toLowerCase() === "são paulo"

        ) {

            status =
                "Especial SP";

        } else {

            status =
                "Especial";

        }


        // ----------------------------------------------
        // SQL UPDATE
        // ----------------------------------------------

        const sql = `

            UPDATE pessoas

            SET

                nome = ?,

                idade = ?,

                telefone = ?,

                cidade = ?,

                codigo_cidade = ?,

                status = ?

            WHERE id = ?

        `;


        const valores = [

            nome.trim(),

            idade,

            telefone || "",

            cidade.trim(),

            codigo_cidade,

            status,

            id

        ];


        // ----------------------------------------------
        // EXECUTA UPDATE
        // ----------------------------------------------

        conexao.query(

            sql,

            valores,

            (erro, resultado) => {

                if (erro) {

                    console.error(
                        "Erro ao alterar:",
                        erro
                    );

                    return res.status(500).json({

                        erro:
                            "Erro ao alterar pessoa."

                    });

                }


                if (
                    resultado.affectedRows === 0
                ) {

                    return res.status(404).json({

                        erro:
                            "Pessoa não encontrada."

                    });

                }


                res.json({

                    mensagem:
                        "Pessoa alterada com sucesso!",

                    id:
                        id,

                    status:
                        status

                });

            }

        );

    }

);


// ======================================================
// REMOVER PESSOA - DELETE
// ======================================================
//
// DELETE /api/pessoas/5
//

app.delete(

    "/api/pessoas/:id",

    verificarAutenticacao,

    (req, res) => {

        const id =
            req.params.id;


        const sql = `

            DELETE FROM pessoas

            WHERE id = ?

        `;


        conexao.query(

            sql,

            [id],

            (erro, resultado) => {

                if (erro) {

                    console.error(
                        "Erro ao remover:",
                        erro
                    );

                    return res.status(500).json({

                        erro:
                            "Erro ao remover pessoa."

                    });

                }


                if (
                    resultado.affectedRows === 0
                ) {

                    return res.status(404).json({

                        erro:
                            "Pessoa não encontrada."

                    });

                }


                res.json({

                    mensagem:
                        "Pessoa removida com sucesso!"

                });

            }

        );

    }

);

// ==========================================
// INICIALIZAÇÃO DO SERVIDOR
// ==========================================

app.listen(port, () => {

    console.log("");
    console.log("======================================");
    console.log("   SISTEMA DE CADASTRO DE PESSOAS");
    console.log("======================================");
    console.log(`Servidor: http://localhost:${port}`);
    console.log(`Sistema:  http://localhost:${port}/`);
    console.log("======================================");

});
