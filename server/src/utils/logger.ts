import { NextFunction, Request, Response } from "express";

export function logger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();

  res.once("finish", () => {
    const { method, url } = req;
    const userAgent = req.headers["user-agent"] ?? "-";
    const ip = req.ip ?? "-";
    const duration = Date.now() - start;
    console.log(
      `${method} ${url} ${res.statusCode} ${duration}ms - ${userAgent} - ${ip}`,
    );
  });

  next();
}
