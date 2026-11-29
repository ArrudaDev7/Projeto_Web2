import { Not, type Repository } from "typeorm";
import slugifyLib from "slugify";

// Gera um slug a partir de um texto usando a biblioteca slugify
// "Cafeteira Elétrica Express" → "cafeteira-eletrica-express"
export function slugify(text: string): string {
    return slugifyLib(text, {
        lower: true,   // tudo minúsculo
        strict: true,  // remove caracteres especiais
        locale: "pt",  // trata acentos do português
        trim: true,    // remove espaços do começo e do fim
    }).slice(0, 240);  // deixa espaço para o sufixo "-2", "-3"... (coluna tem 255)
}

// Gera um slug que ainda não existe na tabela.
// Se "notebook-gamer-pro" já existir, tenta "notebook-gamer-pro-2", "-3"...
// ignoreId: no PUT, ignora o próprio registro (para não conflitar com ele mesmo)
export async function generateUniqueSlug<T extends { id: number; slug: string }>(
    repository: Repository<T>,
    text: string,
    ignoreId?: number
): Promise<string> {
    const base = slugify(text) || "item";
    let slug = base;
    let counter = 2;

    while (await repository.exists({
        where: { slug, ...(ignoreId ? { id: Not(ignoreId) } : {}) } as any,
    })) {
        slug = `${base}-${counter}`;
        counter++;
    }

    return slug;
}
