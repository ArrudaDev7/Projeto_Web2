import type { FindOptionsOrder, FindOptionsRelations, Repository } from "typeorm";

interface PaginationResult<T> {
    error: boolean;
    data: T[];
    currentPage: number;
    lastPage: number;
    totalRecords: number;
    relations?: string[];
}

export class PaginationService{
    static async paginate<T extends object>(
        repository: Repository<T>,
        page: number = 1,
        limit: number = 10,
        order:FindOptionsOrder<T> = {},
        // Relacionamentos a carregar junto, no formato de objeto (ex.: { situation: true })
        // O valor padrão {} evita o undefined (exigido pelo exactOptionalPropertyTypes)
        relations: FindOptionsRelations<T> = {},
    ): Promise<PaginationResult<T>> {
        const totalRecords = await repository.count();
        const lastPage = Math.ceil(totalRecords / limit);
        if(page > lastPage && lastPage > 0){
            throw new Error(`Página inválida. Total de páginas: ${lastPage}`);
        }
        const offset = (page - 1) * limit;
        const data = await repository.find({
            take: limit,
            skip: offset,
            order,
            relations,
        })
        return {
            error: false,
            data,
            currentPage: page,
            lastPage,
            totalRecords,
        }
    }
}