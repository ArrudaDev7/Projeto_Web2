import { DataSource } from 'typeorm';
import { Users } from '../entities/Users.js';
import { Situations } from '../entities/Situations.js';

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
        // Senha padrão dos usuários de exemplo: 123456
        // O hash é gerado pela entidade Users ao salvar (@BeforeInsert). Para isso,
        // os objetos precisam ser instâncias de Users (userRepository.create):
        // com objetos literais simples o TypeORM não executa o @BeforeInsert
        const password = '123456';
        const users = userRepository.create([
            { name: 'Administrador', email: 'admin@email.com', password, situation: { id: situationActive.id } },
            { name: 'Usuário Teste', email: 'teste@email.com', password, situation: { id: situationActive.id } }
        ]);
        await userRepository.save(users);
        console.log('Seed de Users concluído com sucesso.');
    }
}
