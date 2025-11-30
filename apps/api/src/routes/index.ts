import { Router } from "express";
import authRouter from "./auth";
import registerRouter from "./register";
import homeRouter from './home'

const router = Router();

router.use("/auth", authRouter);
router.use("/register", registerRouter);
router.use("/home", homeRouter);

export default router;
