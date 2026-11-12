import express, { type Request, type Response } from 'express';
import { AppDataSource } from '../data-source.js';
import { Users } from '../entities/Users.js';
import { Situations } from '../entities/Situations.js';
import { PaginationService } from '../services/PaginationServices.js';
import * as yup from 'yup';
import { Not } from 'typeorm';

const router = express.Router();

// Schema do corpo (POST e PUT)
const userSchema = yup.object().shape({
    name: yup.string()
        .trim()
        .required("O campo nome é obrigatório.")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres."),
    email: yup.string()
        .trim()
        .lowercase()
        .required("O campo e-mail é obrigatório.")
        .email("Informe um e-mail válido."),
    situationId: yup.number()
        .typeError("O campo situação deve ser um número.")
        .integer("O campo situação deve ser um número inteiro.")
        .positive("O campo situação deve ser maior que zero.")
        .required("O campo situação é obrigatório."),
});

// Schema do parâmetro :id
const idSchema = yup.number()
    .typeError("O id deve ser um número.")
    .integer("O id deve ser um número inteiro.")
    .positive("O id deve ser maior que zero.")
    .required("O id é obrigatório.");

// Trata erros de validação (400) e erros inesperados (500)
function handleError(res: Response, error: unknown, mensagem: string) {
    if (error instanceof yup.ValidationError) {
        res.status(400).json({
            mensagem: "Erro de validação!",
            errors: error.errors,
        });
        return;
    }
    res.status(500).json({ mensagem, error });
}

// Confere se nome/e-mail já existem (ignorando o próprio usuário no PUT).
// Retorna a mensagem de erro, ou null se estiver tudo certo.
async function checkDuplicates(name: string, email: string, ignoreId?: number): Promise<string | null> {
    const repo = AppDataSource.getRepository(Users);
    const notSelf = ignoreId ? { id: Not(ignoreId) } : {};

    if (await repo.findOne({ where: { name, ...notSelf } })) {
        return "Já existe um usuário cadastrado com esse nome!";
    }
    if (await repo.findOne({ where: { email, ...notSelf } })) {
        return "Já existe um usuário cadastrado com esse e-mail!";
    }
    return null;
}

// Listar com paginação
router.get("/users", async (req: Request, res: Response) => {
    try {
        const userRepository = AppDataSource.getRepository(Users);
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;

        const result = await PaginationService.paginate(userRepository, page, limit, { id: "DESC" });

        res.status(200).json(result);
    } catch (error) {
        handleError(res, error, "Erro ao listar usuários!");
    }
});

// Visualizar usuário por ID
router.get("/users/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const userRepository = AppDataSource.getRepository(Users);
        const user = await userRepository.findOne({
            where: { id },
            relations: { situation: true },
        });

        if (!user) {
            res.status(404).json({ mensagem: "Usuário não encontrado!" });
            return;
        }

        res.status(200).json({
            mensagem: "Usuário encontrado com sucesso!",
            user,
        });
    } catch (error) {
        handleError(res, error, "Erro ao buscar usuário!");
    }
});

// Cadastrar novo usuário (POST)
router.post("/users", async (req: Request, res: Response) => {
    try {
        const data = await userSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const situationExists = await AppDataSource.getRepository(Situations).existsBy({ id: data.situationId });
        if (!situationExists) {
            res.status(400).json({ mensagem: "A situação informada não existe!" });
            return;
        }

        const duplicateError = await checkDuplicates(data.name, data.email);
        if (duplicateError) {
            res.status(400).json({ mensagem: duplicateError });
            return;
        }

        const userRepository = AppDataSource.getRepository(Users);
        const newUser = userRepository.create({
            name: data.name,
            email: data.email,
            situation: { id: data.situationId },
        });
        await userRepository.save(newUser);

        res.status(201).json({
            mensagem: "Usuário cadastrado com sucesso!",
            user: newUser,
        });
    } catch (error) {
        handleError(res, error, "Erro ao cadastrar usuário!");
    }
});

// Atualizar usuário (PUT)
router.put("/users/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const data = await userSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const userRepository = AppDataSource.getRepository(Users);
        const user = await userRepository.findOneBy({ id });
        if (!user) {
            res.status(404).json({ mensagem: "Usuário não encontrado!" });
            return;
        }

        const situationExists = await AppDataSource.getRepository(Situations).existsBy({ id: data.situationId });
        if (!situationExists) {
            res.status(400).json({ mensagem: "A situação informada não existe!" });
            return;
        }

        const duplicateError = await checkDuplicates(data.name, data.email, id);
        if (duplicateError) {
            res.status(400).json({ mensagem: duplicateError });
            return;
        }

        userRepository.merge(user, {
            name: data.name,
            email: data.email,
            situation: { id: data.situationId },
        });
        const updatedUser = await userRepository.save(user);

        res.status(200).json({
            mensagem: "Usuário atualizado com sucesso!",
            user: updatedUser,
        });
    } catch (error) {
        handleError(res, error, "Erro ao atualizar usuário!");
    }
});

// Remover usuário (DELETE)
router.delete("/users/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const userRepository = AppDataSource.getRepository(Users);
        const user = await userRepository.findOneBy({ id });

        if (!user) {
            res.status(404).json({ mensagem: "Usuário não encontrado!" });
            return;
        }

        await userRepository.remove(user);

        res.status(200).json({
            mensagem: "Usuário excluído com sucesso!",
            user,
        });
    } catch (error) {
        handleError(res, error, "Erro ao excluir usuário!");
    }
});

export default router;