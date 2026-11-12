import express, { type Request, type Response } from 'express';
import { AppDataSource } from '../data-source.js';
import { ProductCategories } from '../entities/ProductCategories.js';
import { PaginationService } from '../services/PaginationServices.js';
import * as yup from 'yup';
import { Not } from 'typeorm';

const router = express.Router();

// Schema do corpo (POST e PUT)
const productCategorySchema = yup.object().shape({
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

// Listar com paginação
router.get("/product-categories", async (req: Request, res: Response) => {
    try {
        const categoryRepository = AppDataSource.getRepository(ProductCategories);
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;

        const result = await PaginationService.paginate(categoryRepository, page, limit, { id: "DESC" });

        res.status(200).json(result);
    } catch (error) {
        handleError(res, error, "Erro ao listar categorias de produtos!");
    }
});

// Visualizar item cadastrado por ID
router.get("/product-categories/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const categoryRepository = AppDataSource.getRepository(ProductCategories);
        const category = await categoryRepository.findOneBy({ id });

        if (!category) {
            res.status(404).json({ mensagem: "Categoria não encontrada!" });
            return;
        }

        res.status(200).json({
            mensagem: "Categoria encontrada com sucesso!",
            category,
        });
    } catch (error) {
        handleError(res, error, "Erro ao buscar categoria!");
    }
});

// Cadastrar nova categoria (POST)
router.post("/product-categories", async (req: Request, res: Response) => {
    try {
        const data = await productCategorySchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const categoryRepository = AppDataSource.getRepository(ProductCategories);

        const existing = await categoryRepository.findOne({
            where: { name: data.name },
        });
        if (existing) {
            res.status(400).json({ mensagem: "Categoria já cadastrada com esse nome!" });
            return;
        }

        const newCategory = categoryRepository.create(data);
        await categoryRepository.save(newCategory);

        res.status(201).json({
            mensagem: "Categoria cadastrada com sucesso!",
            category: newCategory,
        });
    } catch (error) {
        handleError(res, error, "Erro ao cadastrar categoria!");
    }
});

// Atualizar categoria (PUT)
router.put("/product-categories/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const data = await productCategorySchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const categoryRepository = AppDataSource.getRepository(ProductCategories);

        const category = await categoryRepository.findOneBy({ id });
        if (!category) {
            res.status(404).json({ mensagem: "Categoria não encontrada!" });
            return;
        }

        const existing = await categoryRepository.findOne({
            where: { name: data.name, id: Not(id) },
        });
        if (existing) {
            res.status(400).json({ mensagem: "Categoria já cadastrada com esse nome!" });
            return;
        }

        categoryRepository.merge(category, data);
        const updatedCategory = await categoryRepository.save(category);

        res.status(200).json({
            mensagem: "Categoria atualizada com sucesso!",
            category: updatedCategory,
        });
    } catch (error) {
        handleError(res, error, "Erro ao atualizar categoria!");
    }
});

// Remover categoria (DELETE)
router.delete("/product-categories/:id", async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const categoryRepository = AppDataSource.getRepository(ProductCategories);

        const category = await categoryRepository.findOneBy({ id });
        if (!category) {
            res.status(404).json({ mensagem: "Categoria não encontrada!" });
            return;
        }

        await categoryRepository.remove(category);

        res.status(200).json({
            mensagem: "Categoria excluída com sucesso!",
            category,
        });
    } catch (error) {
        handleError(res, error, "Erro ao excluir categoria!");
    }
});

export default router;