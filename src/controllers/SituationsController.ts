//Importar a Biblioteca Express
import express, { type Request, type Response } from 'express';
import { AppDataSource } from '../data-source.js';
import { Situations } from '../entities/Situations.js';
import { Users } from '../entities/Users.js';
import { PaginationService } from '../services/PaginationServices.js';
import { idSchema, getPagination, handleError } from '../services/ControllerHelpers.js';
import * as yup from 'yup';
import { verifyToken } from '../middlewares/authMiddlewares.js';
import { Not } from 'typeorm';

//Criar a aplicação Express
const router = express.Router();

// Schema do corpo (POST e PUT)
const situationSchema = yup.object().shape({
    nameSituation: yup.string()
        .required("O campo nome é obrigatório.")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres."),
});

//Criar a Lista
router.get("/situations", verifyToken, async (req: Request, res: Response) => {
    try {
        // Obter o repositório da entidade Situations
        const SituationRepository = AppDataSource.getRepository(Situations);

        // Receber e validar a página (padrão 1) e o limite por página (padrão 10)
        const { page, limit } = await getPagination(req);

        const result = await PaginationService.paginate(SituationRepository, page, limit, { id: "DESC" });

        // Retornar a resposta com os registros encontrados
        res.status(200).json(result);
    } catch (error) {
        handleError(res, error, "Erro ao listar situações!");
    }
});

//Criar a visualização de item cadastrado
router.get("/situations/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const SituationRepository = AppDataSource.getRepository(Situations);
        const situations = await SituationRepository.findOneBy({ id });
        if (!situations) {
            res.status(404).json({
                mensagem: "Situação não encontrada!",
            });
            return;
        }
        res.status(200).json({
            mensagem: "Situação encontrada com sucesso!",
            situations: situations,
        });
    } catch (error) {
        handleError(res, error, "Erro ao buscar situação!");
    }
});

//Criar a rota POST principal
router.post("/situations", verifyToken, async (req: Request, res: Response) => {
    try {
        // stripUnknown descarta campos que não estão no schema (ex.: id, createdAt)
        const data = await situationSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const SituationRepository = AppDataSource.getRepository(Situations);

        const existingSituation = await SituationRepository.findOne({ where: { nameSituation: data.nameSituation } });
        if (existingSituation) {
            res.status(400).json({
                mensagem: "Situação já cadastrada com esse nome!",
            });
            return;
        }

        const newSituation = SituationRepository.create(data);
        await SituationRepository.save(newSituation);
        res.status(201).json({
            mensagem: "Situação cadastrada com sucesso!",
            situations: newSituation,
        });
    } catch (error) {
        handleError(res, error, "Erro ao cadastrar situação!");
    }
});

//Atualizar o item cadastrado
router.put("/situations/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const data = await situationSchema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true,
        });

        const SituationRepository = AppDataSource.getRepository(Situations);

        const situations = await SituationRepository.findOneBy({ id });
        if (!situations) {
            res.status(404).json({
                mensagem: "Situação não encontrada!",
            });
            return;
        }

        const existingSituation = await SituationRepository.findOne({
            where: {
                nameSituation: data.nameSituation,
                id: Not(id),
            },
        });
        if (existingSituation) {
            res.status(400).json({
                mensagem: "Situação já cadastrada com esse nome!",
            });
            return;
        }

        // Atualizar os dados da situação
        SituationRepository.merge(situations, data);

        // Salvar as alterações no banco de dados
        const updatedSituation = await SituationRepository.save(situations);

        res.status(200).json({
            mensagem: "Situação atualizada com sucesso!",
            situations: updatedSituation,
        });
    } catch (error) {
        handleError(res, error, "Erro ao atualizar situação!");
    }
});

//Remove o item cadastrado
router.delete("/situations/:id", verifyToken, async (req: Request, res: Response) => {
    try {
        const id = await idSchema.validate(req.params.id);
        const SituationRepository = AppDataSource.getRepository(Situations);
        const situations = await SituationRepository.findOneBy({ id });
        if (!situations) {
            res.status(404).json({
                mensagem: "Situação não encontrada!",
            });
            return;
        }

        // Impedir a exclusão se houver usuários com esta situação
        // (a chave estrangeira tem ON DELETE CASCADE: os usuários seriam apagados junto)
        const usersCount = await AppDataSource.getRepository(Users).countBy({ situation: { id } });
        if (usersCount > 0) {
            res.status(400).json({
                mensagem: `Não é possível excluir: existem ${usersCount} usuário(s) com esta situação!`,
            });
            return;
        }

        // remove() apaga o id da entidade, então guardamos antes
        const deletedSituation = { ...situations };

        // Remover a situação do banco de dados
        await SituationRepository.remove(situations);

        res.status(200).json({
            mensagem: "Situação excluída com sucesso!",
            situations: deletedSituation,
        });
    } catch (error) {
        handleError(res, error, "Erro ao excluir situação!");
    }
});

//Exportar a instrução da rota para ser utilizada em outros arquivos
export default router;
