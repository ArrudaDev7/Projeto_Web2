import express, { type Request, type Response } from 'express';
import { AppDataSource } from '../data-source.js';
import { ProductSituations } from '../entities/ProductSituations.js';
import { Products } from '../entities/Products.js';
import { PaginationService } from '../services/PaginationServices.js';
import { idSchema, getPagination, handleError } from '../services/ControllerHelpers.js';
import * as yup from 'yup';
import { verifyToken } from '../middlewares/authMiddlewares.js';
import { Not } from 'typeorm';

const router = express.Router();

// Schema do corpo (POST e PUT)
const productSituationSchema = yup.object().shape({
    name: yup.string()
        .required("O campo nome é obrigatório.")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres."),
});

// Listar
router.get("/product-situations", verifyToken, async (req: Request, res: Response) => {
    try {
        const repo = AppDataSource.getRepository(ProductSituations);
        const { page, limit } = await getPagination(req);
        const result = await PaginationService.paginate(repo, page, limit, { id: "DESC" });
        res.status(200).json(result);
    } catch (error) {
        handleError(res, error, "Erro ao listar situações de produtos!");
    }
});

// Visualizar
router.get("/product-situations/:id", verifyToken, async (req: Request, res: Response) => {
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
router.post("/product-situations", verifyToken, async (req: Request, res: Response) => {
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
router.put("/product-situations/:id", verifyToken, async (req: Request, res: Response) => {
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
router.delete("/product-situations/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const repo = AppDataSource.getRepository(ProductSituations);
        const item = await repo.findOneBy({ id });
        if (!item) {
            res.status(404).json({ mensagem: "Situação de produto não encontrada!" });
            return;
        }
        // Impedir a exclusão se houver produtos com esta situação
        // (a chave estrangeira tem ON DELETE CASCADE: os produtos seriam apagados junto)
        const productsCount = await AppDataSource.getRepository(Products).countBy({ productSituationId: id });
        if (productsCount > 0) {
            res.status(400).json({
                mensagem: `Não é possível excluir: existem ${productsCount} produto(s) com esta situação!`,
            });
            return;
        }

        // remove() apaga o id da entidade, então guardamos antes
        const deletedItem = { ...item };
        await repo.remove(item);
        res.status(200).json({ mensagem: "Excluído com sucesso!", item: deletedItem });
    } catch (error) {
        handleError(res, error, "Erro ao excluir situação de produto!");
    }
});

export default router;