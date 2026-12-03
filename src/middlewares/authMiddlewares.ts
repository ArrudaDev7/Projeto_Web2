// Importar o Express para definir o tipo Request e Response
import type { Request, Response, NextFunction } from "express";
// Importar a biblioteca jsonwebtoken para verificar tokens JWT
import jwt from "jsonwebtoken";
// Importar a biblioteca variáveis de ambiente
import dotenv from "dotenv";
// Carregar as variáveis de ambiente do arquivo .env
dotenv.config();

// Criar interface Request para receber o id do Usuário
export interface AuthenticatedRequest extends Request {
    user?: { id: number };
}

/** Middleware para autenticação de usuários JWT
 * @param req - Objeto de requisição do Express
 * @param res - Objeto de resposta do Express
 * @param next - Função para passar para o próximo middleware
*/

export function verifyToken(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    // Obter o token do cabeçalho Authorization
    const authHeader = req.headers.authorization;

    // Verificar se o cabeçalho Authorization está presente
    if (!authHeader) {
        res.status(401).json({ error: "Token não fornecido" });
        return;
    }
    
    // Separar o token do tipo Bearer
    const [bearer, token] = authHeader.split(" ");

    // Verificar se o token foi fornecido corretamente
    if (!token || bearer?.toLocaleLowerCase() !== "bearer") {
        res.status(401).json({ error: "Token inválido" });
        return;
    } 

    try{
        // Verificar se o token é válido usando a chave secreta do JWT
        const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: number };

        // Atribuir o id do usuário decodificado ao objeto de requisição para uso posterior
        req.user = { id: decoded.id };

        // Passar o controle para o próximo middleware ou rota
        next();
    }catch (error) {
        // Se o token for inválido, retornar um erro 401 Unauthorized
        res.status(401).json({ error: "Token inválido" });
        return;
    }
}