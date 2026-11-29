import type { Request, Response } from 'express';
import * as yup from 'yup';
import { QueryFailedError } from 'typeorm';

// Schema do parâmetro :id
export const idSchema = yup.number()
    .typeError("O id deve ser um número.")
    .integer("O id deve ser um número inteiro.")
    .positive("O id deve ser maior que zero.")
    .required("O id é obrigatório.");

// Schema da query de paginação (?page=&limit=)
export const paginationSchema = yup.object().shape({
    page: yup.number()
        .typeError("O parâmetro page deve ser um número.")
        .integer("O parâmetro page deve ser um número inteiro.")
        .min(1, "O parâmetro page deve ser maior ou igual a 1.")
        .default(1),
    limit: yup.number()
        .typeError("O parâmetro limit deve ser um número.")
        .integer("O parâmetro limit deve ser um número inteiro.")
        .min(1, "O parâmetro limit deve ser maior ou igual a 1.")
        .max(100, "O parâmetro limit deve ser no máximo 100.")
        .default(10),
});

// Valida e retorna { page, limit } a partir da query string
export function getPagination(req: Request) {
    return paginationSchema.validate(req.query, {
        abortEarly: false,
        stripUnknown: true,
    });
}

// Código de erro do driver do banco (MySQL ou PostgreSQL)
function driverCode(error: unknown): string | undefined {
    if (!(error instanceof QueryFailedError)) return undefined;
    return (error.driverError as { code?: string } | undefined)?.code;
}

// Violação de chave única (registro duplicado)
function isUniqueViolation(error: unknown): boolean {
    const code = driverCode(error);
    return code === "ER_DUP_ENTRY" || code === "23505";
}

// Violação de chave estrangeira (registro em uso por outra tabela, ou referência inexistente)
function isForeignKeyViolation(error: unknown): boolean {
    const code = driverCode(error);
    return code === "ER_ROW_IS_REFERENCED_2"
        || code === "ER_NO_REFERENCED_ROW_2"
        || code === "23503";
}

// Trata os erros das rotas:
// - validação do yup ............... 400
// - página acima da última ......... 400
// - registro duplicado ............. 400
// - chave estrangeira .............. 400
// - qualquer outro erro ............ 500 (detalhe só no log do servidor)
export function handleError(res: Response, error: unknown, mensagem: string) {
    if (error instanceof yup.ValidationError) {
        res.status(400).json({
            mensagem: "Erro de validação!",
            errors: error.errors,
        });
        return;
    }
    // PaginationService lança Error quando a página passa da última
    if (error instanceof Error && error.message.startsWith("Página inválida")) {
        res.status(400).json({ mensagem: error.message });
        return;
    }
    if (isUniqueViolation(error)) {
        res.status(400).json({ mensagem: "Já existe um registro cadastrado com esses dados!" });
        return;
    }
    if (isForeignKeyViolation(error)) {
        res.status(400).json({ mensagem: "Operação não permitida: o registro está vinculado a outros dados." });
        return;
    }
    console.error(mensagem, error);
    res.status(500).json({ mensagem });
}
