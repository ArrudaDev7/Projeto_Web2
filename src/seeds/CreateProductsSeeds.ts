import { DataSource } from 'typeorm';
import { Products } from '../entities/Products.js';
import { ProductCategories } from '../entities/ProductCategories.js';
import { ProductSituations } from '../entities/ProductSituations.js';

export default class CreateProductsSeeds {
    public async run(dataSource: DataSource): Promise<void> {
        console.log('Iniciando o seed para a tabela Products...');
        const productRepository = dataSource.getRepository(Products);
        const existingCount = await productRepository.count();

        if (existingCount > 0) {
            console.log('A tabela Products já possui dados. O seed não será executado.');
            return;
        }

        // Busca categorias e situações pelo nome em vez de assumir ids fixos (1, 2, 3...)
        const categories = await dataSource.getRepository(ProductCategories).find();
        const situations = await dataSource.getRepository(ProductSituations).find();
        const categoryId = (name: string) => categories.find(c => c.name === name)?.id;
        const situationId = (name: string) => situations.find(s => s.name === name)?.id;

        const products = [
            { name: 'Notebook Gamer Pro', slug: 'notebook-gamer-pro', situation: 'Disponível', category: 'Informática' },
            { name: 'Smartphone XYZ 128GB', slug: 'smartphone-xyz-128gb', situation: 'Disponível', category: 'Smartphones e Tablets' },
            { name: 'Cafeteira Elétrica Express', slug: 'cafeteira-eletrica-express', situation: 'Disponível', category: 'Casa e Cozinha' },
            { name: 'Livro de Node.js Avançado', slug: 'livro-de-node-js-avancado', situation: 'Esgotado', category: 'Livros e Papelaria' }
        ].map(p => ({
            name: p.name,
            slug: p.slug,
            productSituationId: situationId(p.situation),
            productCategoryId: categoryId(p.category),
        }));

        // Se faltar alguma categoria/situação, não insere nada (evita erro de chave estrangeira)
        const missing = products.filter(p => p.productSituationId === undefined || p.productCategoryId === undefined);
        if (missing.length > 0) {
            console.log('Categorias ou situações de produto não encontradas. Rode os seeds de ProductCategories e ProductSituations antes. O seed de Products não será executado.');
            return;
        }

        await productRepository.save(products as { name: string; slug: string; productSituationId: number; productCategoryId: number }[]);
        console.log('Seed de Products concluído com sucesso.');
    }
}
