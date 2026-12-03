import { type MigrationInterface, type QueryRunner, TableColumn } from "typeorm";

export class AddRecoverPasswordToUsers1796257408568 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
             await queryRunner.addColumn("users", new TableColumn({
                    name: "recoverPassword",
                    type: "varchar",
                    isUnique: true,
                    isNullable: true,
                }));
                //ajuste a ordem da coluna
                // No MySQL, nomes de tabela/coluna usam crase (`), não aspas duplas
                await queryRunner.query("ALTER TABLE `users` MODIFY COLUMN `recoverPassword` VARCHAR(255) UNIQUE NULL AFTER `password`");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.dropColumn("users", "recoverPassword");
    }

}
