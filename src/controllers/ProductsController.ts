import express, { type Request, type Response } from 'express';
import { AppDataSource } from '../data-source.js';
import { Products } from '../entities/Products.js';
import { ProductCategories } from '../entities/ProductCategories.js';
import { ProductSituations } from '../entities/ProductSituations.js';
import { PaginationService } from '../services/PaginationServices.js';
import { idSchema, getPagination, handleError } from '../services/ControllerHelpers.js';
import { generateUniqueSlug } from '../services/SlugService.js';
import * as yup from 'yup';
import { verifyToken } from '../middlewares/authMiddlewares.js';

const router = express.Router();

// Schema do corpo (POST e PUT)
// O slug não é enviado: é gerado automaticamente a partir do nome
const productSchema = yup.object().shape({
    name: yup.string()
        .trim()
        .required("O campo nome é obrigatório.")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres."),
    productSituationId: yup.number()
        .typeError("O campo situação deve ser um número.")
        .integer("O campo situação deve ser um número inteiro.")
        .positive("O campo situação deve ser maior que zero.")
        .required("O campo situação é obrigatório."),
    productCategoryId: yup.number()
        .typeError("O campo categoria deve ser um número.")
        .integer("O campo categoria deve ser um número inteiro.")
        .positive("O campo categoria deve ser maior que zero.")
        .required("O campo categoria é obrigatório."),
});

// Confere se a situação e a categoria informadas existem.
// Retorna a mensagem de erro, ou null se estiver tudo certo.
async function checkRelations(situationId: number, categoryId: number): Promise<string | null> {
    const situationExists = await AppDataSource.getRepository(ProductSituations).existsBy({ id: situationId });
    if (!situationExists) {
        return "A situação informada não existe!";
    }

    const categoryExists = await AppDataSource.getRepository(ProductCategories).existsBy({ id: categoryId });
    if (!categoryExists) {
        return "A categoria informada não existe!";
    }

    return null;
}

// Listar produtos com paginação
router.get("/products", verifyToken, async (req: Request, res: Response) => {
    try {
        const productRepository = AppDataSource.getRepository(Products);
        const { page, limit } = await getPagination(req);

        // Traz a categoria e a situação de cada produto
        const result = await PaginationService.paginate(productRepository, page, limit, { id: "DESC" }, {
            category: true,
            situation: true,
        });

        res.status(200).json(result);
    } catch (error) {
        handleError(res, error, "Erro ao listar produtos!");
    }
});

// Visualizar produto por ID (trazendo categoria e situação relacionadas)
router.get("/products/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const productRepository = AppDataSource.getRepository(Products);
        const product = await productRepository.findOne({
            where: { id },
            relations: {
                category: true,
                situation: true,
            },
        });

        if (!product) {
            res.status(404).json({ mensagem: "Produto não encontrado!" });
            return;
        }

        res.status(200).json({
            mensagem: "Produto encontrado com sucesso!",
            product,
        });
    } catch (error) {
        handleError(res, error, "Erro ao buscar produto!");
    }
});

// Cadastrar novo produto (POST)
router.post("/products", verifyToken, async (req: Request, res: Response) => {
    try {
        const data = await productSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const relationError = await checkRelations(data.productSituationId, data.productCategoryId);
        if (relationError) {
            res.status(400).json({ mensagem: relationError });
            return;
        }

        const productRepository = AppDataSource.getRepository(Products);
        const newProduct = productRepository.create({
            ...data,
            // Slug gerado a partir do nome (ex.: "Notebook Gamer Pro" → "notebook-gamer-pro")
            slug: await generateUniqueSlug(productRepository, data.name),
        });
        await productRepository.save(newProduct);

        res.status(201).json({
            mensagem: "Produto cadastrado com sucesso!",
            product: newProduct,
        });
    } catch (error) {
        handleError(res, error, "Erro ao cadastrar produto!");
    }
});

// Atualizar produto (PUT)
router.put("/products/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const data = await productSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const productRepository = AppDataSource.getRepository(Products);
        const product = await productRepository.findOneBy({ id });
        if (!product) {
            res.status(404).json({ mensagem: "Produto não encontrado!" });
            return;
        }

        const relationError = await checkRelations(data.productSituationId, data.productCategoryId);
        if (relationError) {
            res.status(400).json({ mensagem: relationError });
            return;
        }

        // Se o nome mudou, gera um novo slug (ignorando o próprio produto na checagem)
        if (data.name !== product.name) {
            product.slug = await generateUniqueSlug(productRepository, data.name, id);
        }

        productRepository.merge(product, data);
        const updatedProduct = await productRepository.save(product);

        res.status(200).json({
            mensagem: "Produto atualizado com sucesso!",
            product: updatedProduct,
        });
    } catch (error) {
        handleError(res, error, "Erro ao atualizar produto!");
    }
});

// Remover produto (DELETE)
router.delete("/products/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const productRepository = AppDataSource.getRepository(Products);
        const product = await productRepository.findOneBy({ id });

        if (!product) {
            res.status(404).json({ mensagem: "Produto não encontrado!" });
            return;
        }

        // remove() apaga o id da entidade, então guardamos antes
        const deletedProduct = { ...product };
        await productRepository.remove(product);

        res.status(200).json({
            mensagem: "Produto excluído com sucesso!",
            product: deletedProduct,
        });
    } catch (error) {
        handleError(res, error, "Erro ao excluir produto!");
    }
});

export default router;