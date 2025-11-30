import { Router, Request, Response } from "express";

const homeRouter = Router();

homeRouter.post("/", (req: Request, res: Response) => {
  const { userId } = req.body;

  return res.status(201).json({
    message: `User ${userId}`
  });
});

export default homeRouter;
