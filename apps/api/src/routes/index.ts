import { Router } from "express";
import authRouter from "./auth";
import registerRouter from "./register";

const router = Router();

router.use("/auth", authRouter);
router.use("/register", registerRouter);

export default router;
