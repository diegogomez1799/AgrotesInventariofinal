import { Router } from "express";
import { loginHerbicida } from "../controllers/authHerbicidaController.js";

const router = Router();

router.post("/login", loginHerbicida);

export default router;
