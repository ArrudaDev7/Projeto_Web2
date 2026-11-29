import { TableColumn, type MigrationInterface, type QueryRunner } from "typeorm";

export class AddPasswordToUsers1795977111500 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.addColumn("users", new TableColumn({
            name: "password",
            type: "varchar",
            isNullable: false,
        }));
        //ajuste a ordem da coluna
        // No MySQL, nomes de tabela/coluna usam crase (`), não aspas duplas
        await queryRunner.query("ALTER TABLE `users` MODIFY COLUMN `password` VARCHAR(255) NOT NULL AFTER `email`");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn("users", "password");
    }

}
