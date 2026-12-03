//Importar a Biblioteca Express
import express, { type Request, type Response } from 'express';
import { AuthService } from '../services/AuthService.js';
import { Users } from '../entities/Users.js';
import { Situations } from '../entities/Situations.js';
import { AppDataSource } from '../data-source.js';
import * as yup from 'yup';
import { verifyToken, type AuthenticatedRequest } from '../middlewares/authMiddlewares.js';
// crypto: módulo nativo do Node.js, usado para gerar a chave aleatória de recuperação de senha
import crypto from 'crypto';
import nodemailer from 'nodemailer';
// bcryptjs: biblioteca usada para gerar o hash (criptografia de mão única) das senhas
import bcrypt from 'bcryptjs';

//Criar a aplicação Express
const router = express.Router ();

//Criar a rota para realizar o login do usuário
//Endereço para acessar a rota: http://localhost:3000/
//A aplicação externa deve indicar que os dados em formato de objeto :Content-Type: application/json
//Dados em formato de objeto
/*{
 "email": "admin@email.com",
 "password": "123456"
}
*/


//Criar a rota POST principal
router.post("/",async (req:Request, res:Response)=> {
    try {
        //Extrair email e senha do corpo da requisição
        const {email, password} = req.body;
        if(!email || !password) {
            res.status(400).json({mensagem: "Email e senha são obrigatórios!",

            });
            return;
        }

        //Criar uma instância do serviço de autenticação
        const authService = new AuthService();

        //Chamar o método de login do serviço de autenticação
        const user = await authService.login(email, password);

        res.status(200).json({mensagem: "Login realizado com sucesso!", user});

    }catch (error: any) {
        console.error("Erro no login:", error.message);
        res.status(401).json({mensagem: "Erro ao realizar o login do usuário!"});
    }
});

// Criar a rota para validar o token
// Endereço para acessar a rota: http://localhost:3000/validate-token
// Enviar o Bearer Token do usuário logado, exemplo: Bearer <colocar-o-token-gerado-com-jwt>

router.get("/validate-token", verifyToken, async (req:AuthenticatedRequest, res:Response)=> {
    // O middleware verifyToken coloca o id do usuário do token em req.user
    res.status(200).json({mensagem: "Token válido!", userId: (req as any).user.id});
});

// Criar a rota para realizar o cadastro do usuário
// Endereço para acessar a rota: http://localhost:3000/new-user
// A aplicação externa deve indicar que os dados em formato de objeto :Content-Type: application/json
// Dados em formato de objeto
/*{
 "name": "Admin",
 "email": "admin@email.com",
 "password": "123456",
 "situation": 1
}
*/

router.post("/new-user", async (req: Request, res: Response) => {
    try {
        // Receber os dados enviados no corpo da requisição
        var data = req.body;

        // Validar os dados recebidos
        const schema = yup.object().shape({
            name: yup.string().trim()
                .min(3, "O nome deve ter no mínimo 3 caracteres!")
                .required("O nome é obrigatório!"),
            email: yup.string().trim().lowercase()
                .email("O email informado é inválido!")
                .required("O email é obrigatório!"),
            password: yup.string()
                .min(6, "A senha deve ter no mínimo 6 caracteres!")
                .max(72, "A senha deve ter no máximo 72 caracteres!")
                .required("A senha é obrigatória!"),
            situation: yup.number()
                .typeError("A situação deve ser um número!")
                .integer("A situação deve ser um número inteiro!")
                .positive("A situação deve ser maior que zero!")
                .required("A situação é obrigatória!"),
        });

        // Verificar se os dados recebidos são válidos (e aplicar trim/lowercase)
        data = await schema.validate(data, { abortEarly: false });

        // Verificar se a situação informada existe
        const situationExists = await AppDataSource.getRepository(Situations).existsBy({ id: data.situation });
        if (!situationExists) {
            res.status(400).json({ mensagem: "A situação informada não existe!" });
            return;
        }

        // Criar uma instância do repositório de usuários
        const userRepository = AppDataSource.getRepository(Users);

        // Verificar se já existe um usuário com o mesmo nome ou email
        if (await userRepository.existsBy({ name: data.name })) {
            res.status(400).json({ mensagem: "Já existe um usuário cadastrado com esse nome!" });
            return;
        }
        if (await userRepository.existsBy({ email: data.email })) {
            res.status(400).json({ mensagem: "Já existe um usuário cadastrado com esse email!" });
            return;
        }

        // Criar o usuário (create gera uma instância de Users, necessária para o
        // @BeforeInsert da entidade criptografar a senha ao salvar)
        const newUser = userRepository.create({
            name: data.name,
            email: data.email,
            password: data.password,
            situation: { id: data.situation },
        });

        // Salvar o usuário no banco de dados
        await userRepository.save(newUser);

        // Retornar resposta de sucesso (sem a senha)
        res.status(201).json({
            mensagem: "Usuário cadastrado com sucesso!",
            user: {
                id: newUser.id,
                name: newUser.name,
                email: newUser.email,
            },
        });

    } catch (error: any) {
        // Retornar erro de validação
        if (error instanceof yup.ValidationError) {
            res.status(400).json({ mensagem: error.errors });
            return;
        }
        // Retornar erro em caso de falha
        res.status(500).json({ mensagem: "Erro ao cadastrar o usuário!" });
    }
});

// Criar a rota para recuperar senha
// Endereçon para acessar a rota: http://localhost:3000/recover-password
// A aplicação externa deve indicar que os dados em formato de objeto :Content-Type: application/json
// Dados em formato de objeto
/*{
 "urlRecoverPassword": "http://localhost:3000/recover-password",
 "email": "admin@email.com"
}
*/

router.post("/recover-password", async (req: Request, res: Response) => {
    try {
        // Receber os dados enviados no corpo da requisição
        var data = req.body;

        // Validar os dados recebidos
        const schema = yup.object().shape({
            urlRecoverPassword: yup.string().required("A URL é obrigatória!"),
            email: yup.string().email("O email informado é inválido!").required("O email é obrigatório!"),
        });

        // Verifucar se os dados recebidos são válidos
        await schema.validate(data, { abortEarly: false });

        // Criar uma instância do repositório de usuários
        const userRepository = AppDataSource.getRepository(Users);

        // Recuperar registro do banco de dados com o valor da colina email]
        const user = await userRepository.findOneBy({
            email: data.email
        });

        //Verificar se já existe um usuário com o email informado
        if (!user) {
            res.status(404).json({ mensagem: "Usuário não encontrado!" });
            return;
        }

        // Gerar um token de recuperação de senha
        // - crypto.randomBytes(32): gera 32 bytes aleatórios criptograficamente seguros
        //   (impossíveis de adivinhar, ao contrário de Math.random)
        // - .toString("hex"): converte os bytes em texto hexadecimal de 64 caracteres,
        //   para poder ser salvo no banco e enviado no link do e-mail
        // Observação: isto NÃO é um hash; a chave é aleatória e só serve para provar
        // que quem está trocando a senha recebeu o e-mail
        user.recoverPassword = crypto.randomBytes(32).toString("hex");

        // Salvar o token de recuperação de senha no banco de dados
        await userRepository.save(user);

        //Criar a variavel com as credenciais do servidor para ennviar e-mail
        const transporter = nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: Number(process.env.EMAIL_PORT),
            secure: false,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });

        // Montar o link de recuperação de senha
        const linkRecoverPassword = `${data.urlRecoverPassword}?email=${data.email}&key=${user.recoverPassword}`;

        //Criar o conteúdo do e-mail
        var mensagem_content = {
            from: process.env.EMAIL_FROM_NAME, // sender address
            to: data.email, // list of recipients
            subject: "Recuperação de Senha", // subject line
            text: `Olá, ${user.name}!\n\n` +
                "Recebemos uma solicitação para redefinir a senha da sua conta.\n\n" +
                "Para criar uma nova senha, acesse o link abaixo:\n" +
                `${data.urlRecoverPassword}?email=${data.email}&key=${user.recoverPassword}\n\n` +
                "Se você não solicitou a recuperação de senha, ignore este e-mail. Sua senha atual continuará a mesma.\n\n" +
                "Atenciosamente,\nEquipe de Suporte", // plain text body
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #333;">
                    <h2 style="color: #2c3e50;">Recuperação de Senha</h2>
                    <p>Olá, <strong>${user.name}</strong>!</p>
                    <p>Recebemos uma solicitação para redefinir a senha da sua conta.</p>
                    <p>Para criar uma nova senha, clique no botão abaixo:</p>
                    <p style="text-align: center; margin: 30px 0;">
                        <a href="${data.urlRecoverPassword}?email=${data.email}&key=${user.recoverPassword}"
                           style="background-color: #3498db; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 4px; display: inline-block;">
                            Redefinir senha
                        </a>
                    </p>
                    <p>Se o botão não funcionar, copie e cole o link abaixo no seu navegador:</p>
                    <p style="word-break: break-all;"><a href="${data.urlRecoverPassword}?email=${data.email}&key=${user.recoverPassword}">${data.urlRecoverPassword}?email=${data.email}&key=${user.recoverPassword}</a></p>
                    <p>Se você não solicitou a recuperação de senha, ignore este e-mail. Sua senha atual continuará a mesma.</p>
                    <p>Atenciosamente,<br>Equipe de Suporte</p>
                </div>
            `, // HTML body
        }

        transporter.sendMail(mensagem_content, function (error, info) {
            if (error) {
                console.log("Erro ao enviar o e-mail:", error);
                res.status(200).json({mensagem: "E-mail não enviado, tente novamente ou entre em contato " + process.env.EMAIL_ADM + "!",
                });
                return;
            }else {
                res.status(200).json({mensagem: "E-mail enviado com sucesso! Verifique sua caixa de entrada ou spam.",
                });
                return;
            }
        });

    } catch (error: any) {
        // Retornar erro em caso de falha na recuperação de senha
        if (error instanceof yup.ValidationError) {
            // Retornar erro de validação
            res.status(400).json({ mensagem: error.errors 
            });
            return;
        }
        // Retornar erro em caso de falha
        res.status(500).json({ mensagem: "Erro ao recuperar a senha do usuário!",    
        });
    }
});

// Criar a rota para validar a chave de recuperação de senha
// Endereço para acessar a rota: http://localhost:3000/recover-password/validate-recover-password
// A aplicação externa deve indicar que os dados em formato de objeto :Content-Type: application/json
// Dados em formato de objeto
/*{
    "recoverPassword": "chave-recuperar-senha",
    "email": "admin@email.com"
}
*/

router.post("/validate-recover-password", async (req: Request, res: Response) => {
    try {
        // Receber os dados enviados no corpo da requisição
        var data = req.body;

        // Validar os dados recebidos
        const schema = yup.object().shape({
            recoverPassword: yup.string().required("A chave é obrigatória!"),
            email: yup.string().email("O email informado é inválido!").required("O email é obrigatório!"),
        });

        // Verifucar se os dados recebidos são válidos
        await schema.validate(data, { abortEarly: false });

        // Criar uma instância do repositório de usuários
        const userRepository = AppDataSource.getRepository(Users);

        // Recuperar o usuário com o email e a chave de recuperação informados
        const user = await userRepository.findOneBy({
            email: data.email,
            recoverPassword: data.recoverPassword
        });

        // Verificar se a chave é válida para o email informado
        if (!user) {
            res.status(404).json({ mensagem: "A chave recuperar senha é inválida!" });
            return;
        }

        // Retornar resposta de sucesso
        res.status(200).json({ mensagem: "A chave recuperar senha é válida!" });
        return;
    } catch (error: any) {
        // Retornar erro de validação
        if (error instanceof yup.ValidationError) {
            res.status(400).json({ mensagem: error.errors });
            return;
        }
        // Retornar erro em caso de falha
        res.status(500).json({ mensagem: "Erro ao validar a chave recuperar senha!" });
    }
});

// Criar a rota para atualizar a senha do usuário
// Endereço para acessar a rota: http://localhost:3000/update-password
// A aplicação externa deve indicar que os dados em formato de objeto :Content-Type: application/json
// Dados em formato de objeto
/*{
    "recoverPassword": "chave-recuperar-senha",
    "email": "admin@email.com",
    "newPassword": "123456"
}
*/
router.put("/update-password", async (req: Request, res: Response) => {
    try {
        // Receber os dados enviados no corpo da requisição
        var data = req.body;

        // Validar os dados recebidos
        const schema = yup.object().shape({
            recoverPassword: yup.string().required("A chave é obrigatória!"),
            email: yup.string().email("O email informado é inválido!").required("O email é obrigatório!"),
            newPassword: yup.string()
                .min(6, "A senha deve ter no mínimo 6 caracteres!")
                .max(72, "A senha deve ter no máximo 72 caracteres!")
                .required("A nova senha é obrigatória!"),
        });

        // Verificar se os dados recebidos são válidos
        await schema.validate(data, { abortEarly: false });

        // Criar uma instância do repositório de usuários
        const userRepository = AppDataSource.getRepository(Users);

        // Recuperar o usuário com o email e a chave de recuperação informados
        const user = await userRepository.findOneBy({
            email: data.email,
            recoverPassword: data.recoverPassword
        });

        // Verificar se a chave é válida para o email informado
        if (!user) {
            res.status(404).json({ mensagem: "A chave recuperar senha é inválida!" });
            return;
        }

        // Atribuir null á coluna recoverPassword
        data.recoverPassword = null;

        // Atualizar dados do usuário no banco de dados
        userRepository.merge(user, data);

        // Atribuir a nova senha (o merge não faz isso, pois o campo enviado é newPassword
        // e a coluna é password). A criptografia é feita pela entidade Users ao salvar.
        user.password = data.newPassword;

        // Salvar as alterações no banco de dados
        await userRepository.save(user);

        // Retornar resposta de sucesso
        res.status(200).json({ mensagem: "Senha atualizada com sucesso!" });

    } catch (error: any) {
        // Retornar erro de validação
        if (error instanceof yup.ValidationError) {
            res.status(400).json({ mensagem: error.errors });
            return;
        }
        // Retornar erro em caso de falha
        res.status(500).json({ mensagem: "Erro ao atualizar a senha!" });
    }
});

//Exportar a instrução da rota para ser utilizada em outros arquivos
export default router;