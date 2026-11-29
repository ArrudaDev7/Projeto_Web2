import { DataSource } from 'typeorm';
import { Users } from '../entities/Users.js';
import { Situations } from '../entities/Situations.js';
import bcrypt from 'bcryptjs';

export default class CreateUsersSeeds {
    public async run(dataSource: DataSource): Promise<void> {
        console.log('Iniciando o seed para a tabela Users...');
        const userRepository = dataSource.getRepository(Users);
        const existingCount = await userRepository.count();
        if (existingCount > 0) {
            console.log('A tabela Users já possui dados. O seed não será executado.');
            return;
        }

        // Busca a situação pelo nome em vez de assumir que o id é 1
        const situationActive = await dataSource.getRepository(Situations).findOneBy({ nameSituation: 'Ativo' });
        if (!situationActive) {
            console.log('Situação "Ativo" não encontrada. Rode o seed de Situations antes. O seed de Users não será executado.');
            return;
        }

        // A entidade Users usa a relação "situation" (coluna situation_id), não um campo situationId
        // Senha padrão dos usuários de exemplo: 123456 (gravada como hash)
        const password = await bcrypt.hash('123456', 10);
        const users = [
            { name: 'Administrador', email: 'admin@email.com', password, situation: { id: situationActive.id } },
            { name: 'Usuário Teste', email: 'teste@email.com', password, situation: { id: situationActive.id } }
        ];
        await userRepository.save(users);
        console.log('Seed de Users concluído com sucesso.');
    }
}
