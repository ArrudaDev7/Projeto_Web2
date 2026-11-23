//Importar a Biblioteca Express
import express, { type Request, type Response } from 'express';

//Criar a aplicação Express
const router = express.Router ();

//Criar a rota GET principal
router.get("/test-connection",(req:Request, res:Response)=> {
    res.status(200).json({message: "Conexão com o servidor realizada com sucesso!"});
})

//Exportar a instrução da rota para ser utilizada em outros arquivos

export default router;