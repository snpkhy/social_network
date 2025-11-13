import { Router, Request, Response } from "express";

const registerRouter = Router();

registerRouter.post("/", (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  // TODO: реальна логіка реєстрації
  return res.status(201).json({
    message: "User registered (stub)",
    email,
  });
});

export default registerRouter;
