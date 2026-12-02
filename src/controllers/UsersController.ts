import express, { type Request, type Response } from 'express';
import { AppDataSource } from '../data-source.js';
import { Users } from '../entities/Users.js';
import { Situations } from '../entities/Situations.js';
import { PaginationService } from '../services/PaginationServices.js';
import { idSchema, getPagination, handleError } from '../services/ControllerHelpers.js';
import * as yup from 'yup';
import bcrypt from 'bcryptjs';
import { Not } from 'typeorm';
import { verifyToken } from '../middlewares/authMiddlewares.js';

const router = express.Router();

// Custo do hash da senha (quanto maior, mais seguro e mais lento). 10 é o padrão recomendado.
const SALT_ROUNDS = 10;

// Regras da senha (o bcrypt só considera os primeiros 72 bytes)
const passwordRule = yup.string()
    .min(6, "A senha deve ter no mínimo 6 caracteres.")
    .max(72, "A senha deve ter no máximo 72 caracteres.");

// Remove a senha do objeto antes de enviar na resposta
function withoutPassword(user: Users) {
    const { password, ...rest } = user;
    return rest;
}

// Schema do corpo (campos comuns a POST e PUT)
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

// POST: senha obrigatória
const createUserSchema = userSchema.shape({
    password: passwordRule.required("O campo senha é obrigatório."),
});

// PUT /users/:id: edita nome, e-mail e situação (a senha tem rota própria)
const updateUserSchema = userSchema;

// PUT /users-password/:id: edita só a senha
const updatePasswordSchema = yup.object().shape({
    password: passwordRule.required("O campo senha é obrigatório."),
});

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
router.get("/users", verifyToken, async (req: Request, res: Response) => {
    try {
        const userRepository = AppDataSource.getRepository(Users);
        const { page, limit } = await getPagination(req);

        const result = await PaginationService.paginate(userRepository, page, limit, { id: "DESC" });

        res.status(200).json(result);
    } catch (error) {
        handleError(res, error, "Erro ao listar usuários!");
    }
});

// Visualizar usuário por ID
router.get("/users/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const userRepository = AppDataSource.getRepository(Users);
        const user = await userRepository.findOneBy({ id });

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
router.post("/users", verifyToken, async (req: Request, res: Response) => {
    try {
        const data = await createUserSchema.validate(req.body, {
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
            // Criptografa a senha antes de salvar (grava só o hash, nunca o texto puro)
            password: await bcrypt.hash(data.password, 10),
            situation: { id: data.situationId },
        });
        await userRepository.save(newUser);

        res.status(201).json({
            mensagem: "Usuário cadastrado com sucesso!",
            user: withoutPassword(newUser),
        });
    } catch (error) {
        handleError(res, error, "Erro ao cadastrar usuário!");
    }
});

// Atualizar usuário (PUT) — nome, e-mail e situação
router.put("/users/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const data = await updateUserSchema.validate(req.body, {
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

// Editar a senha do usuário (PUT)
router.put("/users-password/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const data = await updatePasswordSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const userRepository = AppDataSource.getRepository(Users);
        const user = await userRepository.findOneBy({ id });
        if (!user) {
            res.status(404).json({ mensagem: "Usuário não encontrado!" });
            return;
        }

        // Criptografa a nova senha antes de salvar
        user.password = await bcrypt.hash(data.password, SALT_ROUNDS);
        const updatedUser = await userRepository.save(user);

        res.status(200).json({
            mensagem: "Senha atualizada com sucesso!",
            user: withoutPassword(updatedUser),
        });
    } catch (error) {
        handleError(res, error, "Erro ao atualizar senha!");
    }
});

// Remover usuário (DELETE)
router.delete("/users/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const userRepository = AppDataSource.getRepository(Users);
        const user = await userRepository.findOneBy({ id });

        if (!user) {
            res.status(404).json({ mensagem: "Usuário não encontrado!" });
            return;
        }

        // remove() apaga o id da entidade, então guardamos antes
        const deletedUser = { ...user };
        await userRepository.remove(user);

        res.status(200).json({
            mensagem: "Usuário excluído com sucesso!",
            user: deletedUser,
        });
    } catch (error) {
        handleError(res, error, "Erro ao excluir usuário!");
    }
});

export default router;
