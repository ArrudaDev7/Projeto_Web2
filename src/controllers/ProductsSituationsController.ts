import express, { type Request, type Response } from 'express';
import { AppDataSource } from '../data-source.js';
import { ProductSituations } from '../entities/ProductSituations.js';
import { PaginationService } from '../services/PaginationServices.js';
import * as yup from 'yup';
import { Not } from 'typeorm';

const router = express.Router();

// Schema do corpo (POST e PUT)
const productSituationSchema = yup.object().shape({
    name: yup.string()
        .required("O campo nome é obrigatório.")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres."),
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

// Listar
router.get("/product-situations", async (req: Request, res: Response) => {
    try {
        const repo = AppDataSource.getRepository(ProductSituations);
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const result = await PaginationService.paginate(repo, page, limit, { id: "DESC" });
        res.status(200).json(result);
    } catch (error) {
        handleError(res, error, "Erro ao listar situações de produtos!");
    }
});

// Visualizar
router.get("/product-situations/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const repo = AppDataSource.getRepository(ProductSituations);
        const item = await repo.findOneBy({ id });
        if (!item) {
            res.status(404).json({ mensagem: "Situação de produto não encontrada!" });
            return;
        }
        res.status(200).json({ mensagem: "Encontrado com sucesso!", item });
    } catch (error) {
        handleError(res, error, "Erro ao buscar situação de produto!");
    }
});

// Cadastrar
router.post("/product-situations", async (req: Request, res: Response) => {
    try {
        const data = await productSituationSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const repo = AppDataSource.getRepository(ProductSituations);

        const existing = await repo.findOne({
            where: { name: data.name },
        });
        if (existing) {
            res.status(400).json({ mensagem: "Situação de produto já cadastrada com esse nome!" });
            return;
        }

        const newItem = repo.create(data);
        await repo.save(newItem);
        res.status(201).json({ mensagem: "Cadastrado com sucesso!", item: newItem });
    } catch (error) {
        handleError(res, error, "Erro ao cadastrar situação de produto!");
    }
});

// Atualizar
router.put("/product-situations/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const data = await productSituationSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const repo = AppDataSource.getRepository(ProductSituations);

        const item = await repo.findOneBy({ id });
        if (!item) {
            res.status(404).json({ mensagem: "Situação de produto não encontrada!" });
            return;
        }

        const existing = await repo.findOne({
            where: { name: data.name, id: Not(id) },
        });
        if (existing) {
            res.status(400).json({ mensagem: "Situação de produto já cadastrada com esse nome!" });
            return;
        }

        repo.merge(item, data);
        const updated = await repo.save(item);
        res.status(200).json({ mensagem: "Atualizado com sucesso!", item: updated });
    } catch (error) {
        handleError(res, error, "Erro ao atualizar situação de produto!");
    }
});

// Excluir
router.delete("/product-situations/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const repo = AppDataSource.getRepository(ProductSituations);
        const item = await repo.findOneBy({ id });
        if (!item) {
            res.status(404).json({ mensagem: "Situação de produto não encontrada!" });
            return;
        }
        await repo.remove(item);
        res.status(200).json({ mensagem: "Excluído com sucesso!", item });
    } catch (error) {
        handleError(res, error, "Erro ao excluir situação de produto!");
    }
});

export default router;