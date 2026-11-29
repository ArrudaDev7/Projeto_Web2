//importar a conexão com o banco de dados
import {AppDataSource} from "../data-source.js";
//importar a entidade Users
import {Users} from "../entities/Users.js";
//importar a biblioteca variaveis de ambiente
import dotenv from "dotenv";
dotenv.config();
//importar a biblioteca jsonwebtoken para gerar tokens JWT
import jwt from "jsonwebtoken";

//Classe responsável pela autenticação do usuário
export class AuthService {
    // Usa a classe Users (e não a string "User"), assim o TypeScript sabe o tipo retornado
    private userRepository = AppDataSource.getRepository(Users);
    /**
     * Método para autenticar um usuario com e-mail e senha
     * @param email - e-mail do usuário
     * @param password - senha do usuário
     * @returns - retorna o usuário autenticado (sem a senha) ou null caso e-mail/senha estejam incorretos
     */
    async login(email: string, password: string): Promise<{ id: number; name: string; email: string; token: string }> {
        // Buscar o usuário pelo e-mail
        // A coluna password tem select: false na entidade, então precisa ser pedida explicitamente aqui
        const user = await this.userRepository.findOne({
            where: { email },
            select: { id: true, name: true, email: true, password: true },
        });
        //Se o usuário não for encontrado, lançar um erro de autenticação
        if (!user) {
            throw new Error("Usuário não encontrado");
        }

        //verificar se a senha informada corresponde à senha armazenada no banco de dados (hash)
        const isPasswordValid = await user.comparePassword(password);
        if (!isPasswordValid) {
            throw new Error("Senha incorreta");
        }

        //Gerar um token JWT para o usuário autenticado
        //O token deve conter o id e o nome do usuário, e deve expirar em 7 dias
        const token = jwt.sign(
            { id: user.id, name: user.name },
            process.env.JWT_SECRET as string,
            { expiresIn: "7d" }
        );

        //Retornar os dados do usuário autenticado junto com o token
        return { id: user.id, name: user.name, email: user.email, token };
    }
}
