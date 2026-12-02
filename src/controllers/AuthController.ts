//Importar a Biblioteca Express
import express, { type Request, type Response } from 'express';
import { AuthService } from '../services/AuthService.js';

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
})

// Criar a rota para recuperar senha
// Endereçon para acessar a rota: http://localhost:3000/recuperar-senha
// A aplicação externa deve indicar que os dados em formato de objeto :Content-Type: application/json
// Dados em formato de objeto
/*{
 "urlRecoverPassword": "http://localhost:3000/recuperar-senha",
 "email": "admin@email.com"
}
*/

router.post("/recuperar-senha", async (req: Request, res: Response) => {
    try {
        const { urlRecoverPassword, email } = req.body;
    } catch (error: any) {
        console.error("Erro ao recuperar senha:", error.message);
        res.status(500).json({ mensagem: "Erro ao recuperar a senha do usuário!" });
    }
});

//Exportar a instrução da rota para ser utilizada em outros arquivos
export default router;