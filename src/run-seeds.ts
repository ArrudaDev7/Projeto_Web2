import { AppDataSource } from "./data-source.js";
import CreateSituationsSeeds from "./seeds/CreateSituationsSeeds.js";
import CreateUsersSeeds from "./seeds/CreateUsersSeeds.js";
import CreateProductCategoriesSeeds from "./seeds/CreateProductCategoriesSeeds.js";
import CreateProductSituationsSeeds from "./seeds/CreateProductSituationsSeeds.js";
import CreateProductsSeeds from "./seeds/CreateProductsSeeds.js";

const runSeeds = async () => {
    try {
        console.log('Iniciando ao banco de dados...');
        await AppDataSource.initialize();
        console.log('Banco de dados inicializado com sucesso!');

        // A ordem importa: cada seed depende dos dados dos anteriores
        // Users depende de Situations; Products depende de ProductCategories e ProductSituations
        await new CreateSituationsSeeds().run(AppDataSource);
        await new CreateUsersSeeds().run(AppDataSource);
        await new CreateProductCategoriesSeeds().run(AppDataSource);
        await new CreateProductSituationsSeeds().run(AppDataSource);
        await new CreateProductsSeeds().run(AppDataSource);

    } catch (error) {
        console.error('Erro ao executar os seeds:', error);
        process.exitCode = 1;
    } finally {
        // Só fecha a conexão se ela chegou a ser aberta
        if (AppDataSource.isInitialized) {
            await AppDataSource.destroy();
            console.log('Conexão com o banco de dados encerrada.');
        }
    }
}

// Executa os seeds
runSeeds();
