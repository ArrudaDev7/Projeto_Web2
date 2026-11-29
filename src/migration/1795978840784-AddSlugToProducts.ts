import { TableColumn, TableIndex, type MigrationInterface, type QueryRunner } from "typeorm";

// Gera um slug a partir do nome: "Cafeteira Elétrica Express" → "cafeteira-eletrica-express"
// (cópia local de propósito: a migration não deve depender de código que pode mudar depois)
function slugify(text: string): string {
    return text
        .normalize("NFD").replace(/[̀-ͯ]/g, "") // remove acentos
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")                      // tudo que não é letra/número vira "-"
        .replace(/^-+|-+$/g, "");                         // tira "-" do começo e do fim
}

export class AddSlugToProducts1795978840784 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        // 1) Cria a coluna aceitando nulo, porque a tabela já tem produtos
        //    (se já fosse NOT NULL + UNIQUE, todos ficariam com '' e o UNIQUE recusaria)
        await queryRunner.addColumn("products", new TableColumn({
            name: "slug",
            type: "varchar",
            length: "255",
            isNullable: true,
        }));

        // 2) Preenche um slug único para cada produto existente, gerado a partir do nome
        const products: { id: number; name: string }[] = await queryRunner.query(
            "SELECT `id`, `name` FROM `products` ORDER BY `id`"
        );
        const used = new Set<string>();
        for (const product of products) {
            let slug = slugify(product.name) || `produto-${product.id}`;
            if (used.has(slug)) slug = `${slug}-${product.id}`; // nomes repetidos ganham o id no final
            used.add(slug);
            await queryRunner.query("UPDATE `products` SET `slug` = ? WHERE `id` = ?", [slug, product.id]);
        }

        // 3) Agora que todos têm valor: torna obrigatória e posiciona depois de "name"
        //    (MODIFY redefine a coluna inteira, por isso o NOT NULL precisa estar aqui)
        await queryRunner.query("ALTER TABLE `products` MODIFY COLUMN `slug` VARCHAR(255) NOT NULL AFTER `name`");

        // 4) Cria o índice único (no MySQL, unique é feito por índice)
        await queryRunner.createIndex("products", new TableIndex({
            name: "UQ_products_slug",
            columnNames: ["slug"],
            isUnique: true,
        }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropIndex("products", "UQ_products_slug");
        await queryRunner.dropColumn("products", "slug");
    }

}
